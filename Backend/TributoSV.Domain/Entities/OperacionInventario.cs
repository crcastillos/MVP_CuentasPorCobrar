namespace TributoSV.Domain.Entities;

public sealed class OperacionInventario
{
    public long Id { get; set; }
    public long EmpresaId { get; set; }
    public Guid Clave { get; set; }
    public required string Huella { get; set; }
    public required string Tipo { get; set; }
    public required string Motivo { get; set; }
    public required string Responsable { get; set; }
    public string? Evidencia { get; set; }
    public required string ActorId { get; set; }
    public DateOnly Fecha { get; set; }
    public DateTime ConfirmadoEnUtc { get; set; }
    public long? InversaDeId { get; set; }
    public OperacionInventario? InversaDe { get; set; }
    public long? EstanteId { get; set; }
    public string? RevisionInventario { get; set; }
    public string? CapturaJson { get; set; }
    public List<LineaOperacionInventario> Lineas { get; set; } = [];
    public List<ResultadoConteoInventario> Conteos { get; set; } = [];
}

public sealed class ResultadoConteoInventario
{
    public long Id { get; set; }
    public long EmpresaId { get; set; }
    public long OperacionId { get; set; }
    public OperacionInventario Operacion { get; set; } = null!;
    public long ProductoId { get; set; }
    public string? Unidad { get; set; }
    public decimal FisicoReferencia { get; set; }
    public decimal? Contado { get; set; }
    public required string Estado { get; set; }
}

public sealed class LineaOperacionInventario
{
    public long Id { get; set; }
    public long EmpresaId { get; set; }
    public long OperacionId { get; set; }
    public OperacionInventario Operacion { get; set; } = null!;
    public long IngresoLineaId { get; set; }
    public LineaIngresoInventario IngresoLinea { get; set; } = null!;
    public long? IngresoDerivadoLineaId { get; set; }
    public LineaIngresoInventario? IngresoDerivadoLinea { get; set; }
    public bool EsContrapartidaDerivada { get; set; }
    public decimal Cantidad { get; set; }
    public decimal? FisicoReferencia { get; set; }
    public decimal? Contado { get; set; }
}
