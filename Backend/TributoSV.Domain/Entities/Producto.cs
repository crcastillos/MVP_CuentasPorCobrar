namespace TributoSV.Domain.Entities;

public sealed class Producto
{
    public long Id { get; set; }
    public long EmpresaId { get; set; }
    public required string Codigo { get; set; }
    public required string Nombre { get; set; }
    public required string TipoItemCodigo { get; set; }
    public TipoItem TipoItem { get; set; } = null!;
    public string? UnidadCodigo { get; set; }
    public UnidadMedida? Unidad { get; set; }
    public bool UnidadBloqueada { get; set; }
    public string? TipoControlInventario { get; set; }
}
