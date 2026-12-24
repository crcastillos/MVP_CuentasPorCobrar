namespace TributoSV.Domain.Entities;

public sealed class Compra
{
    public long Id { get; set; }
    public long EmpresaId { get; set; }
    public long ProveedorId { get; set; }
    public Proveedor Proveedor { get; set; } = null!;
    public const string Json = "json";
    public const string Manual = "manual";

    public string Origen { get; set; } = Json;
    public Guid? CodigoGeneracion { get; set; }
    public required string Tipo { get; set; }
    public int? Version { get; set; }
    public string? Ambiente { get; set; }
    public required string NumeroControl { get; set; }
    public string? NumeroNormalizado { get; set; }
    public string? SeriePeriodo { get; set; }
    public string? SerieNormalizada { get; set; }
    public string? EvidenciaDistincion { get; set; }
    public string? ObservacionInterna { get; set; }
    public int RevisionEdicion { get; set; }
    public Guid? ClaveRevision { get; set; }
    public decimal? Impuestos { get; set; }
    public decimal? Descuentos { get; set; }
    public decimal? Cargos { get; set; }
    public DateOnly FechaEmision { get; set; }
    public required string Moneda { get; set; }
    public decimal Total { get; set; }
    public string? IdentificadorEmisor { get; set; }
    public string? NrcEmisor { get; set; }
    public required string ConfirmadoPor { get; set; }
    public DateTime ConfirmadoEnUtc { get; set; }
    public bool ReceptorConfirmadoExpresamente { get; set; }
    public List<LineaCompra> Lineas { get; set; } = [];
    public CuentaPorPagar? CuentaPorPagar { get; set; }
}

public sealed class LineaCompra
{
    public const string Inventario = "inventario";
    public const string Gasto = "gasto";

    public long Id { get; set; }
    public long CompraId { get; set; }
    public int Numero { get; set; }
    public required string Descripcion { get; set; }
    public decimal Cantidad { get; set; }
    public string? Unidad { get; set; }
    public decimal? Importe { get; set; }
    public required string Destino { get; set; }
}
