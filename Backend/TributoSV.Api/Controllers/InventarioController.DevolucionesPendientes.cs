using System.Data;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TributoSV.Domain.Entities;
using TributoSV.Infrastructure.Persistence;

namespace TributoSV.Api.Controllers;

public sealed partial class InventarioController
{
    [HttpGet("devoluciones/pendientes")]
    public async Task<IActionResult> PendientesDevolucion(int pagina, int tamano, string? buscar, string? condicion,
        DateOnly? fechaDesde, DateOnly? fechaHasta, long? bodegaId, long? estanteId, CancellationToken ct)
    {
        var empresa = await EmpresaAsync(ct);
        if (fechaDesde > fechaHasta) throw Error("fechaDesde", "La fecha inicial debe ser anterior o igual a la final.");
        if (condicion is not (null or "" or "danada" or "vencida"))
            throw Error("condicion", "Selecciona una condición válida.");
        await using var tx = await db.IniciarTransaccionAsync(ct, IsolationLevel.RepeatableRead);
        var saldos = db.Existencias(empresa).ConSaldoCalculado().Where(x => x.Fisico > 0m);
        var consulta = db.Set<LineaDevolucionCliente>().AsNoTracking().Where(l =>
            l.EmpresaId == empresa && l.IngresoLinea.PendienteDisposicion &&
            saldos.Any(x => x.Linea.Id == l.IngresoLineaId));
        if (condicion is { Length: > 0 }) consulta = consulta.Where(x => x.Condicion == condicion);
        if (fechaDesde is { } desde) consulta = consulta.Where(x => x.Devolucion.Fecha >= desde);
        if (fechaHasta is { } hasta) consulta = consulta.Where(x => x.Devolucion.Fecha <= hasta);
        if (bodegaId is { } b) consulta = consulta.Where(x => x.IngresoLinea.BodegaId == b);
        if (estanteId is { } e) consulta = consulta.Where(x => x.IngresoLinea.EstanteId == e);
        if (buscar?.Trim().ToUpperInvariant() is { Length: > 0 } texto)
            consulta = consulta.Where(x => x.IngresoLinea.Producto.Codigo.ToUpper().Contains(texto) ||
                x.IngresoLinea.Producto.Nombre.ToUpper().Contains(texto) ||
                x.IngresoLinea.Estante.Codigo.ToUpper().Contains(texto) ||
                x.IngresoLinea.Estante.Bodega.Nombre.ToUpper().Contains(texto) ||
                x.IngresoLinea.Estante.Bodega.Codigo.ToUpper().Contains(texto) ||
                (x.IngresoLinea.Serie != null && x.IngresoLinea.Serie.ToUpper().Contains(texto)) ||
                (x.IngresoLinea.Lote != null && x.IngresoLinea.Lote.ToUpper().Contains(texto)));
        var total = await consulta.CountAsync(ct);
        (pagina, tamano) = PaginaDevolucion(pagina, tamano, total);
        var filas = await consulta.OrderByDescending(x => x.Devolucion.Fecha).ThenByDescending(x => x.Id)
            .Skip((pagina - 1) * tamano).Take(tamano).Select(x => new {
                x.DevolucionId, LineaId = x.Id, x.IngresoLineaId, x.Devolucion.Fecha, x.IngresoLinea.Producto.Codigo,
                x.IngresoLinea.Producto.Nombre, Cantidad = saldos.Where(i => i.Linea.Id == x.IngresoLineaId)
                    .Select(i => i.Fisico).Single(), x.IngresoLinea.Unidad, x.Condicion,
                Bodega = x.IngresoLinea.Estante.Bodega.Nombre, Estante = x.IngresoLinea.Estante.Codigo,
                x.IngresoLinea.Serie, x.IngresoLinea.Lote, x.IngresoLinea.Caducidad, x.IngresoLinea.CostoUnitario,
            }).ToArrayAsync(ct);
        await tx.CommitAsync(ct);
        return Ok(new { items = filas.Select(x => new { x.DevolucionId, x.LineaId, x.IngresoLineaId, x.Fecha,
            x.Codigo, x.Nombre, cantidad = Abastecimiento.Exacta(x.Cantidad), x.Unidad, x.Condicion,
            x.Bodega, x.Estante, x.Serie, x.Lote, x.Caducidad, costoUnitario = Abastecimiento.Exacta(x.CostoUnitario) }),
            total, pagina, tamano });
    }
}
