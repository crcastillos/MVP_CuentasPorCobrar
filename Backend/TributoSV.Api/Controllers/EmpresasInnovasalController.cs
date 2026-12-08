using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using TributoSV.Application.Catalogos;
using TributoSV.Application.Common.Interfaces;
using TributoSV.Domain.Entities;
using TributoSV.Infrastructure.Identity;

namespace TributoSV.Api.Controllers;

[ApiController]
[Route("api/administracion-innovasal/empresas")]
[Authorize(Policy = RequisitoAccesoCuenta.AdministracionInnovasal)]
public sealed class EmpresasInnovasalController(EmpresasService empresas, InvitacionesAdministradorService invitaciones,
    ICurrentUserService usuario) : ControllerBase
{
    [HttpGet]
    public Task<List<EmpresaDto>> Listar(CancellationToken ct) => empresas.ListarAsync(ct);

    [HttpGet("catalogos-fiscales")]
    public Task<CatalogosFichaFiscal> CatalogosFiscales([FromServices] CatalogosMaestrosService catalogos, CancellationToken ct)
        => catalogos.FichaFiscalAsync(ct);

    [HttpPost("administrador-elegible")]
    public Task<AdministradorElegible> BuscarAdministrador(BuscarAdministradorRequest request, CancellationToken ct)
        => empresas.BuscarAdministradorAsync(request.Email, ct);

    [HttpPost("previsualizar")]
    public Task<DestinoAdministrador> Previsualizar(CrearEmpresaRequest request, CancellationToken ct)
        => empresas.PrevisualizarAsync(request, UsuarioId, ct);

    [HttpPost("{id:long}/invitacion/reenviar")]
    public Task<EstadoInvitacion> Reenviar(long id, CancellationToken ct)
        => invitaciones.ReenviarAsync(id, UsuarioId, ct);

    [HttpPost]
    public async Task<ActionResult<EmpresaDto>> Crear(CrearEmpresaRequest request, CancellationToken ct)
    {
        return StatusCode(StatusCodes.Status201Created, await empresas.CrearAsync(request, UsuarioId, ct));
    }

    private string UsuarioId => usuario.UserId ?? throw new UnauthorizedAccessException("No autenticado.");
}
