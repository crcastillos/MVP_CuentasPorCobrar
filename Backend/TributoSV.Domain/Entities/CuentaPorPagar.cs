namespace TributoSV.Domain.Entities;

public sealed class CuentaPorPagar
{
    public const string PagoPorComprobar = "pago_por_comprobar";
    public const string PendienteConfirmado = "pendiente_confirmado";
    public const string PorConciliar = "por_conciliar";
    public const string SinImporte = "sin_importe";
    public const string ExcluidaPruebas = "excluida_pruebas";

    public long EmpresaId { get; set; }
    public long CompraId { get; set; }
    public Compra Compra { get; set; } = null!;
    public required string Estado { get; set; }
    public string? CondicionDocumentada { get; set; }
    public long? CondicionOperacionId { get; set; }
    public DateOnly? Vencimiento { get; set; }
    public int Revision { get; set; }
}

public sealed class RevisionCuentaPorPagar
{
    public long Id { get; set; }
    public long EmpresaId { get; set; }
    public long CompraId { get; set; }
    public Guid Clave { get; set; }
    public required string Huella { get; set; }
    public required string ActorId { get; set; }
    public DateTime FechaUtc { get; set; }
    public required string Motivo { get; set; }
    public string? Evidencia { get; set; }
    public required string Antes { get; set; }
    public required string Despues { get; set; }
}
