using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using FluentValidation;
using FluentValidation.Results;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Options;
using TributoSV.Api.Extensions;
using TributoSV.Application.Auth;
using TributoSV.Application.Common.Interfaces;
using TributoSV.Infrastructure.Identity;

namespace TributoSV.Api.Controllers;

[ApiController]
[Route("api/auth")]
public class AuthController : ControllerBase
{
    private const string RefreshCookieName = "tributo_refresh";

    private readonly IIdentityService _identity;
    private readonly ICaptchaService _captcha;
    private readonly IValidator<LoginRequest> _loginValidator;
    private readonly JwtSettings _jwtSettings;
    private readonly IHostEnvironment _environment;

    public AuthController(
        IIdentityService identity,
        ICaptchaService captcha,
        IValidator<LoginRequest> loginValidator,
        IOptions<JwtSettings> jwtSettings,
        IHostEnvironment environment)
    {
        _identity = identity;
        _captcha = captcha;
        _loginValidator = loginValidator;
        _jwtSettings = jwtSettings.Value;
        _environment = environment;
    }

    [HttpPost("login")]
    [AllowAnonymous]
    [EnableRateLimiting("auth")]
    public async Task<ActionResult<AccessTokenResponse>> Login([FromBody] LoginRequest request, CancellationToken ct)
    {
        await _loginValidator.ValidateOrThrowAsync(request);
        var tokens = await _identity.LoginAsync(request, ct);
        SetRefreshCookie(tokens.RefreshToken);
        return Ok(new AccessTokenResponse(tokens.AccessToken, tokens.ExpiresAt));
    }

    [HttpGet("session")]
    [Authorize(Policy = RequisitoAccesoCuenta.Personal)]
    public async Task<ActionResult<SessionInfoDto>> Session(CancellationToken ct)
    {
        var userId = User.FindFirst(ClaimTypes.NameIdentifier)?.Value
            ?? throw new UnauthorizedAccessException("No autenticado.");

        var accessExpiry = GetAccessTokenExpiry(User);
        var refreshToken = Request.Cookies[RefreshCookieName] ?? string.Empty;
        var refreshExpiry = await _identity.GetRefreshTokenExpiryAsync(userId, refreshToken, ct);

        var now = DateTimeOffset.UtcNow;
        return Ok(new SessionInfoDto(
            ServerTimeUtc: now,
            AccessTokenExpiresAt: accessExpiry,
            RefreshTokenExpiresAt: refreshExpiry,
            AccessTokenRemainingSeconds: Math.Max(0, (int)Math.Floor((accessExpiry - now).TotalSeconds)),
            RefreshTokenRemainingSeconds: refreshExpiry is { } refresh
                ? Math.Max(0, (int)Math.Floor((refresh - now).TotalSeconds))
                : null));
    }

    [HttpPost("captcha")]
    [AllowAnonymous]
    [EnableRateLimiting("captcha")]
    public ActionResult<CaptchaChallenge> Captcha() => Ok(_captcha.Create());

    [HttpPost("otp")]
    [AllowAnonymous]
    [EnableRateLimiting("otp")]
    public async Task<IActionResult> RequestOtp([FromBody] OtpRequest request, CancellationToken ct)
    {
        EnsureCaptcha(request.CaptchaId, request.Captcha);
        await SendOtpSafely(() => _identity.RequestLoginOtpAsync(request.Email, ct));
        return Ok(new { message = "Si el correo está registrado, recibirás un código." });
    }

    [HttpPost("login-otp")]
    [AllowAnonymous]
    [EnableRateLimiting("auth")]
    public async Task<ActionResult<AccessTokenResponse>> LoginOtp([FromBody] LoginOtpRequest request, CancellationToken ct)
    {
        var tokens = await _identity.LoginWithOtpAsync(request, ct);
        SetRefreshCookie(tokens.RefreshToken);
        return Ok(new AccessTokenResponse(tokens.AccessToken, tokens.ExpiresAt));
    }

    [HttpPost("password/request-reset")]
    [AllowAnonymous]
    [EnableRateLimiting("otp")]
    public async Task<IActionResult> RequestPasswordReset([FromBody] OtpRequest request, CancellationToken ct)
    {
        EnsureCaptcha(request.CaptchaId, request.Captcha);
        await SendOtpSafely(() => _identity.RequestPasswordResetAsync(request.Email, ct));
        return Ok(new { message = "Si el correo está registrado, recibirás un código." });
    }

    [HttpPost("password/reset")]
    [AllowAnonymous]
    [EnableRateLimiting("auth")]
    public async Task<IActionResult> ResetPassword([FromBody] ResetPasswordRequest request, CancellationToken ct)
    {
        await _identity.ResetPasswordAsync(request, ct);
        return NoContent();
    }

    [HttpPost("refresh")]
    [AllowAnonymous]
    public async Task<ActionResult<AccessTokenResponse>> Refresh(CancellationToken ct)
    {
        var refreshToken = Request.Cookies[RefreshCookieName];
        if (string.IsNullOrWhiteSpace(refreshToken))
        {
            throw new UnauthorizedAccessException("Sesión no iniciada.");
        }

        var tokens = await _identity.RefreshAsync(new RefreshRequest(refreshToken), ct);
        SetRefreshCookie(tokens.RefreshToken);
        return Ok(new AccessTokenResponse(tokens.AccessToken, tokens.ExpiresAt));
    }

    [HttpPost("logout")]
    [AllowAnonymous]
    public async Task<IActionResult> Logout(CancellationToken ct)
    {
        var refreshToken = Request.Cookies[RefreshCookieName];
        if (!string.IsNullOrWhiteSpace(refreshToken))
        {
            await _identity.RevokeAsync(refreshToken, ct);
        }

        ClearRefreshCookie();
        return NoContent();
    }

    private void EnsureCaptcha(string captchaId, string captcha)
    {
        if (!_captcha.Validate(captchaId, captcha))
        {
            throw new ValidationException(new[] { new ValidationFailure("Captcha", "El CAPTCHA es inválido o expiró.") });
        }
    }

    /// <summary>Si el SMTP no está configurado o falla, devuelve un 400 comprensible en lugar de un 500 genérico.</summary>
    private static async Task SendOtpSafely(Func<Task> action)
    {
        try
        {
            await action();
        }
        catch (Exception ex) when (ex.IsSmtpError())
        {
            throw new ValidationException(new[] { new ValidationFailure("Smtp", ex.Message) });
        }
    }

    private void SetRefreshCookie(string refreshToken)
    {
        Response.Cookies.Append(RefreshCookieName, refreshToken, BuildCookieOptions());
    }

    private void ClearRefreshCookie()
    {
        Response.Cookies.Delete(RefreshCookieName, BuildCookieOptions());
    }

    private CookieOptions BuildCookieOptions() => new()
    {
        HttpOnly = true,
        Secure = !_environment.IsDevelopment(),
        SameSite = SameSiteMode.Strict,
        Path = "/api/auth",
        MaxAge = TimeSpan.FromDays(_jwtSettings.RefreshTokenDays),
    };

    private static DateTimeOffset GetAccessTokenExpiry(ClaimsPrincipal user)
    {
        var claim = user.FindFirst(ClaimTypes.Expiration)?.Value
                    ?? user.FindFirst(JwtRegisteredClaimNames.Exp)?.Value;

        if (long.TryParse(claim, out var unix))
        {
            return DateTimeOffset.FromUnixTimeSeconds(unix);
        }

        throw new UnauthorizedAccessException("No se pudo determinar la expiración de la sesión.");
    }
}
