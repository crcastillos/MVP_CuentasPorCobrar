namespace TributoSV.Application.Auth;

public sealed record LoginRequest(string Email, string Password);

public sealed record RefreshRequest(string RefreshToken);

public sealed record TokenResponse(string AccessToken, string RefreshToken, DateTimeOffset ExpiresAt);

public sealed record AccessTokenResponse(string AccessToken, DateTimeOffset ExpiresAt);

/// <summary>Estado actual de la sesión (expiración del access token y del refresh token).</summary>
public sealed record SessionInfoDto(
    DateTimeOffset ServerTimeUtc,
    DateTimeOffset AccessTokenExpiresAt,
    DateTimeOffset? RefreshTokenExpiresAt,
    int AccessTokenRemainingSeconds,
    int? RefreshTokenRemainingSeconds);

/// <summary>Solicitud de OTP (login o recuperación). El CAPTCHA evita spam en la generación.</summary>
public sealed record OtpRequest(string Email, string CaptchaId, string Captcha);

public sealed record LoginOtpRequest(string Email, string Otp);

public sealed record ResetPasswordRequest(string Email, string Otp, string NewPassword);

public sealed record ChangePasswordRequest(string Otp, string NewPassword);
