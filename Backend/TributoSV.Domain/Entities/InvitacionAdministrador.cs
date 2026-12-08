namespace TributoSV.Domain.Entities;

public sealed class InvitacionAdministrador
{
    public long EmpresaId { get; set; }
    public Empresa Empresa { get; set; } = null!;
    public required string Email { get; set; }
    public required string EmailNormalizado { get; set; }
    public required string TokenHash { get; set; }
    public DateTime VenceEnUtc { get; set; }
    public DateTime SolicitadaEnUtc { get; set; }
    public required string SolicitadaPorId { get; set; }
    public DateTime? EnviadaEnUtc { get; set; }
    public bool FalloEnvio { get; set; }
    public DateTime? AceptadaEnUtc { get; set; }
}
