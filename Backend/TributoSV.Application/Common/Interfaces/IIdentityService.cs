using TributoSV.Application.Auth;
using TributoSV.Application.Users;

namespace TributoSV.Application.Common.Interfaces;

/// <summary>Abstracción de identidad y emisión de tokens (implementada en Infrastructure con Identity + JWT).</summary>
public interface IIdentityService
{
    Task<TokenResponse> LoginAsync(LoginRequest request, CancellationToken cancellationToken = default);
    Task<TokenResponse> LoginWithOtpAsync(LoginOtpRequest request, CancellationToken cancellationToken = default);
    Task<TokenResponse> RefreshAsync(RefreshRequest request, CancellationToken cancellationToken = default);
    Task RevokeAsync(string refreshToken, CancellationToken cancellationToken = default);
    Task RevokeAllForUserAsync(string userId, CancellationToken cancellationToken = default);
    Task<DateTimeOffset?> GetRefreshTokenExpiryAsync(string userId, string refreshToken, CancellationToken cancellationToken = default);

    Task RequestLoginOtpAsync(string email, CancellationToken cancellationToken = default);
    Task RequestPasswordResetAsync(string email, CancellationToken cancellationToken = default);
    Task RequestChangePasswordAsync(string userId, CancellationToken cancellationToken = default);
    Task ResetPasswordAsync(ResetPasswordRequest request, CancellationToken cancellationToken = default);
    Task ChangePasswordAsync(string userId, ChangePasswordRequest request, CancellationToken cancellationToken = default);

    Task<UserDto?> GetByIdAsync(string userId, CancellationToken cancellationToken = default);
    Task<UserDto?> UpdateProfileAsync(string userId, UpdateProfileRequest request, CancellationToken cancellationToken = default);
    Task<UserDto> CreateUserAsync(CreateUserRequest request, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<UserDto>> ListUsersAsync(CancellationToken cancellationToken = default);
    Task<UserDto> UpdateRoleAsync(string userId, string role, CancellationToken cancellationToken = default);
}
