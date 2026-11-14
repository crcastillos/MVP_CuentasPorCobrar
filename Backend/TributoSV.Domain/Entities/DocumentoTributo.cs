namespace TributoSV.Domain.Entities;

/// <summary>Tributo declarado en el resumen (resumen.tributos).</summary>
public class DocumentoTributo
{
    public long Id { get; set; }
    public long DocumentoId { get; set; }
    public Documento Documento { get; set; } = null!;

    public int Orden { get; set; }
    public string Codigo { get; set; } = null!;
    public string? Descripcion { get; set; }
    public decimal Valor { get; set; }
}
