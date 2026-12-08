namespace TributoSV.Domain.Entities;

public sealed class Proveedor
{
    public long Id { get; set; }
    public long EmpresaId { get; set; }
    public required string TipoPersona { get; set; }
    public required string Nombre { get; set; }
    public string? NombreComercial { get; set; }
    public string? Nit { get; set; }
    public string? Dui { get; set; }
    public required string Nrc { get; set; }
    public required string Actividad { get; set; }
    public required string Departamento { get; set; }
    public required string Municipio { get; set; }
    public required string Distrito { get; set; }
    public required string Complemento { get; set; }
    public required string Telefono { get; set; }
    public required string Correo { get; set; }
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
