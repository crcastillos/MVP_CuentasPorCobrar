using System.Data;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TributoSV.Infrastructure.Persistence;

namespace TributoSV.Api.Controllers;

public sealed partial class InventarioController
{
    [HttpGet("conteos-ajustes/pendientes")]
    public async Task<IActionResult> PendientesConteos(int pagina, int tamano, long? estanteId, long? productoId,
        string? condicion, string? origen, string? buscar, DateOnly? fechaDesde, DateOnly? fechaHasta, CancellationToken ct)
    {
        var empresa = await EmpresaAsync(ct);
        if (condicion is not (null or "" or "danada" or "vencida"))
            throw Error("condicion", "Selecciona una condición válida.");
        if (origen is not (null or "" or "devolucion" or "reintegro")) throw Error("origen", "Selecciona un origen válido.");
        if (fechaDesde > fechaHasta) throw Error("fechaDesde", "La fecha inicial debe ser anterior o igual a la final.");
        await using var tx = await db.IniciarTransaccionAsync(ct, IsolationLevel.RepeatableRead);
        var consulta = db.LineasIngresoInventario.AsNoTracking().Where(x => x.EmpresaId == empresa && x.PendienteDisposicion &&
            (x.DevolucionCliente != null || x.ReintegroInvalidacion != null));
        if (estanteId is { } estante) consulta = consulta.Where(x => x.EstanteId == estante);
        if (productoId is { } producto) consulta = consulta.Where(x => x.ProductoId == producto);
        if (fechaDesde is { } desde) consulta = consulta.Where(x => x.Ingreso.FechaRecepcion >= desde);
        if (fechaHasta is { } hasta) consulta = consulta.Where(x => x.Ingreso.FechaRecepcion <= hasta);
        if (origen == "devolucion") consulta = consulta.Where(x => x.DevolucionCliente != null);
        if (origen == "reintegro") consulta = consulta.Where(x => x.ReintegroInvalidacion != null);
        if (buscar?.Trim().ToUpperInvariant() is { Length: > 0 } texto)
            consulta = consulta.Where(x => x.Producto.Codigo.ToUpper().Contains(texto) || x.Producto.Nombre.ToUpper().Contains(texto) ||
                x.Estante.Codigo.ToUpper().Contains(texto) || (x.Lote != null && x.Lote.ToUpper().Contains(texto)) ||
                (x.Serie != null && x.Serie.ToUpper().Contains(texto)));
        if (condicion is { Length: > 0 }) consulta = consulta.Where(x =>
            x.DevolucionCliente != null ? x.DevolucionCliente.Condicion == condicion : x.ReintegroInvalidacion!.Condicion == condicion);
        var pendientes = consulta.ConSaldoCalculado().Where(x => x.Fisico > 0m);
        var total = await pendientes.CountAsync(ct);
        (pagina, tamano) = PaginaDevolucion(pagina, tamano, total);
        var filas = await pendientes.OrderByDescending(x => x.Linea.Ingreso.ConfirmadoEnUtc).ThenByDescending(x => x.Linea.Id)
            .Skip((pagina - 1) * tamano).Take(tamano).Select(s => new {
                ingresoLineaId = s.Linea.Id, origen = s.Linea.DevolucionCliente != null ? "devolucion" : "reintegro",
                origenId = s.Linea.DevolucionCliente != null ? s.Linea.DevolucionCliente.DevolucionId : s.Linea.ReintegroInvalidacion!.ReintegroId,
                s.Linea.ProductoId, s.Linea.EstanteId, s.Linea.Unidad, s.Linea.Lote, s.Linea.Serie, s.Linea.Caducidad, s.Linea.CostoUnitario,
                condicion = s.Linea.DevolucionCliente != null ? s.Linea.DevolucionCliente.Condicion : s.Linea.ReintegroInvalidacion!.Condicion,
                pendiente = s.Fisico
            }).ToArrayAsync(ct);
        await tx.CommitAsync(ct);
        return Ok(new { items = filas.Select(x => new { x.ingresoLineaId, x.origen, x.origenId, x.ProductoId,
            x.EstanteId, x.Unidad, x.Lote, x.Serie, x.Caducidad, x.condicion,
            pendiente = Abastecimiento.Exacta(x.pendiente), costoUnitario = Abastecimiento.Exacta(x.CostoUnitario) }), total, pagina, tamano });
    }
}
