namespace TributoSV.Domain.Entities;

/// <summary>Efecto financiero explícito de un retorno acreditado; nunca es un cobro.</summary>
public sealed class AjusteRetorno
{
    public long Id { get; set; }
    public long EmpresaId { get; set; }
    public long DocumentoId { get; set; }
    public long RespaldoId { get; set; }
    public decimal Importe { get; set; }
    public decimal ExcedenteInicial { get; set; }
    public required string Estado { get; set; }
    public required string Evidencia { get; set; }
    public required string ActorId { get; set; }
    public DateTime RegistradoEnUtc { get; set; }
}
