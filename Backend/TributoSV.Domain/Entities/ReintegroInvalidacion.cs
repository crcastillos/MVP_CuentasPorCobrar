namespace TributoSV.Domain.Entities;

public sealed class ReintegroInvalidacion
{
    public long Id { get; set; }
    public long EmpresaId { get; set; }
    public long VentaId { get; set; }
    public VentaPresupuesto Venta { get; set; } = null!;
    public long RespaldoId { get; set; }
    public Guid Clave { get; set; }
    public required string Huella { get; set; }
    public required string Motivo { get; set; }
    public required string ReferenciaVerificacion { get; set; }
    public required string ActorId { get; set; }
    public DateTime ConfirmadoEnUtc { get; set; }
    public List<LineaReintegroInvalidacion> Lineas { get; set; } = [];
}

public sealed class LineaReintegroInvalidacion
{
    public long Id { get; set; }
    public long EmpresaId { get; set; }
    public long VentaId { get; set; }
    public long ReintegroId { get; set; }
    public ReintegroInvalidacion Reintegro { get; set; } = null!;
    public long DescargoId { get; set; }
    public DescargoVenta Descargo { get; set; } = null!;
    public long IngresoLineaId { get; set; }
    public LineaIngresoInventario IngresoLinea { get; set; } = null!;
    public decimal Cantidad { get; set; }
    public required string Condicion { get; set; }
}
