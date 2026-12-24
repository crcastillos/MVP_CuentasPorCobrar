namespace TributoSV.Domain.Entities;

public sealed class AnticipoPresupuesto
{
    public long Id { get; set; }
    public long EmpresaId { get; set; }
    public Guid GrupoVersion { get; set; }
    public long PresupuestoId { get; set; }
    public Presupuesto Presupuesto { get; set; } = null!;
    public long ClienteId { get; set; }
    public Guid Clave { get; set; }
    public Guid Revision { get; set; } = Guid.NewGuid();
    public required string Huella { get; set; }
    public decimal Importe { get; set; }
    public required string Moneda { get; set; }
    public DateOnly FechaPago { get; set; }
    public long FormaPagoId { get; set; }
    public FormaPago FormaPago { get; set; } = null!;
    public long? InstitucionBancariaId { get; set; }
    public InstitucionBancaria? InstitucionBancaria { get; set; }
    public string? CuentaOrigen { get; set; }
    public string? OtroMedio { get; set; }
    public required string Referencia { get; set; }
    public required string ReferenciaNormalizada { get; set; }
    public required string AmbitoReferencia { get; set; }
    public string? ComentarioReferenciaCompartida { get; set; }
    public required string ConfirmadoPor { get; set; }
    public DateTime ConfirmadoEnUtc { get; set; }
}

public sealed class EdicionAnticipoPresupuesto
{
    public long Id { get; set; }
    public long EmpresaId { get; set; }
    public long AnticipoId { get; set; }
    public Guid Clave { get; set; }
    public required string Huella { get; set; }
    public required string ActorId { get; set; }
    public DateTime FechaUtc { get; set; }
    public required string Motivo { get; set; }
    public required string Antes { get; set; }
    public required string Despues { get; set; }
}
