using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using TributoSV.Api.Proveedores;
using TributoSV.Application.Catalogos;
using TributoSV.Application.Common.Interfaces;
using TributoSV.Infrastructure.Identity;
using TributoSV.Infrastructure.Proveedores;

namespace TributoSV.Api.Controllers;

[ApiController]
[Route("api/proveedores")]
[Authorize(Policy = RequisitoAccesoCuenta.Proveedores)]
public sealed class ProveedoresController(ProveedoresService servicio, AccesoCuenta acceso, ICurrentUserService usuario) : ControllerBase
{
    [HttpGet]
    public async Task<PaginaProveedores> Listar(string? buscar, CancellationToken ct, int page = 1)
        => await servicio.ListarAsync(await EmpresaAsync(ct), buscar, page, ct);

    [HttpGet("catalogos")]
    public Task<CatalogosFichaFiscal> Catalogos([FromServices] CatalogosMaestrosService catalogos, CancellationToken ct)
        => catalogos.FichaFiscalAsync(ct);

    [HttpPost]
    public async Task<ActionResult<ProveedorDto>> Crear(AltaProveedorRequest request, CancellationToken ct)
    {
        var proveedor = await servicio.CrearAsync(await EmpresaAsync(ct), usuario.UserId!, request, ct);
        return StatusCode(StatusCodes.Status201Created, proveedor);
    }

    [HttpPost("json/previsualizar")]
    [Consumes("application/json")]
    [RequestSizeLimit(LectorCompraJson.MaxBytes)]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public async Task<PrevisualizacionProveedorJson> Previsualizar([FromServices] AltaProveedorDesdeJson alta, CancellationToken ct)
        => await alta.PrevisualizarAsync(await EmpresaAsync(ct), usuario.UserId!, Request.Body, ct);

    [HttpPost("json/confirmar")]
    [RequestSizeLimit(32 * 1024)]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public async Task<ActionResult<ResultadoProveedorJson>> Confirmar(
        ConfirmarProveedorJson request, [FromServices] AltaProveedorDesdeJson alta, CancellationToken ct)
    {
        var resultado = await alta.ConfirmarAsync(await EmpresaAsync(ct), usuario.UserId!, request, ct);
        return StatusCode(resultado.Creado ? StatusCodes.Status201Created : StatusCodes.Status200OK, resultado);
    }

    private async Task<long> EmpresaAsync(CancellationToken ct)
        => (await acceso.ConsultarAsync(ct))?.Empresa?.Id ?? throw new UnauthorizedAccessException();
}
