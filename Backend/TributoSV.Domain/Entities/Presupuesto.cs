namespace TributoSV.Domain.Entities;

public sealed class Presupuesto
{
    public const string Borrador = "borrador";
    public const string EnRevision = "enRevision";
    public const string Observado = "observado";
    public const string Aprobado = "aprobado";
    public const string Rechazado = "rechazado";

    public long Id { get; set; }
    public long EmpresaId { get; set; }
    public long ClienteId { get; set; }
    public Cliente Cliente { get; set; } = null!;
    public string Tipo { get; set; } = null!;
    public DateOnly? ValidoHasta { get; set; }
    public string Comentarios { get; set; } = "[]";
    public decimal Subtotal { get; set; }
    public decimal Iva { get; set; }
    public Guid ClaveCreacion { get; set; }
    public string HuellaCreacion { get; set; } = null!;
    public Guid Revision { get; set; }
    public Guid GrupoVersion { get; set; }
    public int NumeroVersion { get; set; } = 1;
    public long? NumeroComercial { get; set; }
    public string Estado { get; set; } = Borrador;
    public string? NombreClienteRevisado { get; set; }
    public string CreadoPor { get; set; } = null!;
    public string ActualizadoPor { get; set; } = null!;
    public DateTime CreadoEn { get; set; }
    public DateTime ActualizadoEn { get; set; }
    public List<LineaPresupuesto> Lineas { get; set; } = [];
}

public sealed class SeriePresupuesto
{
    public long EmpresaId { get; set; }
    public long SiguienteNumero { get; set; }
}

public sealed class EventoPresupuesto
{
    public long Id { get; set; }
    public long EmpresaId { get; set; }
    public long PresupuestoId { get; set; }
    public Presupuesto Presupuesto { get; set; } = null!;
    public long? ResultadoId { get; set; }
    public Guid Clave { get; set; }
    public string Accion { get; set; } = null!;
    public string ActorId { get; set; } = null!;
    public DateTime Fecha { get; set; }
    public string? Texto { get; set; }
}

public sealed class LineaPresupuesto
{
    public long Id { get; set; }
    public long PresupuestoId { get; set; }
    public long EmpresaId { get; set; }
    public int Posicion { get; set; }
    public long? ProductoId { get; set; }
    public string? Codigo { get; set; }
    public string? Nombre { get; set; }
    public string? TipoItemCodigo { get; set; }
    public string? UnidadCodigo { get; set; }
    public UnidadMedida? Unidad { get; set; }
    public decimal? Cantidad { get; set; }
    public decimal? PrecioUnitario { get; set; }
    public string Comentario { get; set; } = "";
    public decimal Subtotal { get; set; }
    public decimal Iva { get; set; }
}
