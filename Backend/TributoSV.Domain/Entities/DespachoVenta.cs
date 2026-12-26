namespace TributoSV.Domain.Entities;

public sealed class DespachoVenta
{
    public long Id { get; set; }
    public long EmpresaId { get; set; }
    public long VentaId { get; set; }
    public VentaPresupuesto Venta { get; set; } = null!;
    public Guid Clave { get; set; }
    public required string Huella { get; set; }
    public DateOnly Fecha { get; set; }
    public DateTime ConfirmadoEn { get; set; }
    public required string ActorId { get; set; }
    public required string ConfirmadoPor { get; set; }
    public List<LineaDespachoVenta> Lineas { get; set; } = [];
}

public sealed class LineaDespachoVenta
{
    public long EmpresaId { get; set; }
    public long VentaId { get; set; }
    public long DespachoId { get; set; }
    public long DescargoId { get; set; }
    public DescargoVenta Descargo { get; set; } = null!;
    public decimal Cantidad { get; set; }
}
