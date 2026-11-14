namespace TributoSV.Application.Documents;

public sealed record DocumentoResumenDto(
    long Id,
    string TipoDte,
    int Version,
    string Ambiente,
    string NumeroControl,
    string CodigoGeneracion,
    DateOnly FechaEmision,
    string? EmisorNombre,
    string? EmisorNit,
    string? ReceptorNombre,
    string? ReceptorNit,
    decimal TotalPagar,
    decimal MontoTotalOperacion,
    string Estado,
    DateTime CreatedAt);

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
    string NumeroControl,
    string CodigoGeneracion,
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
    IReadOnlyList<DocumentoItemDto> Items);

public sealed record DocumentQuery(
    string? TipoDte,
    int? Version,
    DateOnly? FechaDesde,
    DateOnly? FechaHasta,
    string? NumeroControl,
    string? CodigoGeneracion,
    string? Cliente,
    int Page = 1,
    int PageSize = 20);

public sealed record PagedResult<T>(IReadOnlyList<T> Items, int Total, int Page, int PageSize);
