namespace TributoSV.Domain.Entities;

public sealed class CobroDocumento
{
    public long Id { get; set; }
    public long DocumentoId { get; set; }
    public long? AnticipoId { get; set; }
    public long FormaPagoId { get; set; }
    public FormaPago FormaPago { get; set; } = null!;
    public long? InstitucionBancariaId { get; set; }
    public InstitucionBancaria? InstitucionBancaria { get; set; }
    /// <summary>Cuenta de la que proviene el cobro; obligatoria para transferencias.</summary>
    public string? CuentaOrigen { get; set; }
    public decimal Importe { get; set; }
    public DateTime FechaUtc { get; set; }
    public short DesfaseMinutos { get; set; }
    public string ZonaHoraria { get; set; } = null!;
    public string? Referencia { get; set; }
    public string? OtroMedio { get; set; }
    public string? Comentario { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public string CreadoPor { get; set; } = null!;
    public string ActualizadoPor { get; set; } = null!;
    public DateTime? AnuladoEn { get; set; }
    public string? AnuladoPor { get; set; }
    public string? MotivoAnulacion { get; set; }
}

public sealed class InstitucionBancaria
{
    public long Id { get; set; }
    public string Nombre { get; set; } = null!;
    public string NombreNormalizado { get; set; } = null!;
    public bool Activo { get; set; } = true;
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public string CreadoPor { get; set; } = null!;
    public string ActualizadoPor { get; set; } = null!;
}

public sealed class RetencionDocumento
{
    public long Id { get; set; }
    public long DocumentoId { get; set; }
    public bool Vigente { get; set; }
    public List<RetencionDocumentoItem> Items { get; set; } = [];
}

public sealed class RetencionDocumentoItem
{
    public long RetencionDocumentoId { get; set; }
    public long DocumentoId { get; set; }
    public long DocumentoItemId { get; set; }
    public decimal Base { get; set; }
    public decimal Tasa { get; set; }
    public decimal Importe { get; set; }
}

public sealed class AplicacionNotaCredito
{
    public long Id { get; set; }
    public long NotaId { get; set; }
    public long DocumentoId { get; set; }
    public decimal Importe { get; set; }
    public string Moneda { get; set; } = null!;
    public DateTime AplicadaEn { get; set; }
    public string AplicadaPor { get; set; } = null!;
    public DateTime? RetiradaEn { get; set; }
    public string? RetiradaPor { get; set; }
    public string? MotivoRetiro { get; set; }
}

public sealed class AuditoriaFinanciera
{
    public long Id { get; set; }
    public long DocumentoId { get; set; }
    public long? NotaId { get; set; }
    public long? CobroId { get; set; }
    public long Revision { get; set; }
    public Guid Clave { get; set; }
    public string Huella { get; set; } = null!;
    public string Operacion { get; set; } = null!;
    public string UsuarioId { get; set; } = null!;
    public DateTime FechaUtc { get; set; }
    public string? Motivo { get; set; }
    public string? AntesJson { get; set; }
    public string? DespuesJson { get; set; }
    public string ResultadoJson { get; set; } = null!;
}
