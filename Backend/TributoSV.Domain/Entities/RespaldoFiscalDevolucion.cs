namespace TributoSV.Domain.Entities;

/// <summary>Documento o evento fiscal recibido que respalda una devolución física.</summary>
public sealed class RespaldoFiscalDevolucion
{
    public long Id { get; set; }
    public long EmpresaId { get; set; }
    public required string Ambiente { get; set; }
    public Guid CodigoGeneracion { get; set; }
    public required string Tipo { get; set; }
    public int Version { get; set; }
    public string? NumeroControl { get; set; }
    public DateOnly Fecha { get; set; }
    public long? DocumentoId { get; set; }
    public Documento? Documento { get; set; }
    public required string Contenido { get; set; }
    public required string SelloRecibido { get; set; }
    public required string TipoVerificacion { get; set; }
    public required string ReferenciaVerificacion { get; set; }
    public DateOnly FechaVerificacion { get; set; }
    public required string ConfirmadoPor { get; set; }
    public DateTime ConfirmadoEnUtc { get; set; }
    public List<CoberturaFiscalDevolucion> Coberturas { get; set; } = [];
}

public sealed class CoberturaFiscalDevolucion
{
    public long Id { get; set; }
    public long RespaldoId { get; set; }
    public RespaldoFiscalDevolucion Respaldo { get; set; } = null!;
    public long EmpresaId { get; set; }
    public long VentaId { get; set; }
    public long DevolucionId { get; set; }
    public long? LineaDevolucionId { get; set; }
    public long DocumentoOriginalId { get; set; }
    public long? DocumentoItemOriginalId { get; set; }
    public int? NumeroItemFiscal { get; set; }
    public decimal? Cantidad { get; set; }
    public bool Activa { get; set; } = true;
}

public sealed class EventoRespaldoFiscalDevolucion
{
    public long Id { get; set; }
    public long EmpresaId { get; set; }
    public long RespaldoId { get; set; }
    public Guid Clave { get; set; }
    public required string Huella { get; set; }
    public required string Accion { get; set; }
    public required string ActorId { get; set; }
    public DateTime FechaUtc { get; set; }
    public string? Motivo { get; set; }
    public required string Antes { get; set; }
    public required string Despues { get; set; }
}

/// <summary>Asocia un evento recibido a su documento original, sin requerir devolución física.</summary>
public sealed class InvalidacionDocumento
{
    public long Id { get; set; }
    public long EmpresaId { get; set; }
    public long DocumentoId { get; set; }
    public long RespaldoId { get; set; }
    public RespaldoFiscalDevolucion Respaldo { get; set; } = null!;
}
