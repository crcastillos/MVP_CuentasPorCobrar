using TributoSV.Domain.Enums;

namespace TributoSV.Domain.Entities;

/// <summary>Documento tributario electrónico persistido. Núcleo normalizado + JSON original.</summary>
public class Documento
{
    public long Id { get; set; }

    /// <summary>Propietario (Guid de ASP.NET Core Identity).</summary>
    public string UsuarioId { get; set; } = null!;
    public long? EmpresaId { get; set; }
    public long RevisionFinanciera { get; set; }
    public VentaPresupuesto? VentaPresupuesto { get; set; }


    // --- identificacion (aplanada) ---
    public string TipoDte { get; set; } = null!;
    public int Version { get; set; }
    public string Ambiente { get; set; } = null!;
    public string? NumeroControl { get; set; }
    public string? CodigoGeneracion { get; set; }
    public int? TipoModelo { get; set; }
    public int? TipoOperacion { get; set; }
    public int? TipoContingencia { get; set; }
    public string? MotivoContin { get; set; }
    public DateOnly FechaEmision { get; set; }
    public TimeOnly? HoraEmision { get; set; }
    public string? TipoMoneda { get; set; }

    // --- partes ---
    public long EmisorId { get; set; }
    public Emisor Emisor { get; set; } = null!;
    public long ReceptorId { get; set; }
    public Receptor Receptor { get; set; } = null!;

    // --- resumen (totales) ---
    public decimal? TotalNoSuj { get; set; }
    public decimal? TotalExenta { get; set; }
    public decimal? TotalGravada { get; set; }
    public decimal? SubTotalVentas { get; set; }
    public decimal? DescuNoSuj { get; set; }
    public decimal? DescuExenta { get; set; }
    public decimal? DescuGravada { get; set; }
    public decimal? PorcentajeDescuento { get; set; }
    public decimal? TotalDescu { get; set; }
    public decimal? SubTotal { get; set; }
    public decimal? IvaPerci { get; set; }
    public decimal? IvaRete { get; set; }
    public decimal? IvaPerci1 { get; set; }
    public decimal? IvaRete1 { get; set; }
    public decimal? ReteRenta { get; set; }
    public decimal? TotalIva { get; set; }
    public decimal MontoTotalOperacion { get; set; }
    public decimal? TotalNoGravado { get; set; }
    public decimal TotalPagar { get; set; }
    public decimal? SaldoFavor { get; set; }
    public string TotalLetras { get; set; } = null!;
    public int? CondicionOperacion { get; set; }
    public string? NumPagoElectronico { get; set; }
    public string? CodigoRetencionMH { get; set; }
    public string? Observaciones { get; set; }
    public string? SelloRecibido { get; set; }

    // --- secciones variables (JSONB, texto JSON) ---
    public string? ExtensionJson { get; set; }
    public string? ApendiceJson { get; set; }
    public string? OtrosDocumentosJson { get; set; }
    public string? VentaTerceroJson { get; set; }

    // --- original e integridad ---
    public string? JsonOriginal { get; set; }
    public string? HashSha256 { get; set; }

    public EstadoDocumento Estado { get; set; } = EstadoDocumento.Validado;
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }

    // --- condición de pago administrativa (1:1; puede ser nula en documentos históricos) ---
    public DocumentoCondicionPago? CondicionPago { get; set; }

    // --- colecciones ---
    public List<DocumentoItem> Items { get; set; } = [];
    public List<DocumentoTributo> Tributos { get; set; } = [];
    public List<DocumentoPago> Pagos { get; set; } = [];
    public List<DocumentoRelacionado> Relacionados { get; set; } = [];
}
