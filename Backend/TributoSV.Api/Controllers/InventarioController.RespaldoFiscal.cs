using System.Data;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TributoSV.Api.Proveedores;
using TributoSV.Domain.Entities;
using TributoSV.Infrastructure.Identity;

namespace TributoSV.Api.Controllers;

public sealed record VerificacionRespaldo(string? Tipo, string? Referencia, DateOnly Fecha, string? Resultado);
public sealed record PrevisualizarRespaldo(long? DocumentoId, string? ContenidoJson, string? SelloRecibido, VerificacionRespaldo? Verificacion);

public sealed partial class InventarioController
{
    private readonly ITimeLimitedDataProtector revisionesRespaldo =
        proteccion.CreateProtector("TributoSV.Devoluciones.RespaldoFiscal.v1").ToTimeLimitedDataProtector();

    [HttpPost("devoluciones/{id:long}/respaldo-fiscal/previsualizar")]
    [Authorize(Policy = RequisitoAccesoCuenta.Cartera)]
    [RequestSizeLimit(8 * 1024 * 1024)]
    public async Task<IActionResult> PrevisualizarRespaldoFiscal(long id, PrevisualizarRespaldo captura, CancellationToken ct)
    {
        var cuenta = await acceso.ConsultarAsync(ct);
        if (cuenta?.Empresa is null || !cuenta.CarteraEmpresa || usuario.UserId is null) return Forbid();
        var empresa = cuenta.Empresa.Id;
        if (captura.DocumentoId.HasValue == !string.IsNullOrWhiteSpace(captura.ContenidoJson))
            throw Error("contenidoJson", "Selecciona un documento registrado o proporciona un JSON.");
        await using var tx = await db.IniciarTransaccionAsync(ct, IsolationLevel.RepeatableRead);
        var devolucion = await db.Set<DevolucionCliente>().AsNoTracking().Include(x => x.Venta).ThenInclude(x => x.Documento)
            .Include(x => x.Lineas).ThenInclude(x => x.IngresoLinea).ThenInclude(x => x.Producto)
            .SingleOrDefaultAsync(x => x.EmpresaId == empresa && x.Id == id, ct);
        if (devolucion is null) return NotFound();
        var nota = captura.DocumentoId.HasValue
            ? await db.Documentos.AsNoTracking().SingleOrDefaultAsync(x => x.EmpresaId == empresa && x.Id == captura.DocumentoId, ct)
            : null;
        if (captura.DocumentoId.HasValue && nota is null) return NotFound();
        var contenido = nota?.JsonOriginal ?? captura.ContenidoJson;
        if (string.IsNullOrWhiteSpace(contenido)) throw Error("contenidoJson", "El documento no conserva su contenido original.");
        var leido = LectorRespaldoFiscal.Leer(contenido);
        if (nota is not null && leido.Tipo != "nota_credito")
            throw Error("documentoId", "Selecciona una nota de crédito registrada.");
        var origen = devolucion.Venta.Documento;
        if (devolucion.Venta.ContenidoPendiente != null || origen.EmpresaId != empresa || origen.CodigoGeneracion is null ||
            origen.NumeroControl is null || origen.Ambiente != leido.Ambiente)
            throw Error("documento", "La venta requiere un DTE original completo y del mismo ambiente.");
        var referencias = ReferenciasRespaldo(leido);
        if (!referencias.Any(r => r.Codigo.Equals(origen.CodigoGeneracion, StringComparison.OrdinalIgnoreCase) &&
            r.Tipo == origen.TipoDte && r.Fecha == origen.FechaEmision))
            throw Error("contenidoJson", "El respaldo no identifica el DTE original completo de esta devolución.");
        var sello = captura.SelloRecibido?.Trim();
        var verificacion = captura.Verificacion;
        var evidenciaCompleta = !string.IsNullOrWhiteSpace(sello) && sello.Length <= 250 &&
            verificacion is { Tipo: "constancia" or "consulta_manual", Resultado: "recibido" } &&
            !string.IsNullOrWhiteSpace(verificacion.Referencia) && verificacion.Referencia.Trim().Length <= 500 &&
            verificacion.Fecha != default;
        var cantidadesPrevias = await db.Set<CoberturaFiscalDevolucion>().AsNoTracking()
            .Where(c => c.EmpresaId == empresa && c.Activa && c.LineaDevolucionId != null)
            .GroupBy(c => c.LineaDevolucionId!.Value)
            .Select(g => new { LineaId = g.Key, Cantidad = g.Sum(x => x.Cantidad ?? 0) })
            .ToDictionaryAsync(x => x.LineaId, x => x.Cantidad, ct);
        var identidadPrevia = await db.Set<RespaldoFiscalDevolucion>().AsNoTracking()
            .Where(x => x.EmpresaId == empresa && x.Ambiente == leido.Ambiente && x.CodigoGeneracion == leido.CodigoGeneracion)
            .Select(x => (long?)x.Id).SingleOrDefaultAsync(ct);
        var estadoNota = await EstadoNotaRespaldoAsync(nota?.Id, origen.Id, leido.Tipo, ct);
        var itemsPrevios = identidadPrevia is null ? new Dictionary<int, decimal>()
            : await db.Set<CoberturaFiscalDevolucion>().AsNoTracking()
                .Where(c => c.RespaldoId == identidadPrevia && c.Activa && c.NumeroItemFiscal != null)
                .GroupBy(c => c.NumeroItemFiscal!.Value)
                .Select(g => new { Item = g.Key, Cantidad = g.Sum(c => c.Cantidad ?? 0) })
                .ToDictionaryAsync(x => x.Item, x => x.Cantidad, ct);
        var renglones = leido.Tipo == "invalidacion" ? [] : leido.Documento.GetProperty("cuerpoDocumento").EnumerateArray()
            .Select(x => new
            {
                numeroItemFiscal = x.GetProperty("numItem").GetInt32(),
                documentoCodigoGeneracion = leido.Tipo == "retorno" ? TextoRespaldo(x, "codigoGeneracion") : TextoRespaldo(x, "numeroDocumento"),
                descripcion = TextoRespaldo(x, "descripcion"), unidad = x.GetProperty("uniMedida").ToString(),
                cantidadDecimal = x.GetProperty("cantidad").GetDecimal(),
            }).ToArray();
        var revision = revisionesRespaldo.Protect(JsonSerializer.Serialize(new
        {
            empresa, usuario = usuario.UserId, devolucionId = id, captura, codigo = leido.CodigoGeneracion,
        }), TimeSpan.FromMinutes(15));
        return Ok(new
        {
            revision, leido.Tipo, leido.CodigoGeneracion, leido.NumeroControl, leido.Fecha,
            estadoVerificacion = evidenciaCompleta ? "verificado" : "por_verificar", puedeConfirmar = evidenciaCompleta,
            motivos = evidenciaCompleta ? Array.Empty<string>() :
                new[] { "Documenta el sello y una constancia o consulta manual de recepción." },
            documentos = new[] { new { ventaId = devolucion.VentaId, documentoId = origen.Id, origen.CodigoGeneracion,
                fecha = origen.FechaEmision, origen.NumeroControl } },
            renglones = renglones.Select(x => new { x.numeroItemFiscal, x.documentoCodigoGeneracion,
                x.descripcion, x.unidad, cantidad = Abastecimiento.Exacta(x.cantidadDecimal),
                disponible = Abastecimiento.Exacta(Math.Max(0, x.cantidadDecimal - itemsPrevios.GetValueOrDefault(x.numeroItemFiscal))) }),
            devoluciones = new[] { new { devolucion.Id, devolucion.VentaId, lineas = devolucion.Lineas.Select(x => new
            {
                x.Id, descripcion = x.IngresoLinea.Producto.Nombre, unidad = x.IngresoLinea.Unidad,
                cantidad = Abastecimiento.Exacta(x.Cantidad),
                disponible = Abastecimiento.Exacta(Math.Max(0, x.Cantidad - cantidadesPrevias.GetValueOrDefault(x.Id))),
            }) } },
            estadoNota,
        });
    }

    private async Task<string?> EstadoNotaRespaldoAsync(long? notaId, long documentoId, string tipo, CancellationToken ct)
    {
        if (tipo != "nota_credito") return null;
        if (notaId is null) return "pendiente_revision";
        var aplicacion = await db.AplicacionesNotasCredito.AsNoTracking()
            .Where(x => x.NotaId == notaId && x.DocumentoId == documentoId)
            .Select(x => new { x.RetiradaEn }).SingleOrDefaultAsync(ct);
        return aplicacion is null ? "sin_aplicar" : aplicacion.RetiradaEn is null ? "aplicada" : "retirada";
    }

    private sealed record ReferenciaFiscal(string Codigo, string Tipo, DateOnly Fecha);

    private static ReferenciaFiscal[] ReferenciasRespaldo(RespaldoFiscalLeido respaldo)
    {
        var raiz = respaldo.Documento;
        if (respaldo.Tipo == "invalidacion")
        {
            var documento = raiz.GetProperty("documento");
            var motivo = raiz.GetProperty("motivo").GetProperty("tipoAnulacion").GetInt32();
            if (motivo is 1 or 2 && string.IsNullOrWhiteSpace(TextoRespaldo(documento, "codigoGeneracionR")))
                throw Error("contenidoJson", "La causal requiere el código de generación del reemplazo.");
            return [new(TextoRespaldo(documento, "codigoGeneracion")!, TextoRespaldo(documento, "tipoDte")!,
                DateOnly.ParseExact(TextoRespaldo(documento, "fecEmi")!, "yyyy-MM-dd"))];
        }
        return raiz.GetProperty("documentoRelacionado").EnumerateArray().Select(r => new ReferenciaFiscal(
            TextoRespaldo(r, respaldo.Tipo == "retorno" ? "codigoGeneracion" : "numeroDocumento")!,
            TextoRespaldo(r, "tipoDocumento")!, DateOnly.ParseExact(TextoRespaldo(r, "fechaEmision")!, "yyyy-MM-dd"))).ToArray();
    }

    private static string? TextoRespaldo(JsonElement elemento, string propiedad) =>
        elemento.TryGetProperty(propiedad, out var valor) && valor.ValueKind == JsonValueKind.String ? valor.GetString() : null;
}
