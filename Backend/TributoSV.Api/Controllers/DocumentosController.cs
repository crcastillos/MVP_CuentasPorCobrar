using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using TributoSV.Application.Common.Interfaces;
using TributoSV.Application.Documents;

namespace TributoSV.Api.Controllers;

[ApiController]
[Route("api/dte")]
[Authorize]
public class DocumentosController : ControllerBase
{
    private const int MaxBytes = 6 * 1024 * 1024;

    private readonly IDocumentService _documentService;
    private readonly ICurrentUserService _currentUser;

    public DocumentosController(IDocumentService documentService, ICurrentUserService currentUser)
    {
        _documentService = documentService;
        _currentUser = currentUser;
    }

    [HttpPost]
    public async Task<ActionResult<DocumentoDetalleDto>> Create(CancellationToken ct)
    {
        if (Request.ContentLength is long length && length > MaxBytes)
        {
            return BadRequest(new { title = "El archivo supera el tamaño máximo admitido (6 MB)." });
        }

        using var reader = new StreamReader(Request.Body);
        var raw = await reader.ReadToEndAsync(ct);

        var usuarioId = _currentUser.UserId ?? throw new UnauthorizedAccessException("No autenticado.");
        var dto = await _documentService.IngestAsync(raw, usuarioId, ct);

        return Created($"/api/dte/{dto.Id}", dto);
    }

    [HttpGet]
    public async Task<ActionResult<PagedResult<DocumentoResumenDto>>> List(
        [FromQuery] string? tipoDte,
        [FromQuery] int? version,
        [FromQuery] DateOnly? fechaDesde,
        [FromQuery] DateOnly? fechaHasta,
        [FromQuery] string? numeroControl,
        [FromQuery] string? codigoGeneracion,
        [FromQuery] string? cliente,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken ct = default)
    {
        var query = new DocumentQuery(tipoDte, version, fechaDesde, fechaHasta, numeroControl, codigoGeneracion, cliente, page, pageSize);
        var usuarioId = _currentUser.UserId ?? throw new UnauthorizedAccessException("No autenticado.");

        return Ok(await _documentService.ListAsync(usuarioId, query, ct));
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

    [HttpDelete("{id:long}")]
    public async Task<IActionResult> Delete(long id, CancellationToken ct)
    {
        var usuarioId = _currentUser.UserId ?? throw new UnauthorizedAccessException("No autenticado.");
        await _documentService.DeleteAsync(id, usuarioId, ct);
        return NoContent();
    }
}
