using Microsoft.AspNetCore.Identity;

namespace TributoSV.Infrastructure.Identity;

public class ApplicationUser : IdentityUser
{
    public string? NombreCompleto { get; set; }
    // null conserva el alcance legado. false mantiene una cuenta interna con el permiso revocado.
    public bool? AdministracionEmpresasInnovasal { get; set; }
    public bool ReservadaParaEmpresa { get; set; }
}
