using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using FluentValidation;
using FluentValidation.Results;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;
using TributoSV.Application.Auth;
using TributoSV.Application.Common.Interfaces;
using TributoSV.Application.Users;
using TributoSV.Domain.Entities;
using TributoSV.Domain.Exceptions;
using TributoSV.Infrastructure.Persistence;

namespace TributoSV.Infrastructure.Identity;

public class IdentityService : IIdentityService
{
    private readonly UserManager<ApplicationUser> _userManager;
    private readonly RoleManager<ApplicationRole> _roleManager;
    private readonly AppDbContext _db;
    private readonly JwtSettings _settings;
    private readonly IOtpService _otpService;
    private readonly IEmailSender _emailSender;

    public IdentityService(
        UserManager<ApplicationUser> userManager,
        RoleManager<ApplicationRole> roleManager,
        AppDbContext db,
        IOptions<JwtSettings> settings,
        IOtpService otpService,
        IEmailSender emailSender)
    {
        _userManager = userManager;
        _roleManager = roleManager;
        _db = db;
        _settings = settings.Value;
        _otpService = otpService;
        _emailSender = emailSender;
    }

    public async Task<TokenResponse> LoginAsync(LoginRequest request, CancellationToken cancellationToken)
    {
        var user = await _userManager.FindByEmailAsync(request.Email);
        if (user is null || !await _userManager.CheckPasswordAsync(user, request.Password))
        {
            throw new UnauthorizedAccessException("Credenciales inválidas.");
        }

        return await IssueTokensAsync(user, cancellationToken);
    }

    public async Task<TokenResponse> LoginWithOtpAsync(LoginOtpRequest request, CancellationToken cancellationToken = default)
    {
        var user = await _userManager.FindByEmailAsync(request.Email)
            ?? throw new UnauthorizedAccessException("Código inválido o expirado.");

        if (!await _otpService.VerifyAsync(user.Id, request.Otp, OtpPurpose.Login, cancellationToken))
        {
            throw new UnauthorizedAccessException("Código inválido o expirado.");
        }

        return await IssueTokensAsync(user, cancellationToken);
    }

    public async Task RequestLoginOtpAsync(string email, CancellationToken cancellationToken = default)
    {
        var user = await _userManager.FindByEmailAsync(email);
        if (user is null) return; // anti-enumeración: no revela si el correo existe
        await SendOtpAsync(user, OtpPurpose.Login, cancellationToken);
    }

    public async Task RequestPasswordResetAsync(string email, CancellationToken cancellationToken = default)
    {
        var user = await _userManager.FindByEmailAsync(email);
        if (user is null) return;
        await SendOtpAsync(user, OtpPurpose.ResetPassword, cancellationToken);
    }

    public async Task RequestChangePasswordAsync(string userId, CancellationToken cancellationToken = default)
    {
        var user = await _userManager.FindByIdAsync(userId) ?? throw new NotFoundException("Usuario no encontrado.");
        await SendOtpAsync(user, OtpPurpose.ChangePassword, cancellationToken);
    }

    public async Task ResetPasswordAsync(ResetPasswordRequest request, CancellationToken cancellationToken = default)
    {
        var user = await _userManager.FindByEmailAsync(request.Email)
            ?? throw new UnauthorizedAccessException("Código inválido o expirado.");

        if (!await _otpService.VerifyAsync(user.Id, request.Otp, OtpPurpose.ResetPassword, cancellationToken))
        {
            throw new UnauthorizedAccessException("Código inválido o expirado.");
        }

        await ResetPasswordInternalAsync(user, request.NewPassword);
    }

    public async Task ChangePasswordAsync(string userId, ChangePasswordRequest request, CancellationToken cancellationToken = default)
    {
        var user = await _userManager.FindByIdAsync(userId) ?? throw new NotFoundException("Usuario no encontrado.");

        if (!await _otpService.VerifyAsync(user.Id, request.Otp, OtpPurpose.ChangePassword, cancellationToken))
        {
            throw new UnauthorizedAccessException("Código inválido o expirado.");
        }

        await ResetPasswordInternalAsync(user, request.NewPassword);
    }

    public async Task<UserDto?> UpdateProfileAsync(string userId, UpdateProfileRequest request, CancellationToken cancellationToken = default)
    {
        var user = await _userManager.FindByIdAsync(userId);
        if (user is null) return null;

        user.NombreCompleto = string.IsNullOrWhiteSpace(request.NombreCompleto) ? null : request.NombreCompleto.Trim();
        await _userManager.UpdateAsync(user);

        var roles = await _userManager.GetRolesAsync(user);
        return new UserDto(user.Id, user.Email!, user.NombreCompleto, roles);
    }

    private async Task SendOtpAsync(ApplicationUser user, OtpPurpose purpose, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(user.Email)) return;

        var code = await _otpService.GenerateAsync(user.Id, purpose, cancellationToken);
        var (subject, html) = OtpEmailTemplate.Build(code, purpose, 5);
        await _emailSender.SendAsync(user.Email, user.NombreCompleto ?? user.Email, subject, html, cancellationToken);
    }

    private async Task ResetPasswordInternalAsync(ApplicationUser user, string newPassword)
    {
        var token = await _userManager.GeneratePasswordResetTokenAsync(user);
        var result = await _userManager.ResetPasswordAsync(user, token, newPassword);

        if (!result.Succeeded)
        {
            var failures = result.Errors.Select(e => new FluentValidation.Results.ValidationFailure("Password", e.Description));
            throw new ValidationException(failures);
        }
    }

    public async Task<TokenResponse> RefreshAsync(RefreshRequest request, CancellationToken cancellationToken)
    {
        var hash = HashToken(request.RefreshToken);
        var stored = await _db.RefreshTokens
            .FirstOrDefaultAsync(t => t.TokenHash == hash, cancellationToken);

        if (stored is null || stored.RevokedAt is not null || stored.ExpiresAt <= DateTime.UtcNow)
        {
            throw new UnauthorizedAccessException("Refresh token inválido o expirado.");
        }

        var user = await _userManager.FindByIdAsync(stored.UserId);
        if (user is null)
        {
            throw new UnauthorizedAccessException("Usuario no encontrado.");
        }

        stored.RevokedAt = DateTime.UtcNow; // rotación: se revoca el anterior
        return await IssueTokensAsync(user, cancellationToken);
    }

    public async Task RevokeAsync(string refreshToken, CancellationToken cancellationToken)
    {
        var hash = HashToken(refreshToken);
        var stored = await _db.RefreshTokens
            .FirstOrDefaultAsync(t => t.TokenHash == hash, cancellationToken);

        if (stored is not null && stored.RevokedAt is null)
        {
            stored.RevokedAt = DateTime.UtcNow;
            await _db.SaveChangesAsync(cancellationToken);
        }
    }

    public async Task<UserDto?> GetByIdAsync(string userId, CancellationToken cancellationToken)
    {
        var user = await _userManager.FindByIdAsync(userId);
        if (user is null) return null;

        var roles = await _userManager.GetRolesAsync(user);
        return new UserDto(user.Id, user.Email!, user.NombreCompleto, roles);
    }

    public async Task<UserDto> CreateUserAsync(CreateUserRequest request, CancellationToken cancellationToken)
    {
        var user = new ApplicationUser
        {
            UserName = request.Email,
            Email = request.Email,
            EmailConfirmed = true,
            NombreCompleto = request.NombreCompleto,
        };

        var result = await _userManager.CreateAsync(user, request.Password);
        if (!result.Succeeded)
        {
            var failures = result.Errors.Select(e => new FluentValidation.Results.ValidationFailure("Identity", e.Description));
            throw new ValidationException(failures);
        }

        if (!string.IsNullOrWhiteSpace(request.Role))
        {
            await _userManager.AddToRoleAsync(user, request.Role);
        }

        var roles = await _userManager.GetRolesAsync(user);
        return new UserDto(user.Id, user.Email!, user.NombreCompleto, roles);
    }

    public async Task<IReadOnlyList<UserDto>> ListUsersAsync(CancellationToken cancellationToken)
    {
        var users = await _userManager.Users.OrderBy(u => u.Email).ToListAsync(cancellationToken);
        var result = new List<UserDto>(users.Count);

        foreach (var user in users)
        {
            var roles = await _userManager.GetRolesAsync(user);
            result.Add(new UserDto(user.Id, user.Email!, user.NombreCompleto, roles));
        }

        return result;
    }

    public async Task<UserDto> UpdateRoleAsync(string userId, string role, CancellationToken cancellationToken)
    {
        var user = await _userManager.FindByIdAsync(userId)
            ?? throw new NotFoundException("Usuario no encontrado.");

        var current = await _userManager.GetRolesAsync(user);
        if (current.Count > 0)
        {
            await _userManager.RemoveFromRolesAsync(user, current);
        }

        await _userManager.AddToRoleAsync(user, role);

        var roles = await _userManager.GetRolesAsync(user);
        return new UserDto(user.Id, user.Email!, user.NombreCompleto, roles);
    }

    private async Task<TokenResponse> IssueTokensAsync(ApplicationUser user, CancellationToken cancellationToken)
    {
        var roles = await _userManager.GetRolesAsync(user);
        var accessToken = GenerateAccessToken(user, roles);
        var refreshToken = GenerateRefreshToken();

        _db.RefreshTokens.Add(new RefreshToken
        {
            UserId = user.Id,
            TokenHash = HashToken(refreshToken),
            CreatedAt = DateTime.UtcNow,
            ExpiresAt = DateTime.UtcNow.AddDays(_settings.RefreshTokenDays),
        });

        await _db.SaveChangesAsync(cancellationToken);

        return new TokenResponse(accessToken, refreshToken,
            DateTimeOffset.UtcNow.AddMinutes(_settings.AccessTokenMinutes));
    }

    private string GenerateAccessToken(ApplicationUser user, IList<string> roles)
    {
        var claims = new List<Claim>
        {
            new(JwtRegisteredClaimNames.Sub, user.Id),
            new(JwtRegisteredClaimNames.Email, user.Email ?? string.Empty),
            new(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString()),
            new(ClaimTypes.Name, user.Email ?? user.UserName ?? string.Empty),
        };
        claims.AddRange(roles.Select(r => new Claim(ClaimTypes.Role, r)));

        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_settings.Secret));
        var credentials = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

        var token = new JwtSecurityToken(
            issuer: _settings.Issuer,
            audience: _settings.Audience,
            claims: claims,
            expires: DateTime.UtcNow.AddMinutes(_settings.AccessTokenMinutes),
            signingCredentials: credentials);

        return new JwtSecurityTokenHandler().WriteToken(token);
    }

    private static string GenerateRefreshToken()
    {
        return Convert.ToBase64String(RandomNumberGenerator.GetBytes(64));
    }

    private static string HashToken(string token)
    {
        return Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(token)));
    }
}
