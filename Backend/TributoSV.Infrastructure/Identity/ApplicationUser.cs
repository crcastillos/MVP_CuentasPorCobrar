using Microsoft.AspNetCore.Identity;

namespace TributoSV.Infrastructure.Identity;

public class ApplicationUser : IdentityUser
{
    public string? NombreCompleto { get; set; }
}
