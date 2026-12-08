using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using TributoSV.Infrastructure.Identity;

namespace TributoSV.Api.Controllers;

[ApiController]
[AllowAnonymous]
[EnableRateLimiting("invitaciones")]
[RequestSizeLimit(2048)]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
[Route("api/invitaciones-administrador")]
public sealed class InvitacionesAdministradorController(InvitacionesAdministradorService invitaciones) : ControllerBase
{
    public sealed record TokenRequest(string? Token);

    [HttpPost("consultar")]
    public Task<DetalleInvitacion> Consultar(TokenRequest request, CancellationToken ct)
        => invitaciones.ConsultarAsync(request.Token, ct);

    [HttpPost("aceptar")]
    public Task<DetalleInvitacion> Aceptar(TokenRequest request, CancellationToken ct)
        => invitaciones.AceptarAsync(request.Token, ct);
}
