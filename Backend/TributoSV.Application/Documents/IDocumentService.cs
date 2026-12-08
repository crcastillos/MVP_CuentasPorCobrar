namespace TributoSV.Application.Documents;

public interface IDocumentService
{
    Task<DocumentoDetalleDto> IngestAsync(
        CrearDocumentoRequest request,
        string usuarioId,
        CancellationToken cancellationToken = default);
    Task<PagedResult<DocumentoResumenDto>> ListAsync(
        string usuarioId,
        DocumentQuery query,
        CancellationToken cancellationToken = default);
    Task<IReadOnlyList<string>> ExistentesAsync(
        IReadOnlyList<string> codigosGeneracion,
        string usuarioId,
        CancellationToken cancellationToken = default);
    Task<DocumentoDetalleDto> GetAsync(long id, string usuarioId, CancellationToken cancellationToken = default);
    Task<string> GetJsonAsync(long id, string usuarioId, CancellationToken cancellationToken = default);
    Task<CondicionPagoDto> AsignarCondicionPagoAsync(
        long id,
        AsignarCondicionPagoRequest request,
        string usuarioId,
        CancellationToken cancellationToken = default);
    Task<CondicionPagoDto> ActualizarVencimientoAsync(
        long id,
        ActualizarVencimientoRequest request,
        string usuarioId,
        CancellationToken cancellationToken = default);
    Task DeleteAsync(long id, string usuarioId, CancellationToken cancellationToken = default);
}
