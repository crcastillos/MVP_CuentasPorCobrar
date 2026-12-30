using System.Text.Json.Serialization;

namespace TributoSV.Application.Documents;

public sealed record DocumentoResumenDto(
    long Id,
    string TipoDte,
    int Version,
    string Ambiente,
    string? NumeroControl,
    string? CodigoGeneracion,
    DateOnly FechaEmision,
    string? EmisorNombre,
    string? EmisorNit,
    string? ReceptorNombre,
    string? ReceptorNit,
    decimal TotalPagar,
    decimal MontoTotalOperacion,
    string Estado,
    DateTime CreatedAt,
    string? CondicionPago = null,
    DateOnly? FechaVencimiento = null,
    int? DiasCredito = null,
    decimal? SaldoPendiente = null,
    string? Moneda = null,
    decimal? RetencionAplicada = null,
    long? VentaId = null);

public sealed record DocumentoItemDto(
    int NumItem,
    string? Codigo,
    string Descripcion,
    decimal Cantidad,
    string? UniMedida,
    decimal PrecioUni,
    decimal MontoDescu,
    decimal VentaNoSuj,
    decimal VentaExenta,
    decimal VentaGravada);

public sealed record DocumentoDetalleDto(
    long Id,
    string TipoDte,
    int Version,
    string Ambiente,
    string? NumeroControl,
    string? CodigoGeneracion,
    DateOnly FechaEmision,
    TimeOnly? HoraEmision,
    string EmisorNombre,
    string? EmisorNit,
    string ReceptorNombre,
    string? ReceptorNit,
    decimal TotalPagar,
    decimal MontoTotalOperacion,
    string TotalLetras,
    string Estado,
    DateTime CreatedAt,
    IReadOnlyList<DocumentoItemDto> Items,
    string? CondicionPago = null,
    DateOnly? FechaVencimiento = null,
    int? DiasCredito = null,
    string? SelloRecibido = null,
    string? EstadoFiscal = null,
    int? RevisionFiscal = null,
    string? Observaciones = null,
    long? VentaId = null);

public sealed record DocumentQuery(
    string? TipoDte,
    int? Version,
    DateOnly? FechaDesde,
    DateOnly? FechaHasta,
    string? NumeroControl,
    string? CodigoGeneracion,
    string? Cliente,
    string? CondicionPago = null,
    DateOnly? VencimientoDesde = null,
    DateOnly? VencimientoHasta = null,
    int Page = 1,
    int PageSize = 20,
    bool SoloVentas = false,
    string? EstadoCobro = null,
    bool IncluirResumen = false);

public sealed record PagedResult<T>(IReadOnlyList<T> Items, int Total, int Page, int PageSize);

/// <summary>Página de documentos; el resumen solo viaja cuando se pide.</summary>
public sealed record ListadoDocumentosDto(IReadOnlyList<DocumentoResumenDto> Items, int Total, int Page, int PageSize,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] ResumenCarteraDto? Resumen = null);

/// <summary>Solicitud para saber cuáles códigos de generación ya están almacenados en el servidor.</summary>
public sealed record VerificarExistenciasRequest(string[]? CodigosGeneracion);

/// <summary>Códigos de generación que ya existen en el servidor.</summary>
public sealed record ExistenciasDocumentosDto(IReadOnlyList<string> Existentes);
