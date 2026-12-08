namespace TributoSV.Domain.Entities;

/// <summary>Parte receptora (dimensión desduplicada).</summary>
public class Receptor
{
    public long? EmpresaId { get; set; }
    public long Id { get; set; }
    public string? TipoDocumento { get; set; }
    public string? NumDocumento { get; set; }
    public string? Nit { get; set; }
    public string? Nrc { get; set; }
    public string Nombre { get; set; } = null!;
    public string? CodActividad { get; set; }
    public string? DescActividad { get; set; }
    public string? NombreComercial { get; set; }
    public string? Telefono { get; set; }
    public string? Correo { get; set; }

    // Dirección (value object embebido; códigos de catálogo)
    public string? DireccionDepartamento { get; set; }
    public string? DireccionMunicipio { get; set; }
    public string? DireccionDistrito { get; set; }
    public string? DireccionComplemento { get; set; }

    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }

    public List<Documento> Documentos { get; set; } = [];
}
