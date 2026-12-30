using System.Text.Json;
using System.Text.Json.Serialization;

namespace TributoSV.Application.Documents;

public sealed record ResumenFinancieroDto(long DocumentoId, long Revision, decimal TotalPagar, string Moneda,
    decimal TotalCobrado, decimal TotalRetenido, decimal TotalNotas, decimal Saldo,
    decimal RetencionFiscal, DateTime? UltimoPagoUtc, short? UltimoPagoDesfase,
    string? CondicionPago, DateOnly? FechaVencimiento, string Estado, bool Vencido, bool TieneRetencion,
    AnticipoResumenDto? Anticipo = null, bool DteInvalidado = false, decimal? SaldoPorConciliar = null,
    decimal TotalAjustes = 0, decimal AjustesPorConciliar = 0, decimal ExcedentePorConciliar = 0, long? VentaId = null);

public sealed record AnticipoResumenDto(long Id, Guid Revision, string Estado, string Importe, DateOnly FechaPago,
    string Referencia, string? Motivo, long? CobroId);
public sealed record AplicarAnticipoRequest(Guid Clave, long Revision, long AnticipoId, Guid RevisionAnticipo, string? Justificacion);
public sealed record RetirarAnticipoRequest(Guid Clave, long Revision, long AnticipoId, string Motivo);
public sealed record VincularAnticipoHistoricoRequest(Guid Clave, long Revision, long AnticipoId, Guid RevisionAnticipo,
    long CobroId, string Evidencia, string Motivo);

public sealed record CobroDto(long Id, long FormaPagoId, string FormaCodigo, string FormaNombre,
    long? InstitucionBancariaId, string? InstitucionBancaria, string? CuentaOrigen, decimal Importe, DateTime FechaUtc,
    short DesfaseMinutos, string ZonaHoraria, string? Referencia, string? OtroMedio, string? Comentario,
    DateTime? AnuladoEn, string? AnuladoPor, string? MotivoAnulacion, bool FormaActiva,
    string Banco, bool ReferenciaObligatoria, bool OtroMedioObligatorio, bool CuentaOrigenObligatoria,
    long? AnticipoId = null, DateOnly? FechaPagoAnticipo = null);

public sealed record RetencionItemDto(long Id, int Numero, string Descripcion, decimal Cantidad,
    decimal VentaGravada, decimal? Base, decimal Tasa, decimal? Importe, string? MotivoNoElegible);

public sealed record RetencionConsultaDto(long Revision, decimal RetencionFiscal, decimal Total,
    IReadOnlyList<long> Seleccion, IReadOnlyList<RetencionItemDto> Items);

public sealed record NotaCreditoDto(long NotaId, string? NumeroControl, string? CodigoGeneracion,
    DateOnly Fecha, decimal Importe, long? DocumentoId, string? CcfNumeroControl, long? Revision,
    decimal? Saldo, string Estado, string? Motivo, DateTime? RetiradaEn, string? MotivoRetiro);

public sealed record AuditoriaFinancieraDto(long Revision, string Operacion, string UsuarioId,
    DateTime FechaUtc, string? Motivo, JsonElement? Antes, JsonElement? Despues);

public sealed record ResultadoFinancieroDto(ResumenFinancieroDto Resumen, long? CobroId, bool Repetido = false, long? AjusteId = null);

public sealed record AjustarRetornoRequest(Guid Clave, long Revision, long RespaldoId, string? Importe, string? Evidencia);

public sealed record RetencionSeleccion(IReadOnlyList<long> ItemIds, bool RevisionFiscalConfirmada = false,
    string? Justificacion = null);
public sealed record PrevisualizarRetencionRequest(IReadOnlyList<long> ItemIds);
public sealed record MutacionRetencionRequest(long Revision, Guid Clave, RetencionSeleccion Seleccion, string? Motivo = null);
public sealed record GuardarCobroRequest(long Revision, Guid Clave, long FormaPagoId, long? InstitucionBancariaId,
    string? CuentaOrigen, [property: JsonConverter(typeof(ImporteCobroConverter))] decimal Importe, string Fecha, string ZonaHoraria, string? Referencia, string? OtroMedio,
    string? Comentario, RetencionSeleccion? Retencion = null, string? Motivo = null, string? Justificacion = null);
public sealed record AnularCobroRequest(long Revision, Guid Clave, string Motivo);
public sealed record MutacionNotaRequest(long Revision, Guid Clave, string Accion, string? Motivo);
