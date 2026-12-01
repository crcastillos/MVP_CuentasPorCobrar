using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using TributoSV.Application.Catalogos;
using TributoSV.Application.Common.Interfaces;

namespace TributoSV.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/catalogos/cobros")]
public sealed class CatalogosCobrosController(CatalogosCobrosService service, ICurrentUserService usuario) : ControllerBase
{
    private string UsuarioId => usuario.UserId ?? throw new UnauthorizedAccessException("No autenticado.");

    [HttpGet]
    public Task<CatalogosCobrosDto> Listar(CancellationToken ct) => service.ListarAsync(false, ct);

    [HttpGet("administracion")]
    [Authorize(Roles = "Admin")]
    public Task<CatalogosCobrosDto> Administrar(CancellationToken ct) => service.ListarAsync(true, ct);

    [HttpPut("formas/{id:long}/disponibilidad")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> Disponibilidad(long id, DisponibilidadFormaRequest request, CancellationToken ct)
    {
        await service.CambiarDisponibilidadAsync(id, request.Activo, UsuarioId, ct);
        return NoContent();
    }

    [HttpPost("bancos")]
    [Authorize(Roles = "Admin")]
    public Task<BancoCobroDto> CrearBanco(GuardarBancoRequest request, CancellationToken ct)
        => service.GuardarBancoAsync(null, request, UsuarioId, ct);

    [HttpPut("bancos/{id:long}")]
    [Authorize(Roles = "Admin")]
    public Task<BancoCobroDto> EditarBanco(long id, GuardarBancoRequest request, CancellationToken ct)
        => service.GuardarBancoAsync(id, request, UsuarioId, ct);

    [HttpDelete("bancos/{id:long}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> EliminarBanco(long id, CancellationToken ct)
    {
        await service.EliminarBancoAsync(id, ct);
        return NoContent();
    }
}
