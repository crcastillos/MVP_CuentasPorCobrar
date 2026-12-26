namespace TributoSV.Domain.Entities;

public sealed class VentaPresupuesto
{
    public long Id { get; set; }
    public long EmpresaId { get; set; }
    public long PresupuestoId { get; set; }
    public Guid GrupoVersion { get; set; }
    public DateOnly FechaDescargo { get; set; }
    public long DocumentoId { get; set; }
    public Documento Documento { get; set; } = null!;
    public Guid Clave { get; set; }
    public required string Huella { get; set; }
    public string? ContenidoPendiente { get; set; }
    public Guid? ClaveFiscal { get; set; }
    public string? HuellaFiscal { get; set; }
    public string? RegistradoFiscalPor { get; set; }
    public DateTime? RegistradoFiscalEnUtc { get; set; }
    public bool SeguimientoDespacho { get; set; }
    public List<DescargoVenta> Descargos { get; set; } = [];
    public List<DespachoVenta> Despachos { get; set; } = [];
}

public sealed class DescargoVenta
{
    public long Id { get; set; }
    public long EmpresaId { get; set; }
    public long VentaId { get; set; }
    public VentaPresupuesto Venta { get; set; } = null!;
    public long PresupuestoLineaId { get; set; }
    public LineaPresupuesto PresupuestoLinea { get; set; } = null!;
    public long IngresoLineaId { get; set; }
    public LineaIngresoInventario IngresoLinea { get; set; } = null!;
    public decimal Cantidad { get; set; }
    public List<LineaDespachoVenta> LineasDespacho { get; set; } = [];
}
