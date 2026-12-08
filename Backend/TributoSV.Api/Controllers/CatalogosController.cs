using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using TributoSV.Application.Catalogos;
using TributoSV.Application.Common.Interfaces;
using TributoSV.Infrastructure.Identity;

namespace TributoSV.Api.Controllers;

[ApiController]
[Route("api/catalogos")]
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
    [Authorize(Policy = RequisitoAccesoCuenta.Legado)]
    public async Task<ActionResult<IReadOnlyList<string>>> List(CancellationToken ct)
        => Ok(await _catalogoService.ListarNombresAsync(ct));

    [HttpGet("{nombre}")]
    [Authorize(Policy = RequisitoAccesoCuenta.Legado)]
    public async Task<ActionResult<IReadOnlyList<CatalogoItemDto>>> Get(string nombre, CancellationToken ct)
        => Ok(await _catalogoService.ListarAsync(nombre, ct));

    [HttpPost("importar")]
    [Authorize(Policy = RequisitoAccesoCuenta.Configuraciones)]
    public async Task<IActionResult> Importar([FromBody] ImportarCatalogoRequest request, CancellationToken ct)
    {
        var ejecutadoPor = _currentUser.UserId ?? "desconocido";
        await _catalogoService.ImportarAsync(request, ejecutadoPor, ct);
        return NoContent();
    }
}
