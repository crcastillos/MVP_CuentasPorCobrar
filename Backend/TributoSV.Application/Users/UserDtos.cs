namespace TributoSV.Application.Users;

public sealed record UserDto(string Id, string Email, string? NombreCompleto, IList<string> Roles);

public sealed record CreateUserRequest(string Email, string Password, string? NombreCompleto, string Role);

public sealed record UpdateRoleRequest(string Role);

public sealed record UpdateProfileRequest(string? NombreCompleto);
