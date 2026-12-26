namespace TributoSV.Domain.Entities;

public sealed class PagoProveedor
{
    public long Id { get; set; }
    public long EmpresaId { get; set; }
    public long ProveedorId { get; set; }
    public Proveedor Proveedor { get; set; } = null!;
    public string Moneda { get; set; } = null!;
    public decimal Importe { get; set; }
    public DateOnly FechaPago { get; set; }
    public DateTime? FechaHoraUtc { get; set; }
    public string? ZonaHoraria { get; set; }
    public long FormaPagoId { get; set; }
    public FormaPago FormaPago { get; set; } = null!;
    public long? InstitucionBancariaId { get; set; }
    public InstitucionBancaria? InstitucionBancaria { get; set; }
    public string? CuentaOrigen { get; set; }
    public string? Referencia { get; set; }
    public string? ReferenciaNormalizada { get; set; }
    public string? Evidencia { get; set; }
    public string? EvidenciaNormalizada { get; set; }
    public string? IdentificadorMovimiento { get; set; }
    public string? MovimientoNormalizado { get; set; }
    public string? ComentarioReferenciaCompartida { get; set; }
    public string? OtroMedio { get; set; }
    public string? Comentario { get; set; }
    public int Revision { get; set; }
    public DateTime? AnuladoEnUtc { get; set; }
    public List<AplicacionPagoProveedor> Aplicaciones { get; set; } = [];
}

public sealed class AplicacionPagoProveedor
{
    public long EmpresaId { get; set; }
    public long PagoId { get; set; }
    public PagoProveedor Pago { get; set; } = null!;
    public long CompraId { get; set; }
    public CuentaPorPagar Cuenta { get; set; } = null!;
    public decimal Importe { get; set; }
}

public sealed class EventoPagoProveedor
{
    public long Id { get; set; }
    public long EmpresaId { get; set; }
    public long PagoId { get; set; }
    public PagoProveedor Pago { get; set; } = null!;
    public Guid Clave { get; set; }
    public string Huella { get; set; } = null!;
    public string ActorId { get; set; } = null!;
    public DateTime FechaUtc { get; set; }
    public string Accion { get; set; } = null!;
    public string? Motivo { get; set; }
    public string? Antes { get; set; }
    public string Despues { get; set; } = null!;
}
