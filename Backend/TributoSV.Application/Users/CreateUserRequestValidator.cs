using FluentValidation;
using TributoSV.Application.Users;

namespace TributoSV.Application.Users;

public class CreateUserRequestValidator : AbstractValidator<CreateUserRequest>
{
    private static readonly string[] Roles = ["Admin", "Usuario"];

    public CreateUserRequestValidator()
    {
        RuleFor(x => x.Email).NotEmpty().EmailAddress().MaximumLength(256);
        RuleFor(x => x.Password).NotEmpty().MinimumLength(8);
        RuleFor(x => x.NombreCompleto).MaximumLength(500);
        RuleFor(x => x.Role).Must(r => Roles.Contains(r))
            .WithMessage("El rol debe ser 'Admin' o 'Usuario'.");
    }
}
