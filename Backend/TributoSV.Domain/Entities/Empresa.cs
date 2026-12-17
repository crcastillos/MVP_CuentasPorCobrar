namespace TributoSV.Domain.Entities;

public sealed class Empresa
{
    public long Id { get; set; }
    public const string Natural = "1";
    public const string Juridica = "2";

    public string? NitNormalizado { get; set; }
    public string? DuiNormalizado { get; set; }
    public string? NrcNormalizado { get; set; }
    public string? TipoPersona { get; set; }
    public string? IdentificadorFiscal { get; set; }
    public string? Actividad { get; set; }
    public string? Departamento { get; set; }
    public string? Municipio { get; set; }
    public string? Distrito { get; set; }
    public string? Complemento { get; set; }
    public string? Telefono { get; set; }
    public string? CorreoFiscal { get; set; }
    public string? NombreComercial { get; set; }
    public string? CodEstable { get; set; }
    public string? CodPuntoVenta { get; set; }
    public required string RazonSocial { get; set; }
    public required string CreadaPorId { get; set; }
    public string? AdministradorInicialId { get; set; }
    public InvitacionAdministrador? InvitacionAdministrador { get; set; }
    public DateTime CreadaEnUtc { get; set; }
    public bool CarteraHabilitada { get; set; }
}

// En este hito, la pertenencia representa al administrador de la empresa.
public sealed class PertenenciaEmpresa
{
    public bool SoloRevisionPresupuestos { get; set; }
    public bool PuedeDecidirPresupuestos { get; set; }
    public required string UsuarioId { get; set; }
    public Empresa Empresa { get; set; } = null!;
    public long EmpresaId { get; set; }
}
