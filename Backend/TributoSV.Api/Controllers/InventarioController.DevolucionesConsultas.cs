using System.Data;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TributoSV.Domain.Entities;

namespace TributoSV.Api.Controllers;

public sealed partial class InventarioController
{
    private static (int Pagina, int Tamano) PaginaDevolucion(int pagina, int tamano, int total)
    {
        tamano = tamano is 10 or 20 or 50 ? tamano : 20;
        return (Math.Clamp(pagina, 1, total == 0 ? 1 : (total - 1) / tamano + 1), tamano);
    }

    [HttpGet("devoluciones/ventas")]
    public async Task<IActionResult> ListarVentasDevolucion(int pagina, int tamano, string? buscar, CancellationToken ct)
    {
        var empresa = await EmpresaAsync(ct);
        await using var tx = await db.IniciarTransaccionAsync(ct, IsolationLevel.RepeatableRead);
        var presupuestos = PresupuestosEmpresa(empresa);
        var devueltas = db.Set<LineaDevolucionCliente>().AsNoTracking().Where(x => x.EmpresaId == empresa);
        var entregas = db.Set<LineaDespachoVenta>().AsNoTracking().Where(x => x.EmpresaId == empresa);
        var consulta = VentasConEntrega(empresa).Where(v => entregas.Any(e => e.VentaId == v.Id &&
            e.Cantidad > devueltas.Where(d => d.DespachoId == e.DespachoId && d.DescargoId == e.DescargoId)
                .Sum(d => (decimal?)d.Cantidad).GetValueOrDefault()))
            .Select(x => new {
                ventaId = x.Id, x.DocumentoId, x.Documento.NumeroControl, FechaVenta = x.FechaDescargo,
                Cliente = presupuestos.Where(p => p.Id == x.PresupuestoId).Select(p => p.NombreClienteRevisado ?? p.Cliente.Nombre).First(),
                Referencia = presupuestos.Where(p => p.GrupoVersion == x.GrupoVersion && p.NumeroVersion == 1)
                    .Select(p => p.NumeroComercial ?? p.Id).First(),
            });
        if (buscar?.Trim().ToUpperInvariant() is { Length: > 0 } texto)
        {
            var numero = long.TryParse(texto.StartsWith("P-") ? texto[2..] : texto, out var n) ? n : (long?)null;
            consulta = consulta.Where(x => x.Referencia == numero || x.Cliente.ToUpper().Contains(texto) ||
                (x.NumeroControl != null && x.NumeroControl.ToUpper().Contains(texto)));
        }
        var total = await consulta.CountAsync(ct);
        (pagina, tamano) = PaginaDevolucion(pagina, tamano, total);
        var filas = await consulta.OrderByDescending(x => x.FechaVenta).ThenByDescending(x => x.ventaId)
            .Skip((pagina - 1) * tamano).Take(tamano).ToArrayAsync(ct);
        await tx.CommitAsync(ct);
        return Ok(new { items = filas.Select(x => new { x.ventaId, x.DocumentoId, referencia = $"P-{x.Referencia}",
            x.NumeroControl, x.Cliente, x.FechaVenta }), total, pagina, tamano });
    }

    [HttpGet("devoluciones")]
    public async Task<IActionResult> ListarDevoluciones(int pagina, int tamano, string? buscar, string? estado,
        DateOnly? fechaDesde, DateOnly? fechaHasta, CancellationToken ct)
    {
        var empresa = await EmpresaAsync(ct);
        if (fechaDesde > fechaHasta) throw Error("fechaDesde", "La fecha inicial debe ser anterior o igual a la final.");
        if (estado is not (null or "" or "apta" or "pendiente_disposicion" or "mixta"))
            throw Error("estado", "Selecciona un estado válido.");
        await using var tx = await db.IniciarTransaccionAsync(ct, IsolationLevel.RepeatableRead);
        var presupuestos = PresupuestosEmpresa(empresa);
        var consulta = db.Set<DevolucionCliente>().AsNoTracking().Where(x => x.EmpresaId == empresa)
            .Select(x => new {
                x.Id, x.VentaId, x.Fecha, x.ConfirmadoEnUtc, x.ConfirmadoPor, x.Venta.Documento.NumeroControl,
                Cliente = presupuestos.Where(p => p.Id == x.Venta.PresupuestoId).Select(p => p.NombreClienteRevisado ?? p.Cliente.Nombre).First(),
                Referencia = presupuestos.Where(p => p.GrupoVersion == x.Venta.GrupoVersion && p.NumeroVersion == 1)
                    .Select(p => p.NumeroComercial ?? p.Id).First(),
                Estado = x.Lineas.All(l => l.Condicion == "apta") ? "apta" :
                    x.Lineas.All(l => l.Condicion != "apta") ? "pendiente_disposicion" : "mixta",
                Lineas = x.Lineas.Count,
            });
        if (fechaDesde is { } desde) consulta = consulta.Where(x => x.Fecha >= desde);
        if (fechaHasta is { } hasta) consulta = consulta.Where(x => x.Fecha <= hasta);
        if (!string.IsNullOrEmpty(estado)) consulta = consulta.Where(x => x.Estado == estado);
        if (buscar?.Trim().ToUpperInvariant() is { Length: > 0 } texto)
        {
            var numero = long.TryParse(texto.StartsWith("P-") ? texto[2..] : texto, out var n) ? n : (long?)null;
            consulta = consulta.Where(x => x.Referencia == numero || x.Cliente.ToUpper().Contains(texto) ||
                (x.NumeroControl != null && x.NumeroControl.ToUpper().Contains(texto)));
        }
        var total = await consulta.CountAsync(ct);
        (pagina, tamano) = PaginaDevolucion(pagina, tamano, total);
        var filas = await consulta.OrderByDescending(x => x.Fecha).ThenByDescending(x => x.Id)
            .Skip((pagina - 1) * tamano).Take(tamano).ToArrayAsync(ct);
        var usuarios = filas.Select(x => x.ConfirmadoPor).Distinct().ToArray();
        var nombres = await db.Users.Where(x => usuarios.Contains(x.Id))
            .ToDictionaryAsync(x => x.Id, x => x.NombreCompleto ?? x.UserName ?? "Cuenta de empresa", ct);
        await tx.CommitAsync(ct);
        return Ok(new { items = filas.Select(x => new { x.Id, x.VentaId, referencia = $"P-{x.Referencia}",
            x.NumeroControl, x.Cliente, x.Fecha, confirmadoEn = x.ConfirmadoEnUtc,
            confirmadoPor = nombres.GetValueOrDefault(x.ConfirmadoPor, "Cuenta de empresa"), estado = x.Estado, x.Lineas }),
            total, pagina, tamano });
    }

    [HttpGet("devoluciones/{id:long}")]
    public async Task<IActionResult> DetalleDevolucion(long id, CancellationToken ct)
    {
        var empresa = await EmpresaAsync(ct);
        var p = PresupuestosEmpresa(empresa);
        var devolucion = await db.Set<DevolucionCliente>().AsNoTracking().Where(x => x.EmpresaId == empresa && x.Id == id)
            .Select(x => new {
                x.Id, x.VentaId, x.Fecha, x.ConfirmadoEnUtc, x.ConfirmadoPor, x.ReferenciaPropiedad, x.Venta.Documento.NumeroControl,
                Cliente = p.Where(a => a.Id == x.Venta.PresupuestoId).Select(a => a.NombreClienteRevisado ?? a.Cliente.Nombre).First(),
                Referencia = p.Where(a => a.GrupoVersion == x.Venta.GrupoVersion && a.NumeroVersion == 1).Select(a => a.NumeroComercial ?? a.Id).First(),
                Lineas = x.Lineas.OrderBy(l => l.Id).Select(l => new {
                    l.Id, l.DespachoId, l.DescargoId, l.IngresoLineaId, l.Cantidad, l.Condicion, l.Motivo,
                    l.IngresoLinea.Producto.Codigo, l.IngresoLinea.Producto.Nombre, l.IngresoLinea.Unidad,
                    Estante = l.IngresoLinea.Estante.Codigo, Bodega = l.IngresoLinea.Estante.Bodega.Nombre,
                    l.IngresoLinea.Serie, l.IngresoLinea.Lote, l.IngresoLinea.Caducidad, l.IngresoLinea.PaisCodigo,
                    l.IngresoLinea.CostoUnitario,
                    FechaIngresoOriginal = l.IngresoLinea.FechaIngresoOriginal,
                }).ToArray(),
            }).SingleOrDefaultAsync(ct);
        if (devolucion is null) return NotFound();
        var cuenta = await acceso.ConsultarAsync(ct);
        var puedeVincularRespaldo = cuenta?.Empresa?.Id == empresa && cuenta.CarteraEmpresa;
        var respaldos = await db.Set<RespaldoFiscalDevolucion>().AsNoTracking()
            .Where(x => x.EmpresaId == empresa && x.Coberturas.Any(c => c.Activa && c.DevolucionId == id))
            .OrderByDescending(x => x.Fecha).ThenByDescending(x => x.Id)
            .Select(x => new
            {
                x.Id, x.Tipo, x.CodigoGeneracion, x.NumeroControl, x.Fecha,
                coberturas = x.Coberturas.Where(c => c.Activa && c.DevolucionId == id)
                    .OrderBy(c => c.Id).Select(c => new
                    {
                        c.DevolucionId, c.LineaDevolucionId, c.NumeroItemFiscal, c.Cantidad,
                    }).ToArray(),
            }).ToArrayAsync(ct);
        var nombre = await db.Users.Where(x => x.Id == devolucion.ConfirmadoPor).Select(x => x.NombreCompleto ?? x.UserName).SingleAsync(ct);
        var estado = devolucion.Lineas.All(x => x.Condicion == "apta") ? "apta" :
            devolucion.Lineas.All(x => x.Condicion != "apta") ? "pendiente_disposicion" : "mixta";
        return Ok(new { devolucion.Id, devolucion.VentaId, referencia = $"P-{devolucion.Referencia}", devolucion.NumeroControl,
            devolucion.Cliente, devolucion.Fecha, confirmadoEn = devolucion.ConfirmadoEnUtc, confirmadoPor = nombre ?? "Cuenta de empresa",
            devolucion.ReferenciaPropiedad, estado, puedeVincularRespaldo,
            respaldos = respaldos.Select(r => new
            {
                r.Id, r.Tipo, r.CodigoGeneracion, r.NumeroControl, r.Fecha, estado = "vinculado",
                coberturas = r.coberturas.Select(c => new { c.DevolucionId, c.LineaDevolucionId,
                    c.NumeroItemFiscal, cantidad = c.Cantidad is { } cantidad ? Abastecimiento.Exacta(cantidad) : null }),
            }), lineas = devolucion.Lineas.Select(x => new {
                x.Id, x.DespachoId, x.DescargoId, x.IngresoLineaId, x.Codigo, x.Nombre, x.Unidad,
                cantidad = Abastecimiento.Exacta(x.Cantidad), x.Condicion, estado = x.Condicion == "apta" ? "apta" : "pendiente_disposicion",
                x.Estante, x.Bodega, x.Serie, x.Lote, x.Caducidad, x.PaisCodigo,
                costoUnitario = Abastecimiento.Exacta(x.CostoUnitario), x.FechaIngresoOriginal,
                fechaDisponible = x.Condicion == "apta" ? devolucion.Fecha : (DateOnly?)null, x.Motivo,
            }) });
    }
}
