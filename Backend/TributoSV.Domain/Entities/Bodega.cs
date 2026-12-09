namespace TributoSV.Domain.Entities;

public sealed class Bodega
{
    public long Id { get; set; }
    public long EmpresaId { get; set; }
    public required string Codigo { get; set; }
    public required string Nombre { get; set; }
    public bool Activo { get; set; } = true;
}

public sealed class Estante
{
    public long Id { get; set; }
    public long BodegaId { get; set; }
    public Bodega Bodega { get; set; } = null!;
    public required string Codigo { get; set; }
    public string? Nombre { get; set; }
    public bool Activo { get; set; } = true;
}
