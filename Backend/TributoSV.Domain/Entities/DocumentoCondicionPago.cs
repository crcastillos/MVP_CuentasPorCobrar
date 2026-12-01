using TributoSV.Domain.Enums;

namespace TributoSV.Domain.Entities;

/// <summary>
/// Condición de pago administrativa de un documento de venta (relación 1:1).
/// La ausencia de fila representa un documento histórico pendiente de asignación.
/// </summary>
/// <remarks>
/// Los días de crédito no se almacenan: se calculan como
/// <see cref="FechaVencimiento"/> - <c>Documento.FechaEmision</c>.
/// </remarks>
public class DocumentoCondicionPago
{
    public long Id { get; set; }

    public long DocumentoId { get; set; }
    public Documento Documento { get; set; } = null!;

    public CondicionPago Condicion { get; set; }

    /// <summary>Fecha de vencimiento (solo fechas, sin hora). Obligatoria para crédito.</summary>
    public DateOnly? FechaVencimiento { get; set; }

    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}
