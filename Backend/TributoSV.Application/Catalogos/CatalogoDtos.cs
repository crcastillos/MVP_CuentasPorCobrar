namespace TributoSV.Application.Catalogos;

public sealed record CatalogoItemDto(string Codigo, string Nombre, bool Activo, string? Departamento = null);

public sealed record ImportarCatalogoRequest(
    string Nombre,
    string? Fuente,
    string? VersionFuente,
    IReadOnlyList<CatalogoItemDto> Items);
