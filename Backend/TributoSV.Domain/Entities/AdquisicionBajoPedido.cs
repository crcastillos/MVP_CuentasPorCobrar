namespace TributoSV.Domain.Entities;

public sealed class AdquisicionBajoPedido
{
    public long Id { get; set; }
    public long EmpresaId { get; set; }
    public long PresupuestoId { get; set; }
    public Presupuesto Presupuesto { get; set; } = null!;
    public long AnticipoId { get; set; }
    public string Actor { get; set; } = null!;
    public DateTime FechaUtc { get; set; }
}

public sealed class AsignacionBajoPedido
{
    public long Id { get; set; }
    public long EmpresaId { get; set; }
    public long AdquisicionId { get; set; }
    public AdquisicionBajoPedido Adquisicion { get; set; } = null!;
    public long PresupuestoId { get; set; }
    public long PresupuestoLineaId { get; set; }
    public LineaPresupuesto PresupuestoLinea { get; set; } = null!;
    public long CompraId { get; set; }
    public long CompraLineaId { get; set; }
    public LineaCompra CompraLinea { get; set; } = null!;
    public string Unidad { get; set; } = null!;
    public decimal Cantidad { get; set; }
}

public sealed class CambioAsignacionBajoPedido
{
    public long Id { get; set; }
    public long EmpresaId { get; set; }
    public AsignacionBajoPedido Asignacion { get; set; } = null!;
    public long AsignacionId { get; set; }
    public Guid Clave { get; set; }
    public string Huella { get; set; } = null!;
    public string Actor { get; set; } = null!;
    public string? Motivo { get; set; }
    public string? EvidenciaUnidad { get; set; }
    public DateTime FechaUtc { get; set; }
    public decimal Anterior { get; set; }
    public decimal Nueva { get; set; }
}

public sealed class DistribucionBajoPedido
{
    public long Id { get; set; }
    public long EmpresaId { get; set; }
    public long CompraLineaId { get; set; }
    public long AsignacionId { get; set; }
    public long IngresoLineaId { get; set; }
    public LineaIngresoInventario IngresoLinea { get; set; } = null!;
    public long? ConciliacionId { get; set; }
    public ConciliacionIngreso? Conciliacion { get; set; }
    public decimal Cantidad { get; set; }
}
