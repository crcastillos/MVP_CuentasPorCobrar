using System.Data;
using System.Security.Cryptography;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TributoSV.Domain.Entities;

namespace TributoSV.Api.Controllers;

public sealed record DocumentoEdicionCompra(string? Tipo, string? NumeroDocumento, DateOnly FechaEmision,
    string? Moneda, decimal Total, decimal? Impuestos, decimal? Descuentos, decimal? Cargos,
    string? SeriePeriodo, string? EvidenciaDistincion);

public sealed record LineaEdicionCompra(long Id, string? Destino, string? Descripcion,
    decimal? Cantidad, string? Unidad, decimal? Importe);

public sealed record EditarCompraRequest(string? Revision, Guid Clave, string? Motivo,
    bool ConfirmarCompensacion, string? Observacion, DocumentoEdicionCompra? Documento, LineaEdicionCompra[]? Lineas);

public sealed partial class ComprasController
{
    [HttpGet("{id:long}/edicion")]
    public async Task<IActionResult> ConsultarEdicion(long id, CancellationToken ct)
    {
        var empresa = (await EmpresaAsync(ct)).Id;
        await using var tx = await db.IniciarTransaccionAsync(ct, IsolationLevel.RepeatableRead);
        var compra = await CompraEditable(empresa, id).AsNoTracking().SingleOrDefaultAsync(ct);
        if (compra is null) return NotFound();
        var fisicas = await FilasFisicasAsync(compra, ct);
        var estado = await EvaluarEdicionAsync(compra, fisicas, ct);
        var puedeVerCxp = await PuedeVerCxP(ct);
        var puedeEditarImporteFinanciero = compra.CuentaPorPagar?.Estado != CuentaPorPagar.PendienteConfirmado || puedeVerCxp;
        var unidades = compra.Lineas.ToDictionary(l => l.Id, l => l.Unidad);
        var historial = await db.Set<EdicionCompra>().AsNoTracking().Where(x => x.EmpresaId == empresa && x.CompraId == id)
            .OrderByDescending(x => x.Id).Select(x => new
            {
                x.Id, x.Motivo, fecha = x.FechaUtc, actorId = x.Actor,
                actor = db.Users.Where(u => u.Id == x.Actor).Select(u => u.NombreCompleto ?? u.Email).FirstOrDefault() ?? x.Actor,
                x.Antes, x.Despues, compensaciones = x.Compensaciones.Select(c => new { c.IngresoLineaId, c.CompraLineaId }).ToArray(),
            }).ToListAsync(ct);
        return Ok(new
        {
            estado.Revision, editable = estado.PuedeEditarObservacion || estado.Lineas.Any(l => l.Estado != "bloqueada"),
            estado.PuedeEditarDocumento, estado.MotivoBloqueoDocumento, estado.PuedeEditarReferencia, estado.PuedeEditarObservacion,
            puedeEditarImporteFinanciero = puedeVerCxp ? puedeEditarImporteFinanciero : (bool?)null,
            cuentaPorPagar = puedeVerCxp ? FichaCxP(compra, await PagadoCxP(compra, ct)) : null,
            observacion = compra.ObservacionInterna,
            lineas = estado.Lineas.Select(l => new
            {
                l.Id, l.Numero, l.Destino, l.Estado, l.Codigo, l.Motivo, l.CantidadRecibida, l.PuedeEditarDatos,
                unidad = unidades[l.Id], cantidadRecibidaExacta = DecimalExacto(l.CantidadRecibida),
                compensaciones = l.Estado == "requiere_compensacion" ? fisicas.Where(f => f.CompraLineaId == l.Id)
                    .Select(f => new { f.IngresoId, f.IngresoLineaId, f.Cantidad, costoUnitarioExacto = DecimalExacto(f.Costo),
                        cantidadExacta = DecimalExacto(f.Cantidad), f.Lote, f.Serie, f.Bodega, f.Estante }).ToArray() : [],
            }),
            historial = historial.Select(x => new { x.Id, x.Motivo, x.fecha, x.actor, x.actorId, x.compensaciones,
                antes = JsonSerializer.Deserialize<JsonElement>(x.Antes), despues = JsonSerializer.Deserialize<JsonElement>(x.Despues) }),
        });
    }

    [HttpPut("{id:long}/edicion")]
    [RequestSizeLimit(1024 * 1024)]
    public async Task<IActionResult> EditarCompra(long id, EditarCompraRequest request, CancellationToken ct)
    {
        var empresa = (await EmpresaAsync(ct)).Id;
        var actor = usuario.UserId!;
        var motivo = TextoCompra(request.Motivo, "motivo", 500) ?? throw Error("motivo", "Documenta el motivo de la edición.");
        var cambios = request.Lineas ?? [];
        if (request.Clave == Guid.Empty || string.IsNullOrEmpty(request.Revision) || cambios.Any(l => l is null) ||
            cambios.Select(x => x.Id).Distinct().Count() != cambios.Length)
            throw Error("edicion", "Revisa las líneas y vuelve a abrir la edición.");
        var huella = HuellaEdicion(new { id, request.Revision, motivo, request.ConfirmarCompensacion,
            request.Observacion, request.Documento, lineas = cambios.OrderBy(x => x.Id) });

        await using var tx = await db.IniciarTransaccionAsync(ct);
        // Los guiones del corte toman este mismo bloqueo en exclusivo antes de bloquear
        // cuentas o escribir DTE, de modo que la pertenencia y la evidencia se leen juntas.
        await db.Database.ExecuteSqlRawAsync("SELECT pg_advisory_xact_lock_shared(570167193860411)", ct);
        if (!await db.PertenenciasEmpresa.AnyAsync(p => p.UsuarioId == actor && p.EmpresaId == empresa && !p.SoloRevisionPresupuestos, ct))
            return Forbid();
        await RecepcionCompra.BloquearAsync(db, FormattableString.Invariant($"edicion-compra:{empresa}:{request.Clave}"), ct);
        var previa = await db.Set<EdicionCompra>().AsNoTracking().SingleOrDefaultAsync(x => x.EmpresaId == empresa && x.Clave == request.Clave, ct);
        if (previa is not null)
        {
            if (previa.Huella != huella || previa.Actor != actor)
                return ConflictoEdicion("COMPRA_EDICION_CLAVE_REUTILIZADA", "Esta clave ya se usó con otros datos.");
            return Ok(new { compraId = previa.CompraId, revision = previa.RevisionResultante, edicionId = previa.Id });
        }

        var baseCompra = await db.Compras.AsNoTracking().SingleOrDefaultAsync(x => x.EmpresaId == empresa && x.Id == id, ct);
        if (baseCompra is null) return NotFound();
        await RecepcionCompra.BloquearCompraAsync(db, baseCompra, ct);
        var compra = await CompraEditable(empresa, id).SingleAsync(ct);
        var fisicas = await FilasFisicasAsync(compra, ct);
        foreach (var producto in fisicas.Select(x => x.ProductoId).Distinct().Order())
            await db.BloquearProductoInventarioAsync(empresa, producto, ct);
        // Altas y borrados toman ROW EXCLUSIVE. El borrado conserva su huella en la misma
        // transacción, por lo que SHARE estabiliza tanto los DTE vigentes como sus huellas.
        if (fisicas.Count > 0) await db.Database.ExecuteSqlRawAsync("LOCK TABLE documentos IN SHARE MODE", ct);
        var estado = await EvaluarEdicionAsync(compra, fisicas, ct);
        if (estado.Revision != request.Revision)
            return ConflictoEdicion("COMPRA_EDICION_DESACTUALIZADA", "La compra o su trazabilidad cambió. Revisa el estado actualizado.");

        var lineas = compra.Lineas.ToDictionary(l => l.Id);
        var estados = estado.Lineas.ToDictionary(l => l.Id);
        if (cambios.Any(c => !lineas.ContainsKey(c.Id)))
            throw Error("lineas", "Selecciona líneas de esta compra.");
        var antes = InstantaneaEdicion(compra);
        var pagadoCxP = await PagadoCxP(compra, ct);
        var antesCxP = FichaCxP(compra, pagadoCxP);
        var cambiosCxP = false;
        if (request.Observacion is not null)
        {
            var observacion = TextoCompra(request.Observacion, "observacion", 500);
            if (observacion != compra.ObservacionInterna && !estado.PuedeEditarObservacion)
                return ConflictoEdicion("COMPRA_EDICION_BLOQUEADA", "La trazabilidad de la compra impide cambiar la observación.");
            compra.ObservacionInterna = observacion;
        }

        var destinosDeGasto = cambios.Where(c => c.Destino == LineaCompra.Gasto && lineas[c.Id].Destino == LineaCompra.Inventario)
            .Select(c => c.Id).ToHashSet();
        var origenesCompensados = fisicas.Where(x => destinosDeGasto.Contains(x.CompraLineaId)).Select(x => x.IngresoLineaId).ToArray();
        if (origenesCompensados.Length > 0 && await db.Set<LineaSalidaInterna>()
            .AnyAsync(x => x.EmpresaId == empresa && origenesCompensados.Contains(x.IngresoLineaId), ct))
            return ConflictoEdicion("COMPRA_COMPENSACION_BLOQUEADA", "Parte de esta recepción ya se usó. Consulta el vale en Kardex.");
        if (origenesCompensados.Length > 0 && await db.Set<DescargoVenta>()
            .AnyAsync(x => x.EmpresaId == empresa && origenesCompensados.Contains(x.IngresoLineaId), ct))
            return ConflictoEdicion("COMPRA_COMPENSACION_BLOQUEADA", "Parte de esta recepción ya se usó en una venta. Consulta Kardex.");

        var compensar = new List<FilaFisicaEdicion>();
        foreach (var cambio in cambios)
        {
            var linea = lineas[cambio.Id];
            var elegible = estados[cambio.Id];
            var destino = cambio.Destino ?? linea.Destino;
            if (destino is not (LineaCompra.Inventario or LineaCompra.Gasto))
                throw Error("lineas", "Selecciona un destino para cada línea.");
            var editaDatos = (cambio.Descripcion is not null && cambio.Descripcion.Trim() != linea.Descripcion) ||
                (cambio.Cantidad.HasValue && cambio.Cantidad != linea.Cantidad) ||
                (cambio.Unidad is not null && cambio.Unidad.Trim() != linea.Unidad) ||
                (cambio.Importe.HasValue && cambio.Importe != linea.Importe);
            if (destino == linea.Destino && !editaDatos) continue;
            if ((destino != linea.Destino || (cambio.Cantidad.HasValue && cambio.Cantidad != linea.Cantidad) ||
                (cambio.Unidad is not null && cambio.Unidad.Trim() != linea.Unidad)) &&
                await db.Set<AsignacionBajoPedido>().AnyAsync(a => a.EmpresaId == empresa &&
                    a.CompraLineaId == linea.Id && a.Cantidad > 0, ct))
                return ConflictoEdicion("COMPRA_EDICION_BLOQUEADA",
                    "Esta línea abastece un presupuesto. Revisa la asignación antes de cambiar la cantidad, unidad o destino.",
                    cambio.Id, "COMPRA_BAJO_PEDIDO");
            if (elegible.Estado == "bloqueada" || (editaDatos && !elegible.PuedeEditarDatos))
                return ConflictoEdicion("COMPRA_EDICION_BLOQUEADA", elegible.Motivo ?? "Los datos documentados de esta línea son de solo lectura.", cambio.Id, elegible.Codigo);
            if (editaDatos && elegible.CantidadRecibida > 0 && ((cambio.Cantidad.HasValue && cambio.Cantidad < elegible.CantidadRecibida) ||
                (cambio.Unidad is not null && RecepcionCompra.Normalizar(cambio.Unidad) != RecepcionCompra.Normalizar(linea.Unidad))))
                return ConflictoEdicion("COMPRA_EDICION_BLOQUEADA", "La cantidad y unidad deben conservar la correspondencia con lo recibido.", cambio.Id, "RECEPCION_INCOMPATIBLE");
            if (destino == LineaCompra.Gasto && linea.Destino == LineaCompra.Inventario)
                compensar.AddRange(fisicas.Where(x => x.CompraLineaId == linea.Id));
            linea.Destino = destino;
            linea.Descripcion = cambio.Descripcion?.Trim() ?? linea.Descripcion;
            linea.Cantidad = cambio.Cantidad ?? linea.Cantidad;
            linea.Unidad = cambio.Unidad?.Trim() ?? linea.Unidad;
            linea.Importe = cambio.Importe ?? linea.Importe;
        }

        if (request.Documento is { } documento)
        {
            cambiosCxP = documento.Total != compra.Total || documento.FechaEmision != compra.FechaEmision ||
                documento.Moneda?.Trim().ToUpperInvariant() != compra.Moneda;
            if (cambiosCxP && compra.CuentaPorPagar?.Estado == CuentaPorPagar.PendienteConfirmado && !await PuedeVerCxP(ct))
                return ConflictoEdicion("COMPRA_EDICION_BLOQUEADA", "La situación financiera debe revisarse antes de cambiar estos datos.");
            if (!estado.PuedeEditarDocumento)
                return ConflictoEdicion("COMPRA_EDICION_BLOQUEADA", estado.MotivoBloqueoDocumento!);
            var referenciaCambio = RecepcionCompra.TipoDocumento(documento.Tipo ?? "") != compra.Tipo ||
                documento.NumeroDocumento?.Trim() != compra.NumeroControl || documento.FechaEmision != compra.FechaEmision ||
                TextoCompra(documento.SeriePeriodo, "seriePeriodo", 60) != compra.SeriePeriodo;
            if (pagadoCxP > 0 && (cambiosCxP || referenciaCambio))
                return ConflictoEdicion("COMPRA_EDICION_BLOQUEADA",
                    "La compra tiene pagos aplicados. Revisa esas aplicaciones antes de cambiar el documento.", dependencia: "COMPRA_CON_PAGOS");
            if (referenciaCambio && await db.Set<AsignacionBajoPedido>().AnyAsync(a => a.EmpresaId == empresa &&
                a.CompraId == compra.Id && a.Cantidad > 0, ct))
                return ConflictoEdicion("COMPRA_EDICION_BLOQUEADA",
                    "Esta compra abastece un presupuesto. Revisa la asignación antes de cambiar el respaldo.",
                    dependencia: "COMPRA_BAJO_PEDIDO");
            if (referenciaCambio && !estado.PuedeEditarReferencia)
                return ConflictoEdicion("COMPRA_EDICION_BLOQUEADA", "El respaldo de una recepción registrada se conserva.", dependencia: "RESPALDO_HISTORICO");
            var evidencia = TextoCompra(documento.EvidenciaDistincion, "evidenciaDistincion", 500);
            var requiereVerificarDuplicados = referenciaCambio || documento.Moneda?.Trim().ToUpperInvariant() != compra.Moneda ||
                documento.Total != compra.Total || evidencia != compra.EvidenciaDistincion;
            compra.Tipo = RecepcionCompra.TipoDocumento(documento.Tipo ?? "");
            compra.NumeroControl = documento.NumeroDocumento?.Trim() ?? "";
            compra.FechaEmision = documento.FechaEmision;
            compra.Moneda = documento.Moneda?.Trim().ToUpperInvariant() ?? "";
            compra.Total = documento.Total;
            compra.Impuestos = documento.Impuestos;
            compra.Descuentos = documento.Descuentos;
            compra.Cargos = documento.Cargos;
            compra.SeriePeriodo = TextoCompra(documento.SeriePeriodo, "seriePeriodo", 60);
            compra.EvidenciaDistincion = evidencia;
            compra.NumeroNormalizado = RecepcionCompra.Normalizar(compra.NumeroControl);
            compra.SerieNormalizada = RecepcionCompra.Normalizar(compra.SeriePeriodo) ?? "";
            ValidarCompraManualEditada(compra);
            if (requiereVerificarDuplicados && await BuscarConflictoCompraAsync(compra, ct) is { } conflicto) return conflicto;
        }
        else if (compra.Origen == Compra.Manual)
        {
            ValidarCompraManualEditada(compra);
        }

        var despues = InstantaneaEdicion(compra);
        if (antes == despues) throw Error("edicion", "Realiza al menos un cambio antes de confirmar.");
        if (compensar.Count > 0 && !request.ConfirmarCompensacion)
            return ConflictoEdicion("COMPRA_COMPENSACION_REQUIERE_CONFIRMACION", "Confirma la compensación de las existencias antes de guardar.");

        var fecha = DateTime.UtcNow;
        var fechaLocal = DateOnly.FromDateTime(fecha.AddHours(-6));
        compra.RevisionEdicion++;
        if (cambiosCxP && compra.CuentaPorPagar is { } ficha)
        {
            ficha.Estado = EstadoInicialCxP(compra);
            ficha.Vencimiento = null;
            ficha.Revision++;
            AuditarCxP(compra, antesCxP, Guid.NewGuid(), huella, actor,
                "La edición del documento requiere verificar nuevamente la obligación.", null);
        }
        var edicion = new EdicionCompra
        {
            EmpresaId = empresa, CompraId = id, Clave = request.Clave, Huella = huella, RevisionResultante = "",
            Actor = actor, FechaUtc = fecha, Motivo = motivo, Antes = antes, Despues = despues,
            Compensaciones = compensar.Select(x => new CompensacionCompra
            {
                IngresoLineaId = x.IngresoLineaId, CompraLineaId = x.CompraLineaId,
                FechaMovimiento = x.FechaRecepcion > fechaLocal ? x.FechaRecepcion : fechaLocal,
            }).ToList(),
        };
        db.Add(edicion);
        await db.SaveChangesAsync(ct);
        edicion.RevisionResultante = (await EvaluarEdicionAsync(compra, await FilasFisicasAsync(compra, ct), ct)).Revision;
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return Ok(new { compraId = compra.Id, revision = edicion.RevisionResultante, edicionId = edicion.Id });
    }

    private IQueryable<Compra> CompraEditable(long empresa, long id) =>
        db.Compras.Include(x => x.Lineas).Include(x => x.Proveedor).Include(x => x.CuentaPorPagar)
            .Where(x => x.EmpresaId == empresa && x.Id == id);

    private static void ValidarCompraManualEditada(Compra compra) =>
        ValidarCaptura(new CapturaCompraManual(compra.ProveedorId, compra.Tipo, compra.NumeroControl, compra.FechaEmision,
            compra.Moneda, compra.Total, compra.Impuestos, compra.Descuentos, compra.Cargos, compra.CodigoGeneracion,
            compra.SeriePeriodo, compra.EvidenciaDistincion, compra.Lineas.OrderBy(x => x.Numero)
                .Select(l => new LineaCompraManual(l.Descripcion, l.Cantidad, l.Unidad,
                    l.Importe ?? throw Error("lineas", "Una línea carece de importe documentado."), l.Destino)).ToArray()));

    private static string InstantaneaEdicion(Compra compra) => JsonSerializer.Serialize(new
    {
        tipo = compra.Tipo, numeroDocumento = compra.NumeroControl, fechaEmision = compra.FechaEmision, moneda = compra.Moneda,
        totalExacto = DecimalExacto(compra.Total), impuestosExactos = DecimalExacto(compra.Impuestos),
        descuentosExactos = DecimalExacto(compra.Descuentos), cargosExactos = DecimalExacto(compra.Cargos),
        seriePeriodo = compra.SeriePeriodo, evidenciaDistincion = compra.EvidenciaDistincion, observacion = compra.ObservacionInterna,
        lineas = compra.Lineas.OrderBy(l => l.Numero).Select(l => new { id = l.Id, numero = l.Numero,
            descripcion = l.Descripcion, cantidad = l.Cantidad, unidad = l.Unidad, importeExacto = DecimalExacto(l.Importe), destino = l.Destino }),
    });

    private static string HuellaEdicion<T>(T dato) => Convert.ToHexString(SHA256.HashData(JsonSerializer.SerializeToUtf8Bytes(dato)));

    private IActionResult ConflictoEdicion(string codigo, string detail, long? lineaId = null, string? dependencia = null) =>
        Conflict(new { codigo, detail, lineaId, dependencia });
}
