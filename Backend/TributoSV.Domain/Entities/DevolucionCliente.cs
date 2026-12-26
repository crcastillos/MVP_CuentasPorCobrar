namespace TributoSV.Domain.Entities;

public sealed class DevolucionCliente
{
    public long Id { get; set; }
    public long EmpresaId { get; set; }
    public long VentaId { get; set; }
    public VentaPresupuesto Venta { get; set; } = null!;
    public Guid Clave { get; set; }
    public required string Huella { get; set; }
    public required string ReferenciaPropiedad { get; set; }
    public required string ConfirmadoPor { get; set; }
    public DateOnly Fecha { get; set; }
    public DateTime ConfirmadoEnUtc { get; set; }
    public List<LineaDevolucionCliente> Lineas { get; set; } = [];
}

public sealed class LineaDevolucionCliente
{
    public long Id { get; set; }
    public long EmpresaId { get; set; }
    public long VentaId { get; set; }
    public long DevolucionId { get; set; }
    public DevolucionCliente Devolucion { get; set; } = null!;
    public long DespachoId { get; set; }
    public long DescargoId { get; set; }
    public LineaDespachoVenta Entrega { get; set; } = null!;
    public long IngresoLineaId { get; set; }
    public LineaIngresoInventario IngresoLinea { get; set; } = null!;
    public decimal Cantidad { get; set; }
    public required string Condicion { get; set; }
    public required string Motivo { get; set; }
}
