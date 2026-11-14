namespace TributoSV.Application.Documents;

public interface IDocumentService
{
    Task<DocumentoDetalleDto> IngestAsync(string rawJson, string usuarioId, CancellationToken cancellationToken = default);
    Task<PagedResult<DocumentoResumenDto>> ListAsync(string usuarioId, DocumentQuery query, CancellationToken cancellationToken = default);
    Task<DocumentoDetalleDto> GetAsync(long id, string usuarioId, CancellationToken cancellationToken = default);
    Task<string> GetJsonAsync(long id, string usuarioId, CancellationToken cancellationToken = default);
    Task DeleteAsync(long id, string usuarioId, CancellationToken cancellationToken = default);
}
