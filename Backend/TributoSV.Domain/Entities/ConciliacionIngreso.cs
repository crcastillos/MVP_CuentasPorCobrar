namespace TributoSV.Domain.Entities;

public sealed class ConciliacionIngreso
{
    public long Id { get; set; }
    public long EmpresaId { get; set; }
    public long CompraId { get; set; }
    public long IngresoId { get; set; }
    public Guid Clave { get; set; }
    public required string Huella { get; set; }
    public required string Estado { get; set; }
    public required string Actor { get; set; }
    public DateTime FechaUtc { get; set; }
    public string? TipoRespaldo { get; set; }
    public string? NumeroRespaldo { get; set; }
    public string? Motivo { get; set; }
    public string? Evidencia { get; set; }
    public List<AsignacionConciliacion> Asignaciones { get; set; } = [];
}

public sealed class AsignacionConciliacion
{
    public long Id { get; set; }
    public long ConciliacionId { get; set; }
    public ConciliacionIngreso Conciliacion { get; set; } = null!;
    public long IngresoLineaId { get; set; }
    public long CompraLineaId { get; set; }
    public decimal Cantidad { get; set; }
    public required string Unidad { get; set; }
    public bool Activa { get; set; }
}
