namespace TributoSV.Domain.Entities;

/// <summary>Pago declarado en el resumen (resumen.pagos).</summary>
public class DocumentoPago
{
    public long Id { get; set; }
    public long DocumentoId { get; set; }
    public Documento Documento { get; set; } = null!;

    public int Orden { get; set; }
    public string Codigo { get; set; } = null!;
    public decimal MontoPago { get; set; }
    public string? Plazo { get; set; }
    public string? Referencia { get; set; }
    public int? Periodo { get; set; }
}
