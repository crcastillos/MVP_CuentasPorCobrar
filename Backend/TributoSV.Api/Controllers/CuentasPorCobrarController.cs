using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using TributoSV.Application.Common.Interfaces;
using TributoSV.Infrastructure.Identity;
using TributoSV.Application.Documents;

namespace TributoSV.Api.Controllers;

[ApiController]
[Authorize(Policy = RequisitoAccesoCuenta.Cartera)]
[Route("api/dte/{id:long}")]
public sealed class CuentasPorCobrarController(CuentasPorCobrarService service, ICurrentUserService usuario) : ControllerBase
{
    private string UsuarioId => usuario.UserId ?? throw new UnauthorizedAccessException("No autenticado.");

    [HttpGet("cobros/resumen")]
    public Task<ResumenFinancieroDto> Resumen(long id, CancellationToken ct)
        => service.ResumenAsync(id, UsuarioId, ct);

    [HttpGet("cobros")]
    public Task<PagedResult<CobroDto>> Cobros(long id, int page = 1, int pageSize = 10, CancellationToken ct = default, string? buscar = null, string? estado = null)
        => service.CobrosAsync(id, UsuarioId, page, pageSize, ct, buscar, estado);

    [HttpPost("cobros")]
    public Task<ResultadoFinancieroDto> CrearCobro(long id, GuardarCobroRequest request, CancellationToken ct)
        => service.GuardarCobroAsync(id, null, UsuarioId, request, ct);

    [HttpPost("cobros/anticipo")]
    public Task<ResultadoFinancieroDto> AplicarAnticipo(long id, AplicarAnticipoRequest request, CancellationToken ct)
        => service.AplicarAnticipoAsync(id, UsuarioId, request, ct);

    [HttpPost("ajustes-retorno")]
    public Task<ResultadoFinancieroDto> AjustarRetorno(long id, AjustarRetornoRequest request, CancellationToken ct)
        => service.AjustarRetornoAsync(id, UsuarioId, request, ct);

    [HttpGet("ajustes-retorno")]
    public Task<IReadOnlyList<AjusteRetornoDto>> AjustesRetorno(long id, CancellationToken ct)
        => service.AjustesRetornoAsync(id, UsuarioId, ct);

    [HttpPost("cobros/anticipo/retiro")]
    public Task<ResultadoFinancieroDto> RetirarAnticipo(long id, RetirarAnticipoRequest request, CancellationToken ct)
        => service.RetirarAnticipoAsync(id, UsuarioId, request, false, ct);

    [HttpPost("cobros/anticipo/vinculo-historico")]
    public Task<ResultadoFinancieroDto> VincularAnticipoHistorico(long id, VincularAnticipoHistoricoRequest request, CancellationToken ct)
        => service.VincularAnticipoHistoricoAsync(id, UsuarioId, request, ct);

    [HttpPost("cobros/anticipo/correccion-vinculo")]
    public Task<ResultadoFinancieroDto> CorregirVinculoAnticipo(long id, RetirarAnticipoRequest request, CancellationToken ct)
        => service.RetirarAnticipoAsync(id, UsuarioId, request, true, ct);

    [HttpPut("cobros/{cobroId:long}")]
    public Task<ResultadoFinancieroDto> EditarCobro(long id, long cobroId, GuardarCobroRequest request, CancellationToken ct)
        => service.GuardarCobroAsync(id, cobroId, UsuarioId, request, ct);

    [HttpPost("cobros/{cobroId:long}/anulacion")]
    public Task<ResultadoFinancieroDto> AnularCobro(long id, long cobroId, AnularCobroRequest request, CancellationToken ct)
        => service.AnularCobroAsync(id, cobroId, UsuarioId, request, ct);

    [HttpGet("retencion")]
    public Task<RetencionConsultaDto> Retencion(long id, CancellationToken ct)
        => service.RetencionAsync(id, UsuarioId, null, ct);

    [HttpPost("retencion/previsualizacion")]
    public Task<RetencionConsultaDto> Previsualizar(long id, PrevisualizarRetencionRequest request, CancellationToken ct)
        => service.RetencionAsync(id, UsuarioId, request.ItemIds, ct);

    [HttpPost("retencion")]
    public Task<ResultadoFinancieroDto> RegistrarRetencion(long id, MutacionRetencionRequest request, CancellationToken ct)
        => service.RegistrarRetencionAsync(id, UsuarioId, request, ct);

    [HttpPut("retencion")]
    public Task<ResultadoFinancieroDto> CorregirRetencion(long id, MutacionRetencionRequest request, CancellationToken ct)
        => service.CorregirRetencionAsync(id, UsuarioId, request, ct);

    [HttpGet("notas-credito")]
    public Task<PagedResult<NotaCreditoDto>> Notas(long id, int page = 1, int pageSize = 10, CancellationToken ct = default, string? buscar = null, string? estado = null)
        => service.NotasAsync(id, UsuarioId, page, pageSize, ct, buscar, estado);

    [HttpGet("aplicacion")]
    public Task<NotaCreditoDto> Aplicacion(long id, CancellationToken ct)
        => service.NotaAsync(id, UsuarioId, ct);

    [HttpPut("aplicacion")]
    public Task<ResultadoFinancieroDto> CambiarAplicacion(long id, MutacionNotaRequest request, CancellationToken ct)
        => service.MutarNotaAsync(id, UsuarioId, request, ct);

    [HttpGet("auditoria-financiera")]
    public Task<PagedResult<AuditoriaFinancieraDto>> Historial(long id, int page = 1, int pageSize = 10, CancellationToken ct = default, string? buscar = null, string? estado = null)
        => service.HistorialAsync(id, UsuarioId, page, pageSize, ct, buscar, estado);
}
