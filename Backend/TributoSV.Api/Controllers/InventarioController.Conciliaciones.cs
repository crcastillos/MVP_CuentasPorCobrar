using System.Data;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TributoSV.Domain.Entities;
using TributoSV.Domain.Exceptions;

namespace TributoSV.Api.Controllers;

public sealed record AsignarIngresoHistorico(long IngresoLineaId, long CompraLineaId, string? Unidad,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] CapturaDistribucion[]? Distribucion = null);
public sealed record ResolverIngresoHistorico(Guid Clave, long IngresoId, string? Accion, AsignarIngresoHistorico[]? Asignaciones,
    string? Motivo, string? Evidencia);

public sealed partial class InventarioController
{
    [HttpGet("compras/{compraId:long}/conciliaciones")]
    public async Task<IActionResult> ConsultarConciliaciones(long compraId, CancellationToken ct)
    {
        var empresa = await EmpresaAsync(ct);
        await using var tx = await db.IniciarTransaccionAsync(ct, IsolationLevel.RepeatableRead);
        var compra = await CompraParaRecepcionAsync(empresa, compraId, ct);
        if (compra is null) return NotFound();

        var pendientes = (await RecepcionCompra.CandidatosAsync(db, empresa, [compra], ct))[compraId];
        var historial = await db.Set<ConciliacionIngreso>().AsNoTracking().Where(x => x.EmpresaId == empresa && x.CompraId == compraId)
            .OrderByDescending(x => x.Id).Select(x => new
            {
                x.Id, x.IngresoId, actorId = x.Actor,
                actor = db.Users.Where(u => u.Id == x.Actor).Select(u => u.NombreCompleto ?? u.Email).FirstOrDefault() ?? x.Actor,
                fecha = x.FechaUtc, x.Estado, x.Motivo, x.Evidencia, x.TipoRespaldo, x.NumeroRespaldo,
                activo = x.Asignaciones.Any(a => a.Activa),
                asignaciones = x.Asignaciones.OrderBy(a => a.Id).Select(a =>
                    new { a.IngresoLineaId, a.CompraLineaId, a.Cantidad, a.Unidad, a.Activa,
                        serie = db.LineasIngresoInventario.Where(l => l.Id == a.IngresoLineaId).Select(l => l.Serie).FirstOrDefault() }).ToArray(),
            }).ToListAsync(ct);
        var ids = pendientes.Select(x => x.IngresoId).ToArray();
        var ingresos = await db.IngresosInventario.AsNoTracking().Where(x => x.EmpresaId == empresa && ids.Contains(x.Id))
            .OrderByDescending(x => x.FechaRecepcion).ThenBy(x => x.Id)
            .Select(x => new
            {
                ingresoId = x.Id, x.FechaRecepcion,
                tipoDocumentoRespaldo = x.Compra == null ? x.TipoDocumentoRespaldo : x.Compra.Tipo,
                numeroDocumentoRespaldo = x.Compra == null ? x.NumeroDocumentoRespaldo : x.Compra.NumeroControl,
                proveedor = x.Compra == null ? x.Proveedor!.Nombre : x.Compra.Proveedor.Nombre,
            }).ToListAsync(ct);
        var lineas = (await Detalles(db.Existencias(empresa).Where(x => ids.Contains(x.IngresoId) && x.CompraLineaId == null))
            .ToListAsync(ct)).ToLookup(x => x.IngresoId);
        var coincidencias = pendientes.ToDictionary(x => x.IngresoId, x => x.Coincidencia);
        var candidatos = ingresos.Select(x => new
        {
            x.ingresoId, x.FechaRecepcion, x.tipoDocumentoRespaldo, x.numeroDocumentoRespaldo, x.proveedor,
            coincidencia = coincidencias[x.ingresoId], lineas = lineas[x.ingresoId],
        }).ToArray();
        var recepciones = await db.IngresosInventario.AsNoTracking().Where(x => x.EmpresaId == empresa && x.CompraId == compraId &&
            x.Lineas.Any(l => l.CompraLineaId != null)).OrderByDescending(x => x.ConfirmadoEnUtc)
            .Select(x => new { ingresoId = x.Id, x.FechaRecepcion, x.ConfirmadoEnUtc }).ToArrayAsync(ct);
        var asignaciones = (await Abastecimiento.Consultar(db, empresa, [compraId], null, ct)).ToLookup(x => x.CompraLineaId);
        var recibidas = await RecepcionCompra.RecibidasAsync(db, empresa, [compraId], ct);
        var historialIds = historial.Select(x => x.Id).ToArray();
        var distribuciones = await Abastecimiento.ConReferencias(db, db.Set<DistribucionBajoPedido>().AsNoTracking()
            .Where(x => x.EmpresaId == empresa && x.ConciliacionId != null && historialIds.Contains(x.ConciliacionId.Value))).ToArrayAsync(ct);
        var porFisica = distribuciones.ToLookup(x => (x.ConciliacionId, x.IngresoLineaId));
        return Ok(new { candidatos, recepciones,
            lineas = compra.Lineas.Where(x => x.Destino == LineaCompra.Inventario)
                .Select(x => new { x.Id, asignaciones = asignaciones[x.Id],
                    general = Abastecimiento.General(x, recibidas.GetValueOrDefault(x.Id), asignaciones[x.Id]) }),
            historial = historial.Select(x => new { x.Id, x.IngresoId, x.actorId, x.actor, x.fecha, x.Estado, x.Motivo,
                x.Evidencia, x.TipoRespaldo, x.NumeroRespaldo, x.activo,
                asignaciones = x.asignaciones.Select(a => new { a.IngresoLineaId, a.CompraLineaId, a.Cantidad, a.Unidad, a.Activa,
                    distribucion = Abastecimiento.Detalle(a.IngresoLineaId, a.Cantidad, a.serie, porFisica[((long?)x.Id, a.IngresoLineaId)]) }),
                distribucion = x.asignaciones.SelectMany(a =>
                    Abastecimiento.Detalle(a.IngresoLineaId, a.Cantidad, a.serie, porFisica[((long?)x.Id, a.IngresoLineaId)])) }) });
    }

    [HttpPost("compras/{compraId:long}/conciliaciones")]
    [RequestSizeLimit(1024 * 1024)]
    public async Task<IActionResult> ResolverConciliacion(long compraId, ResolverIngresoHistorico request, CancellationToken ct)
    {
        var empresa = await EmpresaAsync(ct);
        var accion = request.Accion;
        if (request.Clave == Guid.Empty || request.IngresoId <= 0 || accion is not ("conciliar" or "descartar" or "corregir"))
            throw Error("conciliacion", "Revisa el ingreso, la operación y la clave de confirmación.");
        var motivo = TextoBreve(request.Motivo, 500, "motivo", "el motivo");
        var evidencia = TextoBreve(request.Evidencia, 500, "evidencia", "la evidencia");
        if (((accion == "corregir" || accion == "descartar") && motivo is null) || (accion == "descartar" && evidencia is null))
            throw Error("motivo", "Documenta el motivo de la decisión y la evidencia para descartar.");
        if (request.Asignaciones?.Any(x => x is null) == true || (accion == "descartar" && request.Asignaciones is { Length: > 0 }))
            throw Error("asignaciones", "Revisa las asignaciones de esta operación.");
        var asignaciones = (request.Asignaciones ?? []).OrderBy(x => x.IngresoLineaId).ToArray();
        var huella = Huella(new { compraId, request.IngresoId, accion, motivo, evidencia, asignaciones });

        await using var tx = await db.IniciarTransaccionAsync(ct);
        await RecepcionCompra.BloquearAsync(db, FormattableString.Invariant($"conciliacion:{empresa}:{request.Clave}"), ct);
        var eventos = db.Set<ConciliacionIngreso>().Where(x => x.EmpresaId == empresa);
        var repetida = await eventos.AsNoTracking().SingleOrDefaultAsync(x => x.Clave == request.Clave, ct);
        if (repetida is not null)
        {
            if (repetida.Actor != usuario.UserId || repetida.Huella != huella)
                throw new ConflictException("Esta clave se usó con otra confirmación. Revisa los datos.", "CONCILIACION_CLAVE_REUTILIZADA");
            return Ok(new { repetida.Id });
        }

        var compra = await CompraParaRecepcionAsync(empresa, compraId, ct);
        if (compra is null) return NotFound();
        await RecepcionCompra.BloquearCompraAsync(db, compra, ct);
        compra = await CompraParaRecepcionAsync(empresa, compraId, ct);
        if (compra is null) return NotFound();
        var ingreso = await db.IngresosInventario.AsNoTracking().Include(x => x.Lineas)
            .SingleOrDefaultAsync(x => x.EmpresaId == empresa && x.Id == request.IngresoId, ct);
        if (ingreso is null) return NotFound();
        if (ingreso.CompraId is { } compraDirecta && compraDirecta != compraId)
            throw IngresoVinculado();
        if (ingreso.CompraId is null && ingreso.ProveedorId != compra.ProveedorId) return NotFound();
        var activas = await db.Set<AsignacionConciliacion>()
            .Where(x => x.Activa && x.Conciliacion.EmpresaId == empresa && x.Conciliacion.IngresoId == ingreso.Id)
            .Include(x => x.Conciliacion).ToListAsync(ct);
        if (activas.Any(x => x.Conciliacion.CompraId != compraId) || (activas.Count > 0 && accion != "corregir"))
            throw IngresoVinculado();
        if (accion == "corregir" && activas.Count == 0)
            throw new ConflictException("El ingreso ya no tiene un vínculo activo. Actualiza la revisión.", "CONCILIACION_SIN_VINCULO");
        foreach (var producto in ingreso.Lineas.Select(x => x.ProductoId).Distinct().Order())
            await db.BloquearProductoInventarioAsync(empresa, producto, ct);
        var activasIds = activas.Select(a => a.IngresoLineaId).ToArray();
        if (accion == "corregir" && await db.Set<LineaSalidaInterna>()
            .AnyAsync(x => x.EmpresaId == empresa && activasIds.Contains(x.IngresoLineaId), ct))
            throw new ConflictException("Esta recepción ya tiene una salida por uso interno. Consulta el vale en Kardex.");
        if (accion == "corregir" && await db.Set<CompensacionCompra>().AnyAsync(x => activasIds.Contains(x.IngresoLineaId), ct))
            throw new ConflictException("La conciliación contiene una línea compensada. Consulta el historial.", "CONCILIACION_LINEA_COMPENSADA");

        var coincidencia = RecepcionCompra.Coincidencia(compra, ingreso);
        if (accion == "descartar")
        {
            if (coincidencia is null || ingreso.CompraId.HasValue)
                throw RespaldoIncompatible();
            if (await eventos.Where(x => x.CompraId == compraId && x.IngresoId == ingreso.Id)
                    .OrderByDescending(x => x.Id).Select(x => x.Estado).FirstOrDefaultAsync(ct) == "descartada")
                throw new ConflictException("Este ingreso ya fue descartado. Actualiza la revisión.", "CONCILIACION_DESCARTADA");
        }
        else if (!(accion == "corregir" && asignaciones.Length == 0) && coincidencia != "exacta" &&
            !(coincidencia == "probable" && compra.SeriePeriodo is not null && evidencia is not null
            && RecepcionCompra.Normalizar(ingreso.NumeroDocumentoRespaldo) == RecepcionCompra.Normalizar(compra.NumeroControl)
            && RecepcionCompra.TipoDocumento(ingreso.TipoDocumentoRespaldo ?? "") == compra.Tipo))
            throw RespaldoIncompatible();

        var elegibles = compra.Lineas.Where(x => x.Destino == LineaCompra.Inventario).ToDictionary(x => x.Id);
        if (elegibles.Count == 0) throw Error("compra", "Esta compra no tiene líneas clasificadas para inventario.");
        var nuevas = accion == "descartar" || (accion == "corregir" && asignaciones.Length == 0) ? []
            : ValidarAsignaciones(ingreso, asignaciones, elegibles, evidencia);
        if (asignaciones.Any(x => x.Distribucion is { Length: > 0 }) && evidencia is null)
            throw Error("evidencia", "Indica el respaldo que permite atribuir la recepción al presupuesto.");
        var anterioresPorLinea = activas.GroupBy(x => x.CompraLineaId).ToDictionary(x => x.Key, x => x.Sum(y => y.Cantidad));
        var nuevasPorLinea = nuevas.GroupBy(x => x.CompraLineaId).ToDictionary(x => x.Key, x => x.Sum(y => y.Cantidad));
        if (accion == "corregir")
        {
            if (await db.Set<DescargoVenta>().AnyAsync(x => x.EmpresaId == empresa && x.IngresoLinea.IngresoId == ingreso.Id, ct))
                throw new ConflictException("La recepción ya se usó en una venta. Consulta el descargo en Kardex.",
                    "CONCILIACION_RECEPCION_FACTURADA");
            var conciliacionesActivas = activas.Select(x => x.ConciliacionId).Distinct().ToArray();
            var conAtribucion = await db.Set<DistribucionBajoPedido>().AnyAsync(x => x.EmpresaId == empresa &&
                x.ConciliacionId != null && conciliacionesActivas.Contains(x.ConciliacionId.Value), ct);
            if (conAtribucion && nuevas.Count == 0)
                throw new ConflictException("La recepción ya está atribuida. Indica la distribución corregida para conservar el vínculo.",
                    "CONCILIACION_BAJO_PEDIDO");
            var afectadas = anterioresPorLinea.Keys.Union(nuevasPorLinea.Keys)
                .Where(id => conAtribucion || anterioresPorLinea.GetValueOrDefault(id) != nuevasPorLinea.GetValueOrDefault(id)).ToArray();
            var inicio = await eventos.Where(x => x.CompraId == compraId && x.IngresoId == ingreso.Id && x.Estado == "conciliada")
                .MaxAsync(x => x.FechaUtc, ct);
            if (await db.LineasIngresoInventario.AnyAsync(x => x.EmpresaId == empresa && x.Ingreso.CompraId == compraId &&
                x.CompraLineaId != null && afectadas.Contains(x.CompraLineaId.Value) && x.Ingreso.ConfirmadoEnUtc >= inicio, ct) ||
                await db.Set<AsignacionConciliacion>().AnyAsync(x => x.Activa && afectadas.Contains(x.CompraLineaId) &&
                    x.Conciliacion.EmpresaId == empresa && x.Conciliacion.CompraId == compraId &&
                    x.Conciliacion.IngresoId != ingreso.Id && x.Conciliacion.FechaUtc >= inicio, ct))
                throw new ConflictException("Hay recepciones posteriores que dependen de esta conciliación. Revisa esas recepciones antes de corregir el vínculo.",
                    "CONCILIACION_RECEPCIONES_POSTERIORES");
        }

        if (nuevasPorLinea.Count > 0)
        {
            var recibidas = await RecepcionCompra.RecibidasAsync(db, empresa, [compraId], ct);
            foreach (var (linea, cantidad) in nuevasPorLinea)
                if (recibidas.GetValueOrDefault(linea) - anterioresPorLinea.GetValueOrDefault(linea) + cantidad > elegibles[linea].Cantidad)
                    throw new ConflictException("Cambió la cantidad pendiente. Revisa el saldo actualizado.", "COMPRA_SALDO_INSUFICIENTE");
        }

        foreach (var anterior in activas) anterior.Activa = false;
        if (activas.Count > 0) await db.SaveChangesAsync(ct);
        var evento = new ConciliacionIngreso
        {
            EmpresaId = empresa, CompraId = compraId, IngresoId = ingreso.Id, Clave = request.Clave, Huella = huella,
            Estado = accion switch { "conciliar" => "conciliada", "descartar" => "descartada", _ => nuevas.Count == 0 ? "retirada" : "corregida" },
            Actor = usuario.UserId!, FechaUtc = DateTime.UtcNow,
            TipoRespaldo = ingreso.CompraId.HasValue ? compra.Tipo : ingreso.TipoDocumentoRespaldo,
            NumeroRespaldo = ingreso.CompraId.HasValue ? compra.NumeroControl : ingreso.NumeroDocumentoRespaldo,
            Motivo = motivo, Evidencia = evidencia, Asignaciones = nuevas,
        };
        if (nuevas.Count > 0)
        {
            var destinos = await Abastecimiento.Consultar(db, empresa, [compraId], null, ct);
            var distribuir = new Abastecimiento.Recepcion(db, empresa, destinos);
            var fisicas = ingreso.Lineas.ToDictionary(x => x.Id);
            var capturas = asignaciones.ToDictionary(x => x.IngresoLineaId);
            var recibidas = await RecepcionCompra.RecibidasAsync(db, empresa, [compraId], ct);
            var idsCompra = elegibles.Keys.ToArray();
            var atribuidas = await Abastecimiento.Distribuciones(db, empresa).Where(x => idsCompra.Contains(x.CompraLineaId))
                .GroupBy(x => x.CompraLineaId).ToDictionaryAsync(x => x.Key, x => x.Sum(y => y.Cantidad), ct);
            foreach (var nueva in nuevas)
            {
                var fisica = fisicas[nueva.IngresoLineaId];
                fisica.Unidad = nueva.Unidad;
                distribuir.Distribuir(elegibles[nueva.CompraLineaId],
                    recibidas.GetValueOrDefault(nueva.CompraLineaId) - atribuidas.GetValueOrDefault(nueva.CompraLineaId),
                    [fisica], capturas[nueva.IngresoLineaId].Distribucion, evento);
            }
        }
        db.Add(evento);
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return Ok(new { evento.Id });
    }

    private Task<Compra?> CompraParaRecepcionAsync(long empresa, long compraId, CancellationToken ct) =>
        db.Compras.AsNoTracking().Include(x => x.Lineas).SingleOrDefaultAsync(x => x.EmpresaId == empresa && x.Id == compraId, ct);

    private static List<AsignacionConciliacion> ValidarAsignaciones(IngresoInventario ingreso, AsignarIngresoHistorico[] asignaciones,
        IReadOnlyDictionary<long, LineaCompra> elegibles, string? evidencia)
    {
        var fisicas = ingreso.Lineas.Where(x => x.CompraLineaId == null).ToDictionary(x => x.Id);
        if (fisicas.Count == 0 || asignaciones.Length != fisicas.Count ||
            asignaciones.Select(x => x.IngresoLineaId).Distinct().Count() != fisicas.Count)
            throw Error("asignaciones", "Selecciona una línea de la factura para cada línea completa del ingreso.");
        var nuevas = new List<AsignacionConciliacion>(asignaciones.Length);
        foreach (var asignacion in asignaciones)
        {
            if (!fisicas.TryGetValue(asignacion.IngresoLineaId, out var fisica) ||
                !elegibles.TryGetValue(asignacion.CompraLineaId, out var comprada))
                throw Error("asignaciones", "Selecciona una línea de inventario de esta compra para cada línea del ingreso.");
            var unidad = TextoBreve(asignacion.Unidad, 60, "unidad", "la unidad verificada");
            var normalizada = RecepcionCompra.Normalizar(unidad);
            if (unidad is null || (comprada.Unidad is not null && RecepcionCompra.Normalizar(comprada.Unidad) != normalizada) ||
                (fisica.Unidad is not null && RecepcionCompra.Normalizar(fisica.Unidad) != normalizada) ||
                ((fisica.Unidad is null || comprada.Unidad is null) && evidencia is null))
                throw new ConflictException("No se pudo comprobar la unidad documentada para ambas líneas. Revisa el respaldo.",
                    "CONCILIACION_RESPALDO_INCOMPATIBLE");
            nuevas.Add(new AsignacionConciliacion
            {
                IngresoLineaId = fisica.Id, CompraLineaId = comprada.Id, Cantidad = fisica.Cantidad, Unidad = unidad, Activa = true,
            });
        }
        return nuevas;
    }

    private static ConflictException RespaldoIncompatible() =>
        new("No se pudo comprobar que este ingreso corresponda a la factura. Revisa el respaldo.", "CONCILIACION_RESPALDO_INCOMPATIBLE");

    private static ConflictException IngresoVinculado() =>
        new("Este ingreso ya tiene un vínculo. Actualiza la revisión.", "CONCILIACION_INGRESO_VINCULADO");
}
