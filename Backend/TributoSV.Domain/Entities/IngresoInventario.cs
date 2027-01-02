namespace TributoSV.Domain.Entities;

public sealed class IngresoInventario
{
    public long Id { get; set; }
    public long EmpresaId { get; set; }
    public Guid Clave { get; set; }
    public required string Huella { get; set; }
    public DateOnly FechaRecepcion { get; set; }
    public long? CompraId { get; set; }
    public Compra? Compra { get; set; }
    public long? ProveedorId { get; set; }
    public Proveedor? Proveedor { get; set; }
    public string? TipoDocumentoRespaldo { get; set; }
    public string? NumeroDocumentoRespaldo { get; set; }
    public string? Observacion { get; set; }
    public required string ConfirmadoPor { get; set; }
    public DateTime ConfirmadoEnUtc { get; set; }
    public string? DiscrepanciasAprobadas { get; set; }
    public List<LineaIngresoInventario> Lineas { get; set; } = [];
}

public sealed class LineaIngresoInventario
{
    public List<LineaOperacionInventario> OperacionesInventario { get; set; } = [];
    public List<DescargoVenta> DescargosVenta { get; set; } = [];
    public List<LineaSalidaInterna> SalidasInternas { get; set; } = [];
    public CompensacionCompra? Compensacion { get; set; }
    public LineaDevolucionCliente? DevolucionCliente { get; set; }
    public bool PendienteDisposicion { get; set; }
    public bool EsDevolucionCliente { get; set; }
    public bool EsReintegroInvalidacion { get; set; }
    public bool EsRecuperacion { get; set; }
    public LineaReintegroInvalidacion? ReintegroInvalidacion { get; set; }
    public DateOnly? FechaIngresoOriginal { get; set; }
    public long? CompraLineaId { get; set; }
    public LineaCompra? CompraLinea { get; set; }
    public long Id { get; set; }
    public long EmpresaId { get; set; }
    public long IngresoId { get; set; }
    public IngresoInventario Ingreso { get; set; } = null!;
    public long ProductoId { get; set; }
    public Producto Producto { get; set; } = null!;
    public long BodegaId { get; set; }
    public long EstanteId { get; set; }
    public Estante Estante { get; set; } = null!;
    public required string Control { get; set; }
    public decimal Cantidad { get; set; }
    public string? Unidad { get; set; }
    public decimal CostoUnitario { get; set; }
    public string? Lote { get; set; }
    public DateOnly? Caducidad { get; set; }
    public string? Serie { get; set; }
    public string? PaisCodigo { get; set; }
    public Pais? Pais { get; set; }
}
