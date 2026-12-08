using System.Security.Claims;
using FluentValidation;
using FluentValidation.Results;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using TributoSV.Api.Extensions;
using TributoSV.Application.Admin;
using TributoSV.Application.Common.Interfaces;
using TributoSV.Infrastructure.Identity;

namespace TributoSV.Api.Controllers;

[ApiController]
[Route("api/admin/smtp")]
[Authorize(Roles = "Admin", Policy = RequisitoAccesoCuenta.Legado)]
public class SmtpController : ControllerBase
{
    private readonly ISmtpSettingsService _smtp;
    private readonly IEmailSender _email;

    public SmtpController(ISmtpSettingsService smtp, IEmailSender email)
    {
        _smtp = smtp;
        _email = email;
    }

    [HttpGet]
    public async Task<ActionResult<SmtpSettingsDto>> Get(CancellationToken ct)
    {
        var settings = await _smtp.GetAsync(ct);
        return Ok(settings ?? new SmtpSettingsDto(string.Empty, 587, true, string.Empty, null, "Tributo SV", string.Empty));
    }

    [HttpPut]
    public async Task<IActionResult> Save([FromBody] SmtpSettingsDto settings, CancellationToken ct)
    {
        await _smtp.SaveAsync(settings, ct);
        return NoContent();
    }

    [HttpPost("test")]
    public async Task<IActionResult> Test([FromBody] SmtpSettingsDto? settings, CancellationToken ct)
    {
        var email = User.FindFirst(ClaimTypes.Email)?.Value
            ?? throw new UnauthorizedAccessException("No se pudo determinar el correo del administrador.");

        var effective = settings ?? await _smtp.GetAsync(ct);
        if (effective is null)
        {
            throw new ValidationException(new[] { new ValidationFailure("Smtp", "No hay configuración SMTP para probar.") });
        }

        try
        {
            await _email.TestAsync(effective, email, ct);
        }
        catch (Exception ex) when (ex.IsSmtpError())
        {
            // Devuelve el error real del servidor SMTP (p. ej. "authentication required").
            throw new ValidationException(new[] { new ValidationFailure("Smtp", ex.Message) });
        }

        return Ok(new { message = $"Correo de prueba enviado a {email}." });
    }
}
