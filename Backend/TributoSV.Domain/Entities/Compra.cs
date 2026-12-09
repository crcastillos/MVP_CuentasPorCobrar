namespace TributoSV.Domain.Entities;

public sealed class Compra
{
    public long Id { get; set; }
    public long EmpresaId { get; set; }
    public long ProveedorId { get; set; }
    public Proveedor Proveedor { get; set; } = null!;
    public Guid CodigoGeneracion { get; set; }
    public required string Tipo { get; set; }
    public int Version { get; set; }
    public required string Ambiente { get; set; }
    public required string NumeroControl { get; set; }
    public DateOnly FechaEmision { get; set; }
    public required string Moneda { get; set; }
    public decimal Total { get; set; }
    public required string IdentificadorEmisor { get; set; }
    public required string NrcEmisor { get; set; }
    public required string ConfirmadoPor { get; set; }
    public DateTime ConfirmadoEnUtc { get; set; }
    public bool ReceptorConfirmadoExpresamente { get; set; }
}
