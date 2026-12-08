namespace TributoSV.Domain.Entities;

/// <summary>Contrato común de las entidades de catálogo (permite seed e importación genéricos).</summary>
public interface ICatalogo
{
    long Id { get; set; }
    string Codigo { get; set; }
    string Nombre { get; set; }
    bool Activo { get; set; }
    string? Fuente { get; set; }
    string? VersionFuente { get; set; }
    DateOnly? VigenciaDesde { get; set; }
    DateOnly? VigenciaHasta { get; set; }
    DateTime CreatedAt { get; set; }
    DateTime UpdatedAt { get; set; }
}

// Catálogos oficiales del MH. Entidades independientes (una tabla por catálogo).
// Por simplicidad de MVP no se usa herencia EF; cada catálogo repite las columnas de control.

public class Departamento : ICatalogo
{
    public long Id { get; set; }
    public string Codigo { get; set; } = null!;
    public string Nombre { get; set; } = null!;
    public bool Activo { get; set; } = true;
    public string? Fuente { get; set; }
    public string? VersionFuente { get; set; }
    public DateOnly? VigenciaDesde { get; set; }
    public DateOnly? VigenciaHasta { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public class Municipio : ICatalogoTerritorial
{
    public long Id { get; set; }
    public string Codigo { get; set; } = null!;
    public string Nombre { get; set; } = null!;
    public string Departamento { get; set; } = null!;
    public bool Activo { get; set; } = true;
    public string? Fuente { get; set; }
    public string? VersionFuente { get; set; }
    public DateOnly? VigenciaDesde { get; set; }
    public DateOnly? VigenciaHasta { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public class Distrito : ICatalogoTerritorial
{
    public long Id { get; set; }
    public string Codigo { get; set; } = null!;
    public string Nombre { get; set; } = null!;
    public string Departamento { get; set; } = null!;
    public bool Activo { get; set; } = true;
    public string? Fuente { get; set; }
    public string? VersionFuente { get; set; }
    public DateOnly? VigenciaDesde { get; set; }
    public DateOnly? VigenciaHasta { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public class UnidadMedida : ICatalogo
{
    public long Id { get; set; }
    public string Codigo { get; set; } = null!;
    public string Nombre { get; set; } = null!;
    public bool Activo { get; set; } = true;
    public string? Fuente { get; set; }
    public string? VersionFuente { get; set; }
    public DateOnly? VigenciaDesde { get; set; }
    public DateOnly? VigenciaHasta { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public class TipoItem : ICatalogo
{
    public long Id { get; set; }
    public string Codigo { get; set; } = null!;
    public string Nombre { get; set; } = null!;
    public bool Activo { get; set; } = true;
    public string? Fuente { get; set; }
    public string? VersionFuente { get; set; }
    public DateOnly? VigenciaDesde { get; set; }
    public DateOnly? VigenciaHasta { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public class CondicionOperacion : ICatalogo
{
    public long Id { get; set; }
    public string Codigo { get; set; } = null!;
    public string Nombre { get; set; } = null!;
    public bool Activo { get; set; } = true;
    public string? Fuente { get; set; }
    public string? VersionFuente { get; set; }
    public DateOnly? VigenciaDesde { get; set; }
    public DateOnly? VigenciaHasta { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public class TipoDocumento : ICatalogo
{
    public long Id { get; set; }
    public string Codigo { get; set; } = null!;
    public string Nombre { get; set; } = null!;
    public bool Activo { get; set; } = true;
    public string? Fuente { get; set; }
    public string? VersionFuente { get; set; }
    public DateOnly? VigenciaDesde { get; set; }
    public DateOnly? VigenciaHasta { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public class Tributo : ICatalogo
{
    public long Id { get; set; }
    public string Codigo { get; set; } = null!;
    public string Nombre { get; set; } = null!;
    public bool Activo { get; set; } = true;
    public string? Fuente { get; set; }
    public string? VersionFuente { get; set; }
    public DateOnly? VigenciaDesde { get; set; }
    public DateOnly? VigenciaHasta { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public class TipoDocumentoIdentificacion : ICatalogo
{
    public long Id { get; set; }
    public string Codigo { get; set; } = null!;
    public string Nombre { get; set; } = null!;
    public bool Activo { get; set; } = true;
    public string? Fuente { get; set; }
    public string? VersionFuente { get; set; }
    public DateOnly? VigenciaDesde { get; set; }
    public DateOnly? VigenciaHasta { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public class TipoEstablecimiento : ICatalogo
{
    public long Id { get; set; }
    public string Codigo { get; set; } = null!;
    public string Nombre { get; set; } = null!;
    public bool Activo { get; set; } = true;
    public string? Fuente { get; set; }
    public string? VersionFuente { get; set; }
    public DateOnly? VigenciaDesde { get; set; }
    public DateOnly? VigenciaHasta { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public class FormaPago : ICatalogo
{
    public long Id { get; set; }
    public string Codigo { get; set; } = null!;
    public string Nombre { get; set; } = null!;
    public bool Activo { get; set; } = true;
    public string? Fuente { get; set; }
    public string? VersionFuente { get; set; }
    public DateOnly? VigenciaDesde { get; set; }
    public DateOnly? VigenciaHasta { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public class ActividadEconomica : ICatalogo
{
    public long Id { get; set; }
    public string Codigo { get; set; } = null!;
    public string Nombre { get; set; } = null!;
    public bool Activo { get; set; } = true;
    public string? Fuente { get; set; }
    public string? VersionFuente { get; set; }
    public DateOnly? VigenciaDesde { get; set; }
    public DateOnly? VigenciaHasta { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}

/// <summary>Registro de auditoría de una importación de catálogos.</summary>
public class CatalogoImportacion
{
    public long Id { get; set; }
    public string Catalogo { get; set; } = null!;
    public string? Fuente { get; set; }
    public string? VersionFuente { get; set; }
    public int FilasNuevas { get; set; }
    public int FilasModificadas { get; set; }
    public int FilasInactivas { get; set; }
    public string? EjecutadoPor { get; set; }
    public DateTime EjecutadoEn { get; set; }
}
