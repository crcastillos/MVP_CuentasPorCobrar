using FluentValidation;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using TributoSV.Api.Extensions;
using TributoSV.Application.Common.Interfaces;
using TributoSV.Infrastructure.Identity;
using TributoSV.Application.Documents;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using TributoSV.Domain.Exceptions;

namespace TributoSV.Api.Controllers;

[ApiController]
[Route("api/dte")]
[Authorize(Policy = RequisitoAccesoCuenta.Cartera)]
public class DocumentosController : ControllerBase
{
    private const long MaxRequestBytes = 8 * 1024 * 1024;

    private readonly IDocumentService _documentService;
    private readonly ICurrentUserService _currentUser;
    private readonly IValidator<CrearDocumentoRequest> _crearValidator;
    private readonly IValidator<AsignarCondicionPagoRequest> _asignarValidator;
    private readonly IValidator<ActualizarVencimientoRequest> _vencimientoValidator;

    public DocumentosController(
        IDocumentService documentService,
        ICurrentUserService currentUser,
        IValidator<CrearDocumentoRequest> crearValidator,
        IValidator<AsignarCondicionPagoRequest> asignarValidator,
        IValidator<ActualizarVencimientoRequest> vencimientoValidator)
    {
        _documentService = documentService;
        _currentUser = currentUser;
        _crearValidator = crearValidator;
        _asignarValidator = asignarValidator;
        _vencimientoValidator = vencimientoValidator;
    }

    [HttpPost]
    [RequestSizeLimit(MaxRequestBytes)]
    public async Task<ActionResult<DocumentoDetalleDto>> Create(
        [FromBody] CrearDocumentoRequest request,
        [FromServices] TributoSV.Infrastructure.Persistence.AppDbContext db,
        CancellationToken ct)
    {
        await _crearValidator.ValidateOrThrowAsync(request);

        var usuarioId = _currentUser.UserId ?? throw new UnauthorizedAccessException("No autenticado.");
        if (db.EmpresaCarteraId is not { } empresa)
        {
            var legado = await IngestarSinDuplicados(request, usuarioId, ct);
            return Created($"/api/dte/{legado.Id}", legado);
        }

        await using var tx = await db.IniciarTransaccionAsync(ct);
        await RecepcionCompra.BloquearAsync(db, $"facturacion:empresa:{empresa}", ct);
        var dto = await IngestarSinDuplicados(request, usuarioId, ct);
        await tx.CommitAsync(ct);

        return Created($"/api/dte/{dto.Id}", dto);
    }

    private async Task<DocumentoDetalleDto> IngestarSinDuplicados(CrearDocumentoRequest request, string usuarioId, CancellationToken ct)
    {
        try { return await _documentService.IngestAsync(request, usuarioId, ct); }
        catch (DbUpdateException e) when (e.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation } pg
            && pg.ConstraintName is "ux_documentos_codigo_normalizado_empresa" or "ux_documentos_codigo_normalizado_legado")
        { throw new DuplicateDteException("Este código de generación ya está registrado. Consulta el documento existente."); }
    }

    [HttpGet]
    public async Task<ActionResult<ListadoDocumentosDto>> List(
        [FromQuery] string? tipoDte,
        [FromQuery] int? version,
        [FromQuery] DateOnly? fechaDesde,
        [FromQuery] DateOnly? fechaHasta,
        [FromQuery] string? numeroControl,
        [FromQuery] string? codigoGeneracion,
        [FromQuery] string? cliente,
        [FromQuery] string? condicionPago,
        [FromQuery] DateOnly? vencimientoDesde,
        [FromQuery] DateOnly? vencimientoHasta,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        [FromQuery] bool soloVentas = false,
        [FromQuery] string? estadoCobro = null,
        [FromQuery] bool incluirResumen = false,
        CancellationToken ct = default)
    {
        var query = new DocumentQuery(
            TipoDte: tipoDte,
            Version: version,
            FechaDesde: fechaDesde,
            FechaHasta: fechaHasta,
            NumeroControl: numeroControl,
            CodigoGeneracion: codigoGeneracion,
            Cliente: cliente,
            CondicionPago: condicionPago,
            VencimientoDesde: vencimientoDesde,
            VencimientoHasta: vencimientoHasta,
            Page: page,
            PageSize: pageSize,
            SoloVentas: soloVentas,
            EstadoCobro: estadoCobro,
            IncluirResumen: incluirResumen);

        var usuarioId = _currentUser.UserId ?? throw new UnauthorizedAccessException("No autenticado.");

        return Ok(await _documentService.ListAsync(usuarioId, query, ct));
    }

    [HttpPost("existencias")]
    public async Task<ActionResult<ExistenciasDocumentosDto>> Existencias(
        [FromBody] VerificarExistenciasRequest request,
        CancellationToken ct)
    {
        var existentes = await _documentService.ExistentesAsync(
            request.CodigosGeneracion ?? Array.Empty<string>(),
            _currentUser.UserId ?? throw new UnauthorizedAccessException("No autenticado."), ct);
        return Ok(new ExistenciasDocumentosDto(existentes));
    }

    [HttpGet("{id:long}")]
    public async Task<ActionResult<DocumentoDetalleDto>> Get(long id, CancellationToken ct)
    {
        var usuarioId = _currentUser.UserId ?? throw new UnauthorizedAccessException("No autenticado.");
        return Ok(await _documentService.GetAsync(id, usuarioId, ct));
    }

    [HttpGet("{id:long}/json")]
    public async Task<IActionResult> GetJson(long id, CancellationToken ct)
    {
        var usuarioId = _currentUser.UserId ?? throw new UnauthorizedAccessException("No autenticado.");
        var json = await _documentService.GetJsonAsync(id, usuarioId, ct);
        return Content(json, "application/json");
    }

    [HttpPost("{id:long}/condicion-pago")]
    public async Task<ActionResult<CondicionPagoDto>> AsignarCondicionPago(
        long id,
        [FromBody] AsignarCondicionPagoRequest request,
        CancellationToken ct)
    {
        await _asignarValidator.ValidateOrThrowAsync(request);

        var usuarioId = _currentUser.UserId ?? throw new UnauthorizedAccessException("No autenticado.");
        return Ok(await _documentService.AsignarCondicionPagoAsync(id, request, usuarioId, ct));
    }

    [HttpPut("{id:long}/condicion-pago")]
    public async Task<ActionResult<CondicionPagoDto>> ActualizarVencimiento(
        long id,
        [FromBody] ActualizarVencimientoRequest request,
        CancellationToken ct)
    {
        await _vencimientoValidator.ValidateOrThrowAsync(request);

        var usuarioId = _currentUser.UserId ?? throw new UnauthorizedAccessException("No autenticado.");
        return Ok(await _documentService.ActualizarVencimientoAsync(id, request, usuarioId, ct));
    }

    [HttpDelete("{id:long}")]
    public async Task<IActionResult> Delete(long id, CancellationToken ct)
    {
        var usuarioId = _currentUser.UserId ?? throw new UnauthorizedAccessException("No autenticado.");
        await _documentService.DeleteAsync(id, usuarioId, ct);
        return NoContent();
    }
}
