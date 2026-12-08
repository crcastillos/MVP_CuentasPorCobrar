using System.Security.Claims;
using FluentValidation;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using TributoSV.Api.Extensions;
using TributoSV.Application.Auth;
using TributoSV.Application.Common.Interfaces;
using TributoSV.Application.Users;
using TributoSV.Infrastructure.Identity;

namespace TributoSV.Api.Controllers;

[ApiController]
[Route("api/users")]
public class UsersController : ControllerBase
{
    private readonly IIdentityService _identity;
    private readonly IValidator<CreateUserRequest> _createValidator;

    public UsersController(IIdentityService identity, IValidator<CreateUserRequest> createValidator)
    {
        _identity = identity;
        _createValidator = createValidator;
    }

    [HttpGet("me")]
    [Authorize(Policy = RequisitoAccesoCuenta.Personal)]
    public async Task<ActionResult<UserDto>> Me(CancellationToken ct)
    {
        var userId = User.FindFirst(ClaimTypes.NameIdentifier)?.Value
            ?? throw new UnauthorizedAccessException("No autenticado.");

        var user = await _identity.GetByIdAsync(userId, ct);
        return user is null ? NotFound() : Ok(user);
    }

    [HttpGet("me/acceso")]
    [Authorize(Policy = RequisitoAccesoCuenta.Personal)]
    public async Task<ActionResult<AccesoCuentaDto>> Acceso([FromServices] AccesoCuenta cuenta, CancellationToken ct)
    {
        var acceso = await cuenta.ConsultarAsync(ct);
        return acceso is null ? Forbid() : Ok(acceso);
    }

    [HttpPut("me")]
    [Authorize(Policy = RequisitoAccesoCuenta.Personal)]
    public async Task<ActionResult<UserDto>> UpdateMe([FromBody] UpdateProfileRequest request, CancellationToken ct)
    {
        var userId = User.FindFirst(ClaimTypes.NameIdentifier)?.Value
            ?? throw new UnauthorizedAccessException("No autenticado.");

        var user = await _identity.UpdateProfileAsync(userId, request, ct);
        return user is null ? NotFound() : Ok(user);
    }

    [HttpPost("me/change-password/request")]
    [Authorize(Policy = RequisitoAccesoCuenta.Personal)]
    public async Task<IActionResult> RequestChangePassword(CancellationToken ct)
    {
        var userId = User.FindFirst(ClaimTypes.NameIdentifier)?.Value
            ?? throw new UnauthorizedAccessException("No autenticado.");

        try
        {
            await _identity.RequestChangePasswordAsync(userId, ct);
        }
        catch (Exception ex) when (ex.IsSmtpError())
        {
            throw new ValidationException(new[] { new FluentValidation.Results.ValidationFailure("Smtp", ex.Message) });
        }

        return Ok(new { message = "Te enviamos un código a tu correo." });
    }

    [HttpPost("me/change-password")]
    [Authorize(Policy = RequisitoAccesoCuenta.Personal)]
    public async Task<IActionResult> ChangePassword([FromBody] ChangePasswordRequest request, CancellationToken ct)
    {
        var userId = User.FindFirst(ClaimTypes.NameIdentifier)?.Value
            ?? throw new UnauthorizedAccessException("No autenticado.");

        await _identity.ChangePasswordAsync(userId, request, ct);
        return NoContent();
    }

    [HttpGet]
    [Authorize(Roles = "Admin", Policy = RequisitoAccesoCuenta.Legado)]
    public async Task<ActionResult<IReadOnlyList<UserDto>>> List(CancellationToken ct)
        => Ok(await _identity.ListUsersAsync(ct));

    [HttpPost]
    [Authorize(Roles = "Admin", Policy = RequisitoAccesoCuenta.Legado)]
    public async Task<ActionResult<UserDto>> Create([FromBody] CreateUserRequest request, CancellationToken ct)
    {
        await _createValidator.ValidateOrThrowAsync(request);
        var user = await _identity.CreateUserAsync(request, ct);
        return Created($"/api/users/{user.Id}", user);
    }

    [HttpPatch("{id}/role")]
    [Authorize(Roles = "Admin", Policy = RequisitoAccesoCuenta.Legado)]
    public async Task<ActionResult<UserDto>> UpdateRole(string id, [FromBody] UpdateRoleRequest request, CancellationToken ct)
    {
        if (request.Role is not ("Admin" or "Usuario"))
        {
            return BadRequest(new { title = "Rol inválido" });
        }

        return Ok(await _identity.UpdateRoleAsync(id, request.Role, ct));
    }
}
