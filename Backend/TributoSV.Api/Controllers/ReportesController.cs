using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using TributoSV.Application.Common.Interfaces;
using TributoSV.Infrastructure.Identity;
using TributoSV.Application.Documents;
using TributoSV.Domain.Exceptions;
using TributoSV.Infrastructure.Reports;

namespace TributoSV.Api.Controllers;

[ApiController]
[Authorize(Policy = RequisitoAccesoCuenta.Cartera)]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
[Route("api/reportes")]
public sealed class ReportesController(CuentasPorCobrarService cuentas, ICurrentUserService usuario) : ControllerBase
{
    private string UsuarioId => usuario.UserId ?? throw new UnauthorizedAccessException("No autenticado.");

    [HttpGet("ventas/{id:long}")]
    public Task<ReporteVentaDto> Resumen(long id, CancellationToken ct) => cuentas.ReporteVentaAsync(id, UsuarioId, ct);

    [HttpGet("ventas/{id:long}/excel")]
    public async Task<IActionResult> Excel(long id, [FromQuery] string version, CancellationToken ct)
    {
        var reporte = await cuentas.ReporteVentaAsync(id, UsuarioId, ct);
        ValidarVersion(version, reporte.Version);
        return File(ReporteVentaExcel.Generar(reporte),
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", $"Resumen-venta-{id}.xlsx");
    }

    [HttpGet("ventas/general")]
    public Task<ReporteGeneralVentasDto> General([FromQuery] FiltrosResumenVentas filtros, CancellationToken ct)
        => cuentas.ReporteGeneralAsync(filtros, UsuarioId, ct);

    [HttpGet("ventas/libro-contribuyentes")]
    public async Task<ActionResult<LibroVentasDto>> LibroVentas([FromServices] AccesoCuenta acceso, int mes, int anio,
        CancellationToken ct, string ambiente = "01")
    {
        if ((await acceso.ConsultarAsync(ct))?.CarteraEmpresa != true) return Forbid();
        return await cuentas.LibroVentasAsync(mes, anio, ambiente, UsuarioId, ct);
    }

    [HttpGet("ventas/libro-contribuyentes/excel")]
    public async Task<IActionResult> ExcelLibroVentas([FromServices] AccesoCuenta acceso, int mes, int anio,
        [FromQuery] string version, CancellationToken ct, string ambiente = "01")
    {
        if ((await acceso.ConsultarAsync(ct))?.CarteraEmpresa != true) return Forbid();
        var libro = await cuentas.LibroVentasAsync(mes, anio, ambiente, UsuarioId, ct);
        ValidarVersion(version, libro.Version);
        return File(LibroVentasExcel.Generar(libro), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            $"Libro-ventas-contribuyentes-{anio:D4}-{mes:D2}.xlsx");
    }

    [HttpGet("ventas/general/clientes")]
    public Task<ClientesResumenVentasDto> ClientesGeneral(CancellationToken ct, [FromQuery] string? nombre = null,
        [FromQuery] string ambiente = "01", [FromQuery] int pagina = 1)
        => cuentas.BuscarClientesResumenAsync(nombre, ambiente, pagina, UsuarioId, ct);

    [HttpGet("ventas/general/excel")]
    public async Task<IActionResult> ExcelGeneral([FromQuery] FiltrosResumenVentas filtros, [FromQuery] string version, CancellationToken ct)
    {
        var reporte = await cuentas.ReporteGeneralAsync(filtros, UsuarioId, ct);
        ValidarVersion(version, reporte.Version);
        return File(ReporteGeneralVentasExcel.Generar(reporte),
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            $"Resumen-general-{filtros.Desde:yyyy-MM-dd}_{filtros.Hasta:yyyy-MM-dd}.xlsx");
    }

    [HttpGet("retenciones")]
    public Task<ReporteRetencionesDto> Retenciones([FromQuery] FiltrosReporteGeneral filtros, CancellationToken ct)
        => cuentas.ReporteRetencionesAsync(filtros, UsuarioId, ct);

    [HttpGet("retenciones/excel")]
    public async Task<IActionResult> ExcelRetenciones([FromQuery] FiltrosReporteGeneral filtros, [FromQuery] string version, CancellationToken ct)
    {
        var reporte = await cuentas.ReporteRetencionesAsync(filtros, UsuarioId, ct);
        ValidarVersion(version, reporte.Version);
        return File(ReporteRetencionesExcel.Generar(reporte),
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            $"Retenciones-renta-{filtros.Desde:yyyy-MM-dd}_{filtros.Hasta:yyyy-MM-dd}.xlsx");
    }

    [HttpGet("cuentas-por-cobrar")]
    public Task<ReporteCarteraDto> Cartera([FromQuery] FiltrosReporteCartera filtros, CancellationToken ct)
        => cuentas.ReporteCarteraAsync(filtros, UsuarioId, ct);

    [HttpGet("cuentas-por-cobrar/excel")]
    public async Task<IActionResult> ExcelCartera([FromQuery] FiltrosReporteCartera filtros, [FromQuery] string version, CancellationToken ct)
    {
        var reporte = await cuentas.ReporteCarteraAsync(filtros, UsuarioId, ct);
        ValidarVersion(version, reporte.Version);
        return File(ReporteCarteraExcel.Generar(reporte),
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            $"Cuentas-por-cobrar-{filtros.Desde:yyyy-MM-dd}_{filtros.Hasta:yyyy-MM-dd}.xlsx");
    }

    private static void ValidarVersion(string recibida, string actual)
    {
        if (!string.Equals(recibida, actual, StringComparison.Ordinal))
            throw new ConflictException("El reporte cambió. Actualiza la consulta antes de descargarlo.", "REPORTE_ACTUALIZADO");
    }
}
