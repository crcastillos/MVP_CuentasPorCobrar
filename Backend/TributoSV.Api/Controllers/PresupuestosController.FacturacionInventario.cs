using Microsoft.EntityFrameworkCore;
using TributoSV.Domain.Entities;
using TributoSV.Infrastructure.Persistence;

namespace TributoSV.Api.Controllers;

public sealed partial class PresupuestosController
{
    private Task<List<OrigenFiscal>> OrigenesFacturacion(long empresa, long[] productos, long[]? origenes, CancellationToken ct)
    {
        var hoy = FechaFacturacion();
        var consulta = db.ConSaldo(empresa).Where(x => productos.Contains(x.ProductoId)
            && x.Estante.Activo && x.Estante.Bodega.Activo && x.Ingreso.FechaRecepcion <= hoy
            && (x.Caducidad == null || x.Caducidad >= hoy)
            && (x.Control == "NINGUNO" || x.Control == "LOTE" || x.Control == "SERIE")
            && x.Producto.TipoControlInventario == x.Control
            && db.UnidadesMedida.Any(u => u.Activo && u.Codigo == x.Unidad));
        if (origenes is not null) consulta = consulta.Where(x => origenes.Contains(x.Id));
        return consulta.OrderBy(x => x.Ingreso.FechaRecepcion).ThenBy(x => x.Ingreso.ConfirmadoEnUtc)
            .ThenBy(x => x.IngresoId).ThenBy(x => x.Id)
            .ConSaldoCalculado().Select(s => new OrigenFiscal(s.Linea.Id, s.Linea.ProductoId, s.Linea.Estante.Bodega.Nombre, s.Linea.Estante.Codigo,
                s.Linea.Lote, s.Linea.Serie, s.Linea.Caducidad, s.Linea.Unidad, s.Fisico))
            .ToListAsync(ct);
    }

    private sealed record AtribucionesVenta(Dictionary<long, decimal> Lineas,
        Dictionary<(long LineaId, long IngresoLineaId, string Unidad), decimal> Origenes);

    private Task<AtribucionesVenta> AtribucionesFacturacion(Presupuesto p, long[] origenes, CancellationToken ct) =>
        AtribucionesFacturacion(p.EmpresaId, [p.Id], origenes, ct);

    private async Task<AtribucionesVenta> AtribucionesFacturacion(long empresa, long[] presupuestos, long[] origenes, CancellationToken ct)
    {
        var asignaciones = db.Set<AsignacionBajoPedido>().AsNoTracking().Where(a => a.EmpresaId == empresa
            && presupuestos.Contains(a.PresupuestoId) && a.Cantidad > 0);
        var lineas = await asignaciones.GroupBy(a => a.PresupuestoLineaId)
            .Select(g => new { LineaId = g.Key, Cantidad = g.Sum(a => a.Cantidad) })
            .ToDictionaryAsync(x => x.LineaId, x => x.Cantidad, ct);
        if (lineas.Count == 0 || origenes.Length == 0) return new(lineas, []);

        var atribuidas = await (
            from d in Abastecimiento.Distribuciones(db, empresa)
            join a in asignaciones on d.AsignacionId equals a.Id
            where origenes.Contains(d.IngresoLineaId)
            group d by new { a.PresupuestoLineaId, d.IngresoLineaId, a.Unidad } into origen
            select new { origen.Key, Cantidad = origen.Sum(d => d.Cantidad) })
            .ToDictionaryAsync(x => (x.Key.PresupuestoLineaId, x.Key.IngresoLineaId, x.Key.Unidad), x => x.Cantidad, ct);
        return new(lineas, atribuidas);
    }

    private static decimal DisponibleBajoPedido(AtribucionesVenta cantidades, long linea, OrigenFiscal origen) =>
        origen.Unidad is { } unidad
            ? Math.Min(origen.Saldo, cantidades.Origenes.GetValueOrDefault((linea, origen.IngresoLineaId, unidad)))
            : 0m;

    private async Task<List<DescargoVenta>> ValidarDescargos(Presupuesto p, SeleccionDescargoVenta[] captura,
        IReadOnlyDictionary<long, string> unidades, CancellationToken ct)
    {
        var requeridas = p.Lineas.Where(RequiereDescargo).ToDictionary(l => l.Id);
        if (captura.Length > 2000 || captura.Any(d => d is null || !requeridas.ContainsKey(d.LineaId)
                || d.Cantidad <= 0 || d.Cantidad >= 100000000000000m || d.Cantidad.Scale > 4)
            || captura.Select(x => (x.LineaId, x.IngresoLineaId)).Distinct().Count() != captura.Length)
            throw ErrorFacturacion("descargos", "Revisa las cantidades y evita seleccionar dos veces el mismo origen para un renglón.");
        var porLinea = captura.ToLookup(x => x.LineaId);
        if (requeridas.Values.Any(l => porLinea[l.Id].Sum(d => d.Cantidad) != l.Cantidad))
            throw ErrorFacturacion("descargos", "Selecciona existencias para toda la cantidad de cada renglón.");
        if (captura.Length == 0) return [];

        var ids = captura.Select(d => d.IngresoLineaId).Distinct().ToArray();
        var posiciones = await db.LineasIngresoInventario.Where(x => x.EmpresaId == p.EmpresaId && ids.Contains(x.Id))
            .Select(x => new { x.EstanteId, x.BodegaId, x.ProductoId, x.Ingreso.CompraId }).Distinct().ToArrayAsync(ct);
        var comprasIds = posiciones.Where(x => x.CompraId != null).Select(x => x.CompraId!.Value);
        var conciliadas = await db.Set<AsignacionConciliacion>().Where(x => x.Activa && x.Conciliacion.EmpresaId == p.EmpresaId
            && ids.Contains(x.IngresoLineaId)).Select(x => x.Conciliacion.CompraId).Distinct().ToArrayAsync(ct);
        var idsCompra = comprasIds.Concat(conciliadas).Distinct().ToArray();
        var compras = await db.Compras.AsNoTracking().Where(x => x.EmpresaId == p.EmpresaId && idsCompra.Contains(x.Id))
            .OrderBy(x => x.ProveedorId).ThenBy(x => x.Id).ToListAsync(ct);
        foreach (var compra in compras) await RecepcionCompra.BloquearCompraAsync(db, compra, ct);
        foreach (var bodega in posiciones.Select(x => x.BodegaId).Distinct().Order())
            if ((await db.BloquearBodegaAsync(p.EmpresaId, bodega, ct))?.Activo != true)
                throw ConflictoFacturacion("Una bodega está inactiva. Selecciona otro origen.");
        foreach (var posicion in posiciones.Select(x => (x.BodegaId, x.EstanteId)).Distinct().OrderBy(x => x.EstanteId))
            if ((await db.BloquearEstanteAsync(posicion.BodegaId, posicion.EstanteId, ct))?.Activo != true)
                throw ConflictoFacturacion("Un estante está inactivo. Selecciona otro origen.");
        foreach (var producto in posiciones.Select(x => x.ProductoId).Distinct().Order())
            await db.BloquearProductoInventarioAsync(p.EmpresaId, producto, ct);

        var productos = requeridas.Values.Select(l => l.ProductoId!.Value).Distinct().ToArray();
        var saldos = (await OrigenesFacturacion(p.EmpresaId, productos, ids, ct)).ToDictionary(x => x.IngresoLineaId);
        var bajoPedido = await AtribucionesFacturacion(p, ids, ct);
        foreach (var grupo in captura.GroupBy(d => d.IngresoLineaId))
        {
            if (!saldos.TryGetValue(grupo.Key, out var origen) || grupo.Sum(d => d.Cantidad) > origen.Saldo ||
                (origen.Serie is not null && (grupo.Count() != 1 || grupo.First().Cantidad != 1)))
                throw ConflictoFacturacion("El origen ya no tiene existencias elegibles. Revisa las cantidades y la caducidad.");
            foreach (var d in grupo)
            {
                if (requeridas[d.LineaId].ProductoId != origen.ProductoId ||
                    origen.Unidad != unidades[d.LineaId])
                    throw ErrorFacturacion("descargos", "El origen debe corresponder al producto y a su unidad de medida.");
            }
        }
        foreach (var (lineaId, asignada) in bajoPedido.Lineas)
        {
            var aplicada = porLinea[lineaId].Sum(d =>
                Math.Min(d.Cantidad, DisponibleBajoPedido(bajoPedido, lineaId, saldos[d.IngresoLineaId])));
            if (aplicada < asignada)
                throw ConflictoFacturacion("Selecciona las existencias recibidas para la adquisición de este presupuesto.");
        }
        return captura.Select(d => new DescargoVenta
        {
            EmpresaId = p.EmpresaId, PresupuestoLineaId = d.LineaId, IngresoLineaId = d.IngresoLineaId, Cantidad = d.Cantidad,
        }).ToList();
    }
}
