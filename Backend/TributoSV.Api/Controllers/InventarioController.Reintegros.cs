using System.Data;
using System.Globalization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TributoSV.Domain.Entities;
using TributoSV.Domain.Exceptions;
using TributoSV.Infrastructure.Persistence;

namespace TributoSV.Api.Controllers;

public sealed record LineaReintegroRequest(long DescargoId, string? Cantidad, long EstanteId, string? Condicion);
public sealed record ConfirmarReintegroRequest(Guid Clave, string? Revision, bool VerificacionFisica,
    string? Motivo, string? ReferenciaVerificacion, LineaReintegroRequest[]? Lineas);

public sealed partial class InventarioController
{
    [HttpGet("reintegros/pendientes")]
    public async Task<IActionResult> PendientesReintegro(int pagina, int tamano, CancellationToken ct)
    {
        var empresa = await EmpresaAsync(ct);
        await using var tx = await db.IniciarTransaccionAsync(ct, IsolationLevel.RepeatableRead);
        var saldos = db.Existencias(empresa).ConSaldoCalculado().Where(x => x.Fisico > 0m);
        var consulta = db.Set<LineaReintegroInvalidacion>().AsNoTracking()
            .Where(l => l.EmpresaId == empresa && l.IngresoLinea.PendienteDisposicion &&
                saldos.Any(x => x.Linea.Id == l.IngresoLineaId));
        var total = await consulta.CountAsync(ct);
        (pagina, tamano) = PaginaDevolucion(pagina, tamano, total);
        var filas = await consulta.OrderByDescending(l => l.Reintegro.ConfirmadoEnUtc).ThenByDescending(l => l.Id)
            .Skip((pagina - 1) * tamano).Take(tamano)
            .Select(l => new { l.ReintegroId, l.VentaId, lineaId = l.Id, l.IngresoLineaId, l.DescargoId,
                Cantidad = saldos.Where(i => i.Linea.Id == l.IngresoLineaId).Select(i => i.Fisico).Single(), l.Condicion,
                l.IngresoLinea.Unidad, l.IngresoLinea.Lote, l.IngresoLinea.Serie, l.IngresoLinea.Caducidad,
                codigo = l.IngresoLinea.Producto.Codigo, nombre = l.IngresoLinea.Producto.Nombre,
                bodega = l.IngresoLinea.Estante.Bodega.Nombre, estante = l.IngresoLinea.Estante.Codigo }).ToArrayAsync(ct);
        await tx.CommitAsync(ct);
        return Ok(new { items = filas.Select(x => new { x.ReintegroId, x.VentaId, x.lineaId, x.IngresoLineaId, x.DescargoId,
            cantidad = Abastecimiento.Exacta(x.Cantidad), x.Condicion, x.Unidad, x.Lote, x.Serie, x.Caducidad,
            x.codigo, x.nombre, x.bodega, x.estante }), total, pagina, tamano });
    }

    private async Task<long?> RespaldoInvalidacion(long empresa, long documentoId, CancellationToken ct)
    {
        var respaldo = await db.Set<InvalidacionDocumento>().AsNoTracking().Where(i => i.EmpresaId == empresa && i.DocumentoId == documentoId)
            .Select(i => (long?)i.RespaldoId).SingleOrDefaultAsync(ct);
        return respaldo ?? await db.Set<CoberturaFiscalDevolucion>().AsNoTracking()
            .Where(c => c.EmpresaId == empresa && c.DocumentoOriginalId == documentoId && c.Activa && c.Respaldo.Tipo == "invalidacion")
            .OrderBy(c => c.RespaldoId).Select(c => (long?)c.RespaldoId).FirstOrDefaultAsync(ct);
    }

    private async Task<Dictionary<long, decimal>> CantidadesReintegradas(long empresa, long ventaId, CancellationToken ct) =>
        await db.Set<LineaReintegroInvalidacion>().AsNoTracking().Where(l => l.EmpresaId == empresa && l.VentaId == ventaId)
            .GroupBy(l => l.DescargoId).Select(g => new { Id = g.Key, Cantidad = g.Sum(x => x.Cantidad) })
            .ToDictionaryAsync(x => x.Id, x => x.Cantidad, ct);

    private static string RevisionReintegro(VentaPresupuesto venta, Dictionary<long, decimal> entregadas, Dictionary<long, decimal> reintegradas) =>
        Huella(venta.Descargos.OrderBy(d => d.Id).Select(d => new { d.Id, d.Cantidad,
            Entregada = entregadas.GetValueOrDefault(d.Id), Reintegrada = reintegradas.GetValueOrDefault(d.Id) }).ToArray());

    [HttpGet("despachos/{ventaId:long}/reintegros")]
    public async Task<IActionResult> ConsultarReintegros(long ventaId, CancellationToken ct)
    {
        var empresa = await EmpresaAsync(ct);
        await using var tx = await db.IniciarTransaccionAsync(ct, IsolationLevel.RepeatableRead);
        var venta = await VentaDespacho(empresa, ventaId, ct);
        if (venta is null) return NotFound();
        var respaldo = await RespaldoInvalidacion(empresa, venta.DocumentoId, ct);
        var entregadas = CantidadesDespachadas(venta);
        var reintegradas = await CantidadesReintegradas(empresa, ventaId, ct);
        var origenes = venta.Descargos.Select(d => d.IngresoLineaId).ToArray();
        var compensados = await db.LineasIngresoInventario.AsNoTracking()
            .Where(i => i.EmpresaId == empresa && origenes.Contains(i.Id) && i.Compensacion != null)
            .Select(i => i.Id).ToArrayAsync(ct);
        var habilitado = respaldo.HasValue && venta.SeguimientoDespacho && FiscalRegistradoDespacho(venta) && compensados.Length == 0;
        var lineas = venta.Descargos.OrderBy(d => d.Id).Select(d => new {
            descargoId = d.Id, productoId = d.IngresoLinea.ProductoId, d.IngresoLinea.Unidad, d.IngresoLinea.Lote,
            d.IngresoLinea.Serie, d.IngresoLinea.Caducidad, cantidadDescargada = Abastecimiento.Exacta(d.Cantidad),
            cantidadEntregada = Abastecimiento.Exacta(entregadas.GetValueOrDefault(d.Id)),
            cantidadReintegrada = Abastecimiento.Exacta(reintegradas.GetValueOrDefault(d.Id)),
            cantidadReintegrable = habilitado ? Abastecimiento.Exacta(Math.Max(0, d.Cantidad - entregadas.GetValueOrDefault(d.Id) - reintegradas.GetValueOrDefault(d.Id))) : null,
            motivo = habilitado ? null : "La venta requiere invalidación confirmada y seguimiento de entrega verificable.",
        }).ToArray();
        await tx.CommitAsync(ct);
        return Ok(new { ventaId, venta.DocumentoId, invalidado = respaldo.HasValue,
            revision = RevisionReintegro(venta, entregadas, reintegradas), lineas });
    }

    [HttpPost("despachos/{ventaId:long}/reintegros")]
    public async Task<IActionResult> ConfirmarReintegro(long ventaId, ConfirmarReintegroRequest captura, CancellationToken ct)
    {
        var empresa = await EmpresaAsync(ct);
        var actor = usuario.UserId!;
        var motivo = TextoBreve(captura.Motivo, 500, "motivo", "el motivo") ?? throw Error("motivo", "Indica el motivo del reintegro.");
        var referencia = TextoBreve(captura.ReferenciaVerificacion, 250, "referenciaVerificacion", "la verificación") ??
            throw Error("referenciaVerificacion", "Documenta la verificación física.");
        if (!captura.VerificacionFisica || captura.Clave == Guid.Empty || string.IsNullOrWhiteSpace(captura.Revision) || captura.Lineas is not { Length: > 0 and <= 200 })
            throw Error("lineas", "Confirma la verificación física y selecciona las unidades.");
        var seleccion = new SortedDictionary<long, (decimal Cantidad, long EstanteId, string Condicion)>();
        foreach (var linea in captura.Lineas)
        {
            if (linea is null || linea.DescargoId <= 0 || linea.EstanteId <= 0 || linea.Condicion is not ("apta" or "danada" or "vencida") ||
                linea.Cantidad is not { Length: > 0 and <= 19 } texto || texto.Any(c => !char.IsAsciiDigit(c) && c != '.') ||
                !decimal.TryParse(texto, NumberStyles.AllowDecimalPoint, CultureInfo.InvariantCulture, out var cantidad) ||
                cantidad <= 0 || cantidad >= 100000000000000m || cantidad.Scale > 4 ||
                !seleccion.TryAdd(linea.DescargoId, (cantidad, linea.EstanteId, linea.Condicion)))
                throw Error("lineas", "Revisa las cantidades y selecciona cada descargo una sola vez.");
        }
        var huella = Huella(new { ventaId, captura.Revision, motivo, referencia,
            lineas = seleccion.Select(s => new { DescargoId = s.Key, s.Value.Cantidad, s.Value.EstanteId, s.Value.Condicion }).ToArray() });
        await using var tx = await db.IniciarTransaccionAsync(ct);
        await RecepcionCompra.BloquearAsync(db, $"reintegro-clave:{empresa}:{captura.Clave}", ct);
        await RecepcionCompra.BloquearAsync(db, $"despacho-venta:{empresa}:{ventaId}", ct);
        var previa = await db.Set<ReintegroInvalidacion>().AsNoTracking().Include(x => x.Lineas)
            .SingleOrDefaultAsync(x => x.EmpresaId == empresa && x.Clave == captura.Clave, ct);
        if (previa is not null)
        {
            if (previa.VentaId != ventaId || previa.ActorId != actor || previa.Huella != huella)
                throw new ConflictException("La clave corresponde a otra operación.", "REINTEGRO_CLAVE");
            var previoIngreso = await db.LineasIngresoInventario.Where(x => x.Id == previa.Lineas.First().IngresoLineaId).Select(x => x.IngresoId).SingleAsync(ct);
            return Ok(new { ingresoId = previoIngreso, ventaId });
        }
        var venta = await VentaDespacho(empresa, ventaId, ct);
        if (venta is null) return NotFound();
        var bloqueado = await db.Database.SqlQuery<long>($"SELECT id AS \"Value\" FROM documentos WHERE id = {venta.DocumentoId} AND empresa_id = {empresa} FOR UPDATE").ToListAsync(ct);
        if (bloqueado.Count != 1) return NotFound();
        var respaldo = await RespaldoInvalidacion(empresa, venta.DocumentoId, ct);
        if (respaldo is null || !venta.SeguimientoDespacho || !FiscalRegistradoDespacho(venta))
            throw new ConflictException("La invalidación o el seguimiento de la entrega no se pueden verificar.", "REINTEGRO_NO_PERMITIDO");
        var entregadas = CantidadesDespachadas(venta);
        var reintegradas = await CantidadesReintegradas(empresa, ventaId, ct);
        if (captura.Revision != RevisionReintegro(venta, entregadas, reintegradas))
            throw new ConflictException("La cantidad cambió. Actualiza el detalle.", "REINTEGRO_CAMBIO");
        var descargos = venta.Descargos.ToDictionary(d => d.Id);
        if (seleccion.Keys.Any(id => !descargos.ContainsKey(id))) throw Error("lineas", "Selecciona descargos de esta venta.");
        var origenes = venta.Descargos.Select(d => d.IngresoLineaId).ToArray();
        if (await db.LineasIngresoInventario.AnyAsync(i => i.EmpresaId == empresa && origenes.Contains(i.Id) && i.Compensacion != null, ct))
            throw new ConflictException("La venta contiene un origen compensado que requiere revisión.", "REINTEGRO_NO_PERMITIDO");
        var posiciones = await BloquearUbicacionesAsync(empresa, seleccion.Values.Select(x => x.EstanteId), ct);
        foreach (var producto in seleccion.Keys.Select(id => descargos[id].IngresoLinea.ProductoId).Distinct().Order())
            await db.BloquearProductoInventarioAsync(empresa, producto, ct);
        var ahora = DateTime.UtcNow;
        var hoy = FechaSalidaInterna(ahora);
        var ingreso = new IngresoInventario { EmpresaId = empresa, Clave = Guid.NewGuid(), Huella = huella,
            FechaRecepcion = hoy, ConfirmadoPor = actor, ConfirmadoEnUtc = ahora };
        var reintegro = new ReintegroInvalidacion { EmpresaId = empresa, VentaId = ventaId, RespaldoId = respaldo.Value,
            Clave = captura.Clave, Huella = huella, Motivo = motivo, ReferenciaVerificacion = referencia, ActorId = actor, ConfirmadoEnUtc = ahora };
        var series = new HashSet<(long, string)>();
        foreach (var (id, seleccionada) in seleccion)
        {
            var descargo = descargos[id];
            var origen = descargo.IngresoLinea;
            if (seleccionada.Cantidad > descargo.Cantidad - entregadas.GetValueOrDefault(id) - reintegradas.GetValueOrDefault(id))
                throw new ConflictException("La cantidad disponible cambió. Actualiza el detalle.", "REINTEGRO_CAMBIO");
            if (origen.Serie is not null && (seleccionada.Cantidad != 1 || !series.Add((origen.ProductoId, origen.Serie.ToUpperInvariant())) ||
                await db.ConSaldoFisico(empresa).AnyAsync(x => x.ProductoId == origen.ProductoId && x.Serie != null && x.Serie.ToUpper() == origen.Serie.ToUpper(), ct)))
                throw new ConflictException("Esta serie ya está en inventario.", "REINTEGRO_SERIE_DUPLICADA");
            var producto = await db.Productos.AsNoTracking().SingleAsync(p => p.EmpresaId == empresa && p.Id == origen.ProductoId, ct);
            if (producto.UnidadCodigo != origen.Unidad || producto.TipoControlInventario != origen.Control)
                throw new ConflictException("La unidad o control del producto cambió.", "REINTEGRO_NO_PERMITIDO");
            if (origen.Caducidad < hoy && seleccionada.Condicion != "vencida") throw Error("condicion", "El lote venció. Regístralo como vencido.");
            if (seleccionada.Condicion == "vencida" && (origen.Caducidad is null || origen.Caducidad >= hoy)) throw Error("condicion", "Revisa la fecha de vencimiento.");
            var fila = new LineaIngresoInventario { EmpresaId = empresa, ProductoId = origen.ProductoId,
                BodegaId = posiciones[seleccionada.EstanteId], EstanteId = seleccionada.EstanteId, Control = origen.Control,
                Cantidad = seleccionada.Cantidad, CostoUnitario = origen.CostoUnitario, Unidad = origen.Unidad,
                Serie = origen.Serie, Lote = origen.Lote, Caducidad = origen.Caducidad, PaisCodigo = origen.PaisCodigo,
                FechaIngresoOriginal = origen.FechaIngresoOriginal ?? origen.Ingreso.FechaRecepcion,
                EsReintegroInvalidacion = true, PendienteDisposicion = seleccionada.Condicion != "apta" };
            ingreso.Lineas.Add(fila);
            reintegro.Lineas.Add(new LineaReintegroInvalidacion { EmpresaId = empresa, VentaId = ventaId,
                DescargoId = id, Cantidad = seleccionada.Cantidad, Condicion = seleccionada.Condicion, IngresoLinea = fila });
        }
        db.Add(ingreso); db.Add(reintegro);
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return Created($"/api/inventario/ingresos/{ingreso.Id}", new { ingresoId = ingreso.Id, ventaId });
    }
}
