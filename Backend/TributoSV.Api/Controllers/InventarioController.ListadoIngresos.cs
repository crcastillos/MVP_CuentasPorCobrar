using System.Data;
using System.Globalization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TributoSV.Domain.Entities;

namespace TributoSV.Api.Controllers;

public sealed partial class InventarioController
{
    [HttpGet("ingresos")]
    public async Task<IActionResult> ListarIngresos(string? fechaDesde, string? fechaHasta, string? buscar,
        CancellationToken ct, int pagina = 1, int tamano = 20)
    {
        var empresa = await EmpresaAsync(ct);
        var desde = FechaFiltroIngreso(fechaDesde, nameof(fechaDesde));
        var hasta = FechaFiltroIngreso(fechaHasta, nameof(fechaHasta));
        if (desde is null && hasta is null)
        {
            var hoy = TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, ZonaSalidaInterna);
            desde = new DateOnly(hoy.Year, hoy.Month, 1);
            hasta = new DateOnly(hoy.Year, hoy.Month, DateTime.DaysInMonth(hoy.Year, hoy.Month));
        }
        if (desde > hasta)
            throw Error(nameof(fechaDesde), "La fecha inicial debe ser anterior o igual a la fecha final.");

        var consulta = db.IngresosInventario.AsNoTracking().Where(x => x.EmpresaId == empresa &&
            x.Lineas.Any(l => !l.EsDevolucionCliente && !l.EsReintegroInvalidacion));
        if (desde is { } inicio) consulta = consulta.Where(x => x.FechaRecepcion >= inicio);
        if (hasta is { } fin) consulta = consulta.Where(x => x.FechaRecepcion <= fin);
        var ingresos = consulta.Select(x => new
        {
            x.Id, x.FechaRecepcion, x.CompraId,
            proveedorNombre = x.Compra != null ? x.Compra.Proveedor.Nombre : x.Proveedor == null ? null : x.Proveedor.Nombre,
            numeroDocumento = x.Compra != null ? x.Compra.NumeroControl : x.NumeroDocumentoRespaldo,
            tipoDocumento = x.Compra == null ? x.TipoDocumentoRespaldo
                : x.Compra.Origen == Compra.Json ? "DTE-" + x.Compra.Tipo
                : x.Compra.Tipo == "01" ? "Factura" : x.Compra.Tipo == "03" ? "Comprobante de crédito fiscal" : x.Compra.Tipo,
            cantidadLineas = x.Lineas.Count,
        });
        if (!string.IsNullOrWhiteSpace(buscar))
        {
            var texto = buscar.Trim().ToUpperInvariant();
            ingresos = ingresos.Where(x => (x.numeroDocumento != null && x.numeroDocumento.ToUpper().Contains(texto)) ||
                (x.proveedorNombre != null && x.proveedorNombre.ToUpper().Contains(texto)));
        }

        await using var tx = await db.IniciarTransaccionAsync(ct, IsolationLevel.RepeatableRead);
        tamano = tamano is 10 or 20 or 50 ? tamano : 20;
        var total = await ingresos.CountAsync(ct);
        pagina = Math.Clamp(pagina, 1, Math.Max(1, (int)Math.Ceiling(total / (double)tamano)));
        var items = await ingresos.OrderByDescending(x => x.FechaRecepcion).ThenByDescending(x => x.Id)
            .Skip((pagina - 1) * tamano).Take(tamano).ToArrayAsync(ct);
        return Ok(new { items, total, pagina, tamano });
    }

    private static DateOnly? FechaFiltroIngreso(string? valor, string campo)
    {
        if (string.IsNullOrEmpty(valor)) return null;
        if (DateOnly.TryParseExact(valor, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var fecha))
            return fecha;
        throw Error(campo, "Ingresa una fecha válida en formato AAAA-MM-DD.");
    }
}
