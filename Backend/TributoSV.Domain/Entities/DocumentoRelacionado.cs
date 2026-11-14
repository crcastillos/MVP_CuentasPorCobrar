namespace TributoSV.Domain.Entities;

/// <summary>Documento relacionado (documentoRelacionado).</summary>
public class DocumentoRelacionado
{
    public long Id { get; set; }
    public long DocumentoId { get; set; }
    public Documento Documento { get; set; } = null!;

    public int Orden { get; set; }
    public string TipoDocumento { get; set; } = null!;
    public int? TipoGeneracion { get; set; }
    public string NumeroDocumento { get; set; } = null!;
    public DateOnly? FechaEmision { get; set; }
}
