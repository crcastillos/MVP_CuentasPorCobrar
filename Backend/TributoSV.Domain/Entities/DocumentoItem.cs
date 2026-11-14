namespace TributoSV.Domain.Entities;

/// <summary>Línea del cuerpo del documento (cuerpoDocumento).</summary>
public class DocumentoItem
{
    public long Id { get; set; }
    public long DocumentoId { get; set; }
    public Documento Documento { get; set; } = null!;

    public int Orden { get; set; }
    public int? NumItem { get; set; }
    public int? TipoItem { get; set; }
    public string? NumeroDocumento { get; set; }
    public string? Codigo { get; set; }
    public string? CodTributo { get; set; }
    public string Descripcion { get; set; } = null!;
    public decimal Cantidad { get; set; }
    public string? UniMedida { get; set; }
    public decimal PrecioUni { get; set; }
    public decimal MontoDescu { get; set; }
    public decimal VentaNoSuj { get; set; }
    public decimal VentaExenta { get; set; }
    public decimal VentaGravada { get; set; }
    public decimal? Psv { get; set; }
    public decimal? NoGravado { get; set; }
    public decimal? IvaItem { get; set; }
    public decimal? IvaPerci { get; set; }
    public decimal? IvaRete { get; set; }
    public decimal? TotalIva { get; set; }

    /// <summary>JSON array con los códigos de tributo del ítem (jsonb).</summary>
    public string? TributosJson { get; set; }
}
