using System.Security.Cryptography;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TributoSV.Api.Proveedores;
using TributoSV.Domain.Entities;
using TributoSV.Domain.Exceptions;
using TributoSV.Infrastructure.Identity;

namespace TributoSV.Api.Controllers;

public sealed record CoberturaRespaldoRequest(long DevolucionId, long LineaDevolucionId, int NumeroItemFiscal, string? Cantidad);
public sealed record ConfirmarRespaldoRequest(Guid Clave, string? Revision, long? DocumentoId, string? ContenidoJson,
    string? SelloRecibido, VerificacionRespaldo? Verificacion, CoberturaRespaldoRequest[]? Coberturas);
public sealed record CorregirRespaldoRequest(Guid Clave, string? Revision, string? Motivo, CoberturaRespaldoRequest[]? Coberturas);

public sealed partial class InventarioController
{
    private sealed record RevisionRespaldo(long Empresa, string Usuario, long DevolucionId,
        PrevisualizarRespaldo Captura, Guid Codigo);

    [HttpPost("devoluciones/{id:long}/respaldo-fiscal")]
    [Authorize(Policy = RequisitoAccesoCuenta.Cartera)]
    [RequestSizeLimit(8 * 1024 * 1024)]
    public async Task<IActionResult> ConfirmarRespaldoFiscal(long id, ConfirmarRespaldoRequest solicitud, CancellationToken ct)
        => await GuardarRespaldoFiscal(id, solicitud, null, null, ct);

    [HttpPut("devoluciones/{id:long}/respaldo-fiscal/{respaldoId:long}")]
    [Authorize(Policy = RequisitoAccesoCuenta.Cartera)]
    [RequestSizeLimit(8 * 1024 * 1024)]
    public async Task<IActionResult> CorregirRespaldoFiscal(long id, long respaldoId, CorregirRespaldoRequest solicitud, CancellationToken ct)
    {
        var motivo = solicitud.Motivo?.Trim();
        if (string.IsNullOrWhiteSpace(motivo) || motivo.Length > 500 || motivo.Any(char.IsControl))
            throw Error("motivo", "Documenta el motivo de la corrección.");
        RevisionRespaldo? revision;
        try { revision = JsonSerializer.Deserialize<RevisionRespaldo>(revisionesRespaldo.Unprotect(solicitud.Revision ?? ""),
            new JsonSerializerOptions { PropertyNameCaseInsensitive = true }); }
        catch (Exception ex) when (ex is CryptographicException or JsonException or FormatException) { revision = null; }
        if (revision is null) throw new ConflictException("La revisión venció. Vuelve a revisar el respaldo.", "RESPALDO_REVISION_INVALIDA");
        var c = revision.Captura;
        return await GuardarRespaldoFiscal(id, new(solicitud.Clave, solicitud.Revision, c.DocumentoId, c.ContenidoJson,
            c.SelloRecibido, c.Verificacion, solicitud.Coberturas), respaldoId, motivo, ct);
    }

    private async Task<IActionResult> GuardarRespaldoFiscal(long id, ConfirmarRespaldoRequest solicitud,
        long? corregirId, string? motivo, CancellationToken ct)
    {
        var cuenta = await acceso.ConsultarAsync(ct);
        if (cuenta?.Empresa is null || !cuenta.CarteraEmpresa || usuario.UserId is null) return Forbid();
        var empresa = cuenta.Empresa.Id;
        if (solicitud.Clave == Guid.Empty || string.IsNullOrWhiteSpace(solicitud.Revision))
            throw Error("revision", "Vuelve a revisar el respaldo.");
        var huella = Huella(new { id, solicitud.DocumentoId, solicitud.ContenidoJson, solicitud.SelloRecibido,
            solicitud.Verificacion, solicitud.Coberturas, corregirId, motivo });
        await using var tx = await db.IniciarTransaccionAsync(ct);
        await RecepcionCompra.BloquearAsync(db, $"respaldo-fiscal:{empresa}", ct);
        var previo = await db.Set<EventoRespaldoFiscalDevolucion>().AsNoTracking()
            .SingleOrDefaultAsync(x => x.EmpresaId == empresa && x.Clave == solicitud.Clave, ct);
        if (previo is not null)
        {
            if (previo.ActorId != usuario.UserId || previo.Huella != huella)
                throw new ConflictException("La clave ya se usó con otros datos.", "RESPALDO_CLAVE_REUTILIZADA");
            return Ok(JsonSerializer.Deserialize<JsonElement>(previo.Despues));
        }

        RevisionRespaldo? revision;
        try { revision = JsonSerializer.Deserialize<RevisionRespaldo>(revisionesRespaldo.Unprotect(solicitud.Revision),
            new JsonSerializerOptions { PropertyNameCaseInsensitive = true }); }
        catch (Exception ex) when (ex is CryptographicException or JsonException or FormatException) { revision = null; }
        var captura = new PrevisualizarRespaldo(solicitud.DocumentoId, solicitud.ContenidoJson, solicitud.SelloRecibido, solicitud.Verificacion);
        if (revision is null || revision.Empresa != empresa || revision.Usuario != usuario.UserId ||
            revision.DevolucionId != id || revision.Captura != captura)
            throw new ConflictException("La revisión venció o cambió. Vuelve a revisar el respaldo.", "RESPALDO_REVISION_INVALIDA");

        var evidencia = solicitud.Verificacion;
        var sello = solicitud.SelloRecibido?.Trim();
        if (string.IsNullOrEmpty(sello) || sello.Length > 250 || sello.Any(char.IsControl) ||
            evidencia is not { Tipo: "constancia" or "consulta_manual", Resultado: "recibido" } ||
            string.IsNullOrWhiteSpace(evidencia.Referencia) || evidencia.Referencia.Trim().Length > 500 ||
            evidencia.Referencia.Any(char.IsControl) || evidencia.Fecha == default)
            throw Error("verificacion", "Documenta el sello y la evidencia de recepción del respaldo.");
        var nota = solicitud.DocumentoId is { } notaId
            ? await db.Documentos.AsNoTracking().SingleOrDefaultAsync(x => x.EmpresaId == empresa && x.Id == notaId, ct) : null;
        if (solicitud.DocumentoId.HasValue && nota is null) return NotFound();
        var contenido = nota?.JsonOriginal ?? solicitud.ContenidoJson;
        if (string.IsNullOrWhiteSpace(contenido)) throw Error("contenidoJson", "Falta el respaldo original.");
        var leido = LectorRespaldoFiscal.Leer(contenido);
        if (leido.CodigoGeneracion != revision.Codigo || (nota is not null && leido.Tipo != "nota_credito"))
            throw new ConflictException("El respaldo cambió. Vuelve a revisarlo.", "RESPALDO_REVISION_INVALIDA");

        var existente = await db.Set<RespaldoFiscalDevolucion>().Include(x => x.Coberturas)
            .SingleOrDefaultAsync(x => x.EmpresaId == empresa && x.Ambiente == leido.Ambiente &&
                x.CodigoGeneracion == leido.CodigoGeneracion, ct);
        if (corregirId.HasValue && (existente is null || existente.Id != corregirId ||
            !existente.Coberturas.Any(c => c.Activa && c.DevolucionId == id))) return NotFound();
        if (corregirId.HasValue && await db.Set<AjusteRetorno>().AnyAsync(a => a.EmpresaId == empresa && a.RespaldoId == corregirId.Value, ct))
            throw new ConflictException("El respaldo tiene un ajuste financiero y su cobertura no puede modificarse.", "AJUSTE_RESPALDO_BLOQUEADO");
        if (existente is not null && (existente.Tipo != leido.Tipo || existente.Version != leido.Version ||
            existente.SelloRecibido != sello || existente.DocumentoId != solicitud.DocumentoId ||
            !JsonElement.DeepEquals(JsonDocument.Parse(existente.Contenido).RootElement, leido.Documento)))
            throw new ConflictException("La identidad fiscal ya está vinculada con contenido o evidencia diferente.", "RESPALDO_IDENTIDAD_CONFLICTO");

        var solicitudes = solicitud.Coberturas ?? [];
        if ((leido.Tipo == "invalidacion" && solicitudes.Length != 0) ||
            (leido.Tipo != "invalidacion" && solicitudes.Length == 0) ||
            solicitudes.Any(x => x is null) ||
            solicitudes.Select(x => (x.DevolucionId, x.LineaDevolucionId, x.NumeroItemFiscal)).Distinct().Count() != solicitudes.Length)
            throw Error("coberturas", "Selecciona las líneas y cantidades que respalda el documento.");
        var devolucionesIds = solicitudes.Select(x => x.DevolucionId).Append(id).Distinct().ToArray();
        var devoluciones = await db.Set<DevolucionCliente>().AsNoTracking().Include(x => x.Venta).ThenInclude(x => x.Documento)
            .Include(x => x.Lineas).ThenInclude(x => x.Entrega).ThenInclude(x => x.Descargo).ThenInclude(x => x.PresupuestoLinea)
            .Where(x => x.EmpresaId == empresa && devolucionesIds.Contains(x.Id)).ToArrayAsync(ct);
        if (devoluciones.Length != devolucionesIds.Length) return NotFound();
        if (leido.Tipo == "invalidacion")
        {
            foreach (var documentoId in devoluciones.Select(d => d.Venta.DocumentoId).Distinct().Order())
            {
                var bloqueado = await db.Database.SqlQuery<long>($"SELECT id AS \"Value\" FROM documentos WHERE id = {documentoId} AND empresa_id = {empresa} FOR UPDATE").ToListAsync(ct);
                if (bloqueado.Count != 1) return NotFound();
            }
        }
        var referencias = ReferenciasRespaldo(leido);
        var anteriores = corregirId.HasValue ? existente!.Coberturas.Where(x => x.Activa && x.DevolucionId == id).ToArray() : [];
        var anterioresIds = anteriores.Select(x => x.Id).ToArray();
        var antes = JsonSerializer.Serialize(anteriores.Select(x => new { x.DevolucionId, x.LineaDevolucionId,
            x.NumeroItemFiscal, x.Cantidad }), new JsonSerializerOptions(JsonSerializerDefaults.Web));
        var nuevas = new List<CoberturaFiscalDevolucion>();
        foreach (var devolucion in devoluciones)
        {
            var original = devolucion.Venta.Documento;
            if (devolucion.Venta.ContenidoPendiente != null || original.EmpresaId != empresa ||
                original.Ambiente != leido.Ambiente || original.CodigoGeneracion is null ||
                (leido.Tipo == "nota_credito" && original.TipoDte != "03") ||
                (leido.Tipo == "retorno" && original.TipoDte != "01") ||
                !referencias.Any(r => string.Equals(r.Codigo, original.CodigoGeneracion, StringComparison.OrdinalIgnoreCase) &&
                    r.Tipo == original.TipoDte && r.Fecha == original.FechaEmision))
                throw Error("coberturas", "El respaldo no identifica el DTE original de la devolución.");
            if (leido.Tipo == "invalidacion")
            {
                var invalidado = leido.Documento.GetProperty("documento");
                if (!string.Equals(TextoRespaldo(invalidado, "numeroControl"), original.NumeroControl, StringComparison.OrdinalIgnoreCase) ||
                    !string.Equals(TextoRespaldo(invalidado, "selloRecibido"), original.SelloRecibido, StringComparison.Ordinal))
                    throw Error("contenidoJson", "Los datos del documento invalidado no coinciden con el DTE original.");
                nuevas.Add(new() { EmpresaId = empresa, VentaId = devolucion.VentaId, DevolucionId = devolucion.Id, DocumentoOriginalId = original.Id });
                continue;
            }

            var originales = await db.DocumentoItems.AsNoTracking().Where(x => x.DocumentoId == original.Id).ToArrayAsync(ct);
            var lineasVenta = await db.LineasPresupuesto.AsNoTracking()
                .Where(x => x.EmpresaId == empresa && x.PresupuestoId == devolucion.Venta.PresupuestoId && x.ProductoId != null)
                .OrderBy(x => x.Posicion).Select(x => x.Id).ToArrayAsync(ct);
            foreach (var seleccion in solicitudes.Where(x => x.DevolucionId == devolucion.Id))
            {
                var fisica = devolucion.Lineas.SingleOrDefault(x => x.Id == seleccion.LineaDevolucionId);
                if (fisica is null) throw Error("coberturas", "Selecciona una línea de la devolución indicada.");
                if (!decimal.TryParse(seleccion.Cantidad, System.Globalization.NumberStyles.AllowDecimalPoint,
                    System.Globalization.CultureInfo.InvariantCulture, out var cantidad) ||
                    cantidad <= 0 || cantidad >= 100000000000000m || Escala(cantidad) > 4)
                    throw Error("coberturas", "Ingresa una cantidad válida con hasta cuatro decimales.");

                var items = leido.Documento.GetProperty("cuerpoDocumento").EnumerateArray()
                    .Where(x => x.GetProperty("numItem").GetInt32() == seleccion.NumeroItemFiscal).ToArray();
                if (items.Length != 1) throw Error("coberturas", "Selecciona un renglón fiscal único.");
                var item = items[0];
                var referencia = TextoRespaldo(item, leido.Tipo == "retorno" ? "codigoGeneracion" : "numeroDocumento");
                if (!string.Equals(referencia, original.CodigoGeneracion, StringComparison.OrdinalIgnoreCase))
                    throw Error("coberturas", "El renglón fiscal no referencia la venta de esta devolución.");
                var lineaPresupuesto = fisica.Entrega.Descargo.PresupuestoLinea;
                var posicion = Array.IndexOf(lineasVenta, lineaPresupuesto.Id);
                var coincidentes = originales.Where(o => posicion >= 0 && o.NumItem == posicion + 1 &&
                    o.Codigo == lineaPresupuesto.Codigo &&
                    o.UniMedida == lineaPresupuesto.UnidadCodigo && !string.IsNullOrWhiteSpace(o.Codigo) &&
                    o.Codigo == TextoRespaldo(item, "codigo") &&
                    o.UniMedida == item.GetProperty("uniMedida").ToString()).ToArray();
                if (coincidentes.Length != 1)
                    throw new ConflictException("No se pudo identificar una única línea original. Revisa el respaldo.", "RESPALDO_RENGLON_AMBIGUO");
                var usadosFisicos = await db.Set<CoberturaFiscalDevolucion>().Where(x => x.EmpresaId == empresa && x.Activa &&
                    x.LineaDevolucionId == fisica.Id && !anterioresIds.Contains(x.Id)).SumAsync(x => x.Cantidad ?? 0, ct);
                var usadosItem = existente is null ? 0 : await db.Set<CoberturaFiscalDevolucion>().Where(x =>
                    x.RespaldoId == existente.Id && x.Activa && x.NumeroItemFiscal == seleccion.NumeroItemFiscal && !anterioresIds.Contains(x.Id))
                    .SumAsync(x => x.Cantidad ?? 0, ct);
                var usadosOriginal = await db.Set<CoberturaFiscalDevolucion>().Where(x =>
                    x.EmpresaId == empresa && x.Activa && x.DocumentoItemOriginalId == coincidentes[0].Id && !anterioresIds.Contains(x.Id))
                    .SumAsync(x => x.Cantidad ?? 0, ct);
                var pendienteFisico = nuevas.Where(x => x.LineaDevolucionId == fisica.Id).Sum(x => x.Cantidad ?? 0);
                var pendienteItem = nuevas.Where(x => x.NumeroItemFiscal == seleccion.NumeroItemFiscal).Sum(x => x.Cantidad ?? 0);
                var pendienteOriginal = nuevas.Where(x => x.DocumentoItemOriginalId == coincidentes[0].Id).Sum(x => x.Cantidad ?? 0);
                if (usadosFisicos + pendienteFisico + cantidad > fisica.Cantidad ||
                    usadosItem + pendienteItem + cantidad > item.GetProperty("cantidad").GetDecimal() ||
                    usadosOriginal + pendienteOriginal + cantidad > coincidentes[0].Cantidad)
                    throw new ConflictException("La cantidad supera lo disponible. Actualiza la revisión.", "RESPALDO_CANTIDAD_EXCEDIDA");
                nuevas.Add(new() { EmpresaId = empresa, VentaId = devolucion.VentaId, DevolucionId = devolucion.Id,
                    LineaDevolucionId = fisica.Id, DocumentoOriginalId = original.Id, DocumentoItemOriginalId = coincidentes[0].Id,
                    NumeroItemFiscal = seleccion.NumeroItemFiscal, Cantidad = cantidad });
            }
        }
        if (existente is null)
        {
            existente = new RespaldoFiscalDevolucion { EmpresaId = empresa, Ambiente = leido.Ambiente, Tipo = leido.Tipo,
                CodigoGeneracion = leido.CodigoGeneracion, Version = leido.Version, NumeroControl = leido.NumeroControl,
                Fecha = leido.Fecha, DocumentoId = solicitud.DocumentoId, Contenido = leido.Documento.GetRawText(),
                SelloRecibido = sello, TipoVerificacion = evidencia.Tipo!, ReferenciaVerificacion = evidencia.Referencia.Trim(),
                FechaVerificacion = evidencia.Fecha, ConfirmadoPor = usuario.UserId, ConfirmadoEnUtc = DateTime.UtcNow };
            db.Add(existente);
        }
        foreach (var anterior in anteriores) anterior.Activa = false;
        if (anteriores.Length > 0) await db.SaveChangesAsync(ct);
        existente.Coberturas.AddRange(nuevas);
        await db.SaveChangesAsync(ct);
        var documentoNota = devoluciones.Single(x => x.Id == id).Venta.DocumentoId;
        var estadoNota = await EstadoNotaRespaldoAsync(existente.DocumentoId, documentoNota, existente.Tipo, ct);
        var resultado = new { existente.Id, estado = "vinculado", existente.Tipo, existente.CodigoGeneracion,
            existente.NumeroControl, existente.Fecha, estadoNota,
            coberturas = nuevas.Select(x => new { x.DevolucionId, x.LineaDevolucionId, x.NumeroItemFiscal,
                cantidad = x.Cantidad is { } cantidad ? Abastecimiento.Exacta(cantidad) : null }).ToArray() };
        db.Add(new EventoRespaldoFiscalDevolucion { EmpresaId = empresa, RespaldoId = existente.Id, Clave = solicitud.Clave,
            Huella = huella, Accion = corregirId.HasValue ? "corregir" : "confirmar", ActorId = usuario.UserId,
            FechaUtc = DateTime.UtcNow, Motivo = motivo, Antes = antes,
            Despues = JsonSerializer.Serialize(resultado, new JsonSerializerOptions(JsonSerializerDefaults.Web)) });
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return Ok(resultado);
    }
}
