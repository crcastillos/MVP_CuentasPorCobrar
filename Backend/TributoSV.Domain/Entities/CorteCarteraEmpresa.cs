namespace TributoSV.Domain.Entities;

public sealed class CorteCarteraEmpresa
{
    public long Id { get; set; }
    public long EmpresaId { get; set; }
    public required string EntranteId { get; set; }
    public required string SalienteId { get; set; }
    public required string OperadorId { get; set; }
    public required string EjecutadoPorDb { get; set; }
    public required string VersionFilas { get; set; }
    public bool SalienteReservada { get; set; }
    public long[] Documentos { get; set; } = [];
    public long[] Clientes { get; set; } = [];
    public long[] Emisores { get; set; } = [];
    public long[] Receptores { get; set; } = [];
    public DateTime AplicadoEnUtc { get; set; }
    public DateTime? RevertidoEnUtc { get; set; }
    public string? RevertidoPorId { get; set; }
}
