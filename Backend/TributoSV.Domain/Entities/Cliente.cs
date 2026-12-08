namespace TributoSV.Domain.Entities;

public sealed class Cliente
{
    public long? EmpresaId { get; set; }
    public long Id { get; set; }
    public string Nombre { get; set; } = null!;
    public string? NombreComercial { get; set; }
    public string TipoDocumento { get; set; } = null!;
    public string NumeroDocumento { get; set; } = null!;
    public string IdentificacionNormalizada { get; set; } = null!;
    public string? Nrc { get; set; }
    public string? NrcNormalizado { get; set; }
    public string? Actividad { get; set; }
    public string? Pais { get; set; }
    public string? TipoPersona { get; set; }
    public string? DomicilioFiscal { get; set; }
    public string? Departamento { get; set; }
    public string? Municipio { get; set; }
    public string? Distrito { get; set; }
    public string? Complemento { get; set; }
    public string? Telefono { get; set; }
    public string? Correo { get; set; }
    public bool Activo { get; set; } = true;
    public string CreadoPor { get; set; } = null!;
    public string ActualizadoPor { get; set; } = null!;
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public sealed class EstadoClienteAuditoria
{
    public long Id { get; set; }
    public long ClienteId { get; set; }
    public bool Activo { get; set; }
    public string UsuarioId { get; set; } = null!;
    public DateTime Fecha { get; set; }
}
