using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using TributoSV.Application.Catalogos;
using TributoSV.Application.Common.Interfaces;

namespace TributoSV.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/catalogos/maestros")]
public sealed class CatalogosMaestrosController(CatalogosMaestrosService service, ICurrentUserService usuario) : ControllerBase
{
    [HttpGet]
    public Task<IReadOnlyList<CatalogoMaestroDto>> Listar(CancellationToken ct)
        => service.ListarAsync(ct);

    [HttpGet("{codigo}")]
    public Task<DetalleCatalogoMaestro> Detalle(string codigo, CancellationToken ct)
        => service.DetalleAsync(codigo, ct);

    [HttpPut("{codigo}/encabezado")]
    [Authorize(Roles = "Admin")]
    public Task<CatalogoMaestroDto> Editar(string codigo, EncabezadoCatalogoRequest request, CancellationToken ct)
        => service.EditarAsync(codigo, request, ct);

    [HttpPost("{codigo}/registros")]
    [Authorize(Roles = "Admin")]
    public Task<CatalogoItemDto> Crear(string codigo, AltaCatalogoRequest request, CancellationToken ct)
        => service.CrearAsync(codigo, request, ct);

    [HttpPost("{codigo}/importacion/previsualizacion")]
    [Authorize(Roles = "Admin")]
    [RequestSizeLimit(4 * 1024 * 1024)]
    public Task<ImportacionCatalogoPreview> Previsualizar(string codigo, MarkdownCatalogoRequest request, CancellationToken ct)
        => service.PrevisualizarAsync(codigo, request, ct);

    [HttpPost("{codigo}/importacion")]
    [Authorize(Roles = "Admin")]
    [RequestSizeLimit(4 * 1024 * 1024)]
    public Task<ImportacionCatalogoResultado> Importar(string codigo, MarkdownCatalogoRequest request, CancellationToken ct)
        => service.ImportarAsync(codigo, request,
            usuario.UserId ?? throw new UnauthorizedAccessException("No autenticado."), ct);
}
