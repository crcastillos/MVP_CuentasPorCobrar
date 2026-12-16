namespace TributoSV.Domain.Entities;

public sealed class Proveedor
{
    public long Id { get; set; }
    public long EmpresaId { get; set; }
    public string? TipoPersona { get; set; }
    public string? PaisCodigo { get; set; }
    public string? IdentificacionExtranjera { get; set; }
    public string? IdentificacionExtranjeraNormalizada { get; set; }
    public required string Nombre { get; set; }
    public string? NombreComercial { get; set; }
    public string? Nit { get; set; }
    public string? Dui { get; set; }
    public string? Nrc { get; set; }
    public string? Actividad { get; set; }
    public string? Departamento { get; set; }
    public string? Municipio { get; set; }
    public string? Distrito { get; set; }
    public string? Complemento { get; set; }
    public string? Telefono { get; set; }
    public string? Correo { get; set; }
    public required string CreadoPor { get; set; }
    public DateTime CreadoEnUtc { get; set; }
    public bool Activo { get; set; } = true;
    public long Revision { get; set; }
}

public sealed class EstadoProveedorAuditoria
{
    public long Id { get; set; }
    public long ProveedorId { get; set; }
    public bool Activo { get; set; }
    public required string UsuarioId { get; set; }
    public DateTime FechaUtc { get; set; }
}
