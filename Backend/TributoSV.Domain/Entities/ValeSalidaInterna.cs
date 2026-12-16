namespace TributoSV.Domain.Entities;

public sealed class ValeSalidaInterna
{
    public long Id { get; set; }
    public long EmpresaId { get; set; }
    public Guid Clave { get; set; }
    public required string Huella { get; set; }
    public required string Equipo { get; set; }
    public required string OrdenTrabajo { get; set; }
    public required string Motivo { get; set; }
    public required string Responsable { get; set; }
    public required string ConfirmadoPor { get; set; }
    public DateTime ConfirmadoEnUtc { get; set; }
    public DateOnly Fecha { get; set; }
    public List<LineaSalidaInterna> Lineas { get; set; } = [];
}

public sealed class LineaSalidaInterna
{
    public long Id { get; set; }
    public long EmpresaId { get; set; }
    public long ValeId { get; set; }
    public ValeSalidaInterna Vale { get; set; } = null!;
    public long IngresoLineaId { get; set; }
    public LineaIngresoInventario IngresoLinea { get; set; } = null!;
    public decimal Cantidad { get; set; }
}
