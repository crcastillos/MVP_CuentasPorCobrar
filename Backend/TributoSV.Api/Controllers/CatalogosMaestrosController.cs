using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using TributoSV.Application.Catalogos;
using TributoSV.Application.Common.Interfaces;
using TributoSV.Infrastructure.Identity;

namespace TributoSV.Api.Controllers;

[ApiController]
[Route("api/catalogos/maestros")]
public sealed class CatalogosMaestrosController(CatalogosMaestrosService service, ICurrentUserService usuario) : ControllerBase
{
    [HttpGet]
    [Authorize(Policy = RequisitoAccesoCuenta.ConsultarCatalogosMaestros)]
    public Task<IReadOnlyList<CatalogoMaestroDto>> Listar(CancellationToken ct)
        => service.ListarAsync(ct);

    [HttpGet("{codigo}")]
    [Authorize(Policy = RequisitoAccesoCuenta.ConsultarCatalogosMaestros)]
    public Task<DetalleCatalogoMaestro> Detalle(string codigo, CancellationToken ct)
        => service.DetalleAsync(codigo, ct);

    [HttpGet("{codigo}/gestion")]
    [Authorize(Policy = RequisitoAccesoCuenta.Configuraciones)]
    public Task<DetalleCatalogoGestion> Gestion(string codigo, CancellationToken ct)
        => service.GestionAsync(codigo, ct);

    [HttpPut("{codigo}/encabezado")]
    [Authorize(Policy = RequisitoAccesoCuenta.Configuraciones)]
    public Task<CatalogoMaestroDto> Editar(string codigo, EncabezadoCatalogoRequest request, CancellationToken ct)
        => service.EditarAsync(codigo, request, ct);

    [HttpPost("{codigo}/registros")]
    [Authorize(Policy = RequisitoAccesoCuenta.Configuraciones)]
    public Task<CatalogoItemDto> Crear(string codigo, AltaCatalogoRequest request, CancellationToken ct)
        => service.CrearAsync(codigo, request, ct);

    [HttpPut("{codigo}/registros/{codigoRegistro}")]
    [Authorize(Policy = RequisitoAccesoCuenta.Configuraciones)]
    public Task<CatalogoItemDto> EditarRegistro(string codigo, string codigoRegistro, [FromQuery] string? departamento,
        EditarRegistroCatalogoRequest request, CancellationToken ct)
        => service.EditarRegistroAsync(codigo, codigoRegistro, departamento, request, ct);

    [HttpDelete("{codigo}/registros/{codigoRegistro}")]
    [Authorize(Policy = RequisitoAccesoCuenta.Configuraciones)]
    public async Task<IActionResult> EliminarRegistro(string codigo, string codigoRegistro, [FromQuery] string? departamento,
        CancellationToken ct)
    {
        await service.EliminarRegistroAsync(codigo, codigoRegistro, departamento, ct);
        return NoContent();
    }

    [HttpPost("{codigo}/importacion/previsualizacion")]
    [Authorize(Policy = RequisitoAccesoCuenta.Configuraciones)]
    [RequestSizeLimit(4 * 1024 * 1024)]
    public Task<ImportacionCatalogoPreview> Previsualizar(string codigo, MarkdownCatalogoRequest request, CancellationToken ct)
        => service.PrevisualizarAsync(codigo, request, ct);

    [HttpPost("{codigo}/importacion")]
    [Authorize(Policy = RequisitoAccesoCuenta.Configuraciones)]
    [RequestSizeLimit(4 * 1024 * 1024)]
    public Task<ImportacionCatalogoResultado> Importar(string codigo, MarkdownCatalogoRequest request, CancellationToken ct)
        => service.ImportarAsync(codigo, request,
            usuario.UserId ?? throw new UnauthorizedAccessException("No autenticado."), ct);
}
