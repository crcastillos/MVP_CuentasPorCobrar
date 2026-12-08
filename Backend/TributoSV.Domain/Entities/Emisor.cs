namespace TributoSV.Domain.Entities;

/// <summary>Parte emisora (dimensión desduplicada por NIT cuando existe).</summary>
public class Emisor
{
    public long? EmpresaId { get; set; }
    public long Id { get; set; }
    public string? Nit { get; set; }
    public string? Nrc { get; set; }
    public string Nombre { get; set; } = null!;
    public string? CodActividad { get; set; }
    public string? DescActividad { get; set; }
    public string? NombreComercial { get; set; }
    public string? TipoEstablecimiento { get; set; }
    public string? Telefono { get; set; }
    public string? Correo { get; set; }
    public string? CodEstable { get; set; }
    public string? CodPuntoVenta { get; set; }
    public string? CodEstableMH { get; set; }
    public string? CodPuntoVentaMH { get; set; }

    // Dirección (value object embebido; códigos de catálogo)
    public string? DireccionDepartamento { get; set; }
    public string? DireccionMunicipio { get; set; }
    public string? DireccionDistrito { get; set; }
    public string? DireccionComplemento { get; set; }

    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }

    public List<Documento> Documentos { get; set; } = [];
}
