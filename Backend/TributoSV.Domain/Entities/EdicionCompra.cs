namespace TributoSV.Domain.Entities;

public sealed class EdicionCompra
{
    public long Id { get; set; }
    public long EmpresaId { get; set; }
    public long CompraId { get; set; }
    public Guid Clave { get; set; }
    public required string Huella { get; set; }
    public required string RevisionResultante { get; set; }
    public required string Actor { get; set; }
    public DateTime FechaUtc { get; set; }
    public required string Motivo { get; set; }
    public required string Antes { get; set; }
    public required string Despues { get; set; }
    public List<CompensacionCompra> Compensaciones { get; set; } = [];
}

public sealed class CompensacionCompra
{
    public long Id { get; set; }
    public long EdicionCompraId { get; set; }
    public EdicionCompra EdicionCompra { get; set; } = null!;
    public long IngresoLineaId { get; set; }
    public LineaIngresoInventario IngresoLinea { get; set; } = null!;
    public long CompraLineaId { get; set; }
    public DateOnly FechaMovimiento { get; set; }
}
