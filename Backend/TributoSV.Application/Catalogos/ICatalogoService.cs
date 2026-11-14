namespace TributoSV.Application.Catalogos;

public interface ICatalogoService
{
    Task<IReadOnlyList<string>> ListarNombresAsync(CancellationToken cancellationToken = default);
    Task<IReadOnlyList<CatalogoItemDto>> ListarAsync(string nombre, CancellationToken cancellationToken = default);
    Task ImportarAsync(ImportarCatalogoRequest request, string ejecutadoPor, CancellationToken cancellationToken = default);
}
