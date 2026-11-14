using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using TributoSV.Application.Catalogos;
using TributoSV.Application.Common.Interfaces;

namespace TributoSV.Api.Controllers;

[ApiController]
[Route("api/catalogos")]
[Authorize]
public class CatalogosController : ControllerBase
{
    private readonly ICatalogoService _catalogoService;
    private readonly ICurrentUserService _currentUser;

    public CatalogosController(ICatalogoService catalogoService, ICurrentUserService currentUser)
    {
        _catalogoService = catalogoService;
        _currentUser = currentUser;
    }

    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<string>>> List(CancellationToken ct)
        => Ok(await _catalogoService.ListarNombresAsync(ct));

    [HttpGet("{nombre}")]
    public async Task<ActionResult<IReadOnlyList<CatalogoItemDto>>> Get(string nombre, CancellationToken ct)
        => Ok(await _catalogoService.ListarAsync(nombre, ct));

    [HttpPost("importar")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> Importar([FromBody] ImportarCatalogoRequest request, CancellationToken ct)
    {
        var ejecutadoPor = _currentUser.UserId ?? "desconocido";
        await _catalogoService.ImportarAsync(request, ejecutadoPor, ct);
        return NoContent();
    }
}
