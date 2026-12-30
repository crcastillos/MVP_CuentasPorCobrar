using System.Globalization;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TributoSV.Application.Common.Interfaces;
using TributoSV.Domain.Entities;
using TributoSV.Infrastructure.Identity;
using TributoSV.Infrastructure.Persistence;

namespace TributoSV.Api.Controllers;

[ApiController]
[Route("api/dte")]
[Authorize(Policy = RequisitoAccesoCuenta.Cartera)]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class RespaldosDevolucionController(AppDbContext db, AccesoCuenta acceso, ICurrentUserService usuario) : ControllerBase
{
    [HttpGet("{documentoId:long}/respaldos-devolucion")]
    public async Task<IActionResult> Consultar(long documentoId, CancellationToken ct)
    {
        var cuenta = await acceso.ConsultarAsync(ct);
        if (cuenta?.Empresa is null || !cuenta.CarteraEmpresa || usuario.UserId is null) return Forbid();
        var empresa = cuenta.Empresa.Id;
        await using var tx = await db.IniciarTransaccionAsync(ct, System.Data.IsolationLevel.RepeatableRead);
        if (!await db.Documentos.AsNoTracking().AnyAsync(x => x.Id == documentoId && x.EmpresaId == empresa, ct))
            return NotFound();
        var respaldos = await db.Set<RespaldoFiscalDevolucion>().AsNoTracking()
            .Where(x => x.EmpresaId == empresa && x.Coberturas.Any(c => c.Activa && c.DocumentoOriginalId == documentoId))
            .OrderByDescending(x => x.Fecha).ThenByDescending(x => x.Id)
            .Select(x => new
            {
                x.Id, x.Tipo, x.CodigoGeneracion, x.NumeroControl, x.Fecha, x.DocumentoId,
                coberturas = x.Coberturas.Where(c => c.Activa && c.DocumentoOriginalId == documentoId)
                    .OrderBy(c => c.DevolucionId).ThenBy(c => c.Id)
                    .Select(c => new { c.DevolucionId, c.VentaId, c.LineaDevolucionId, c.NumeroItemFiscal, c.Cantidad }).ToArray(),
            }).ToArrayAsync(ct);
        var invalidacion = await db.Set<InvalidacionDocumento>().AsNoTracking()
            .Where(x => x.EmpresaId == empresa && x.DocumentoId == documentoId)
            .Select(x => new { respaldoId = x.RespaldoId, x.Respaldo.CodigoGeneracion, x.Respaldo.Fecha,
                x.Respaldo.SelloRecibido, x.Respaldo.TipoVerificacion, x.Respaldo.ReferenciaVerificacion, x.Respaldo.FechaVerificacion })
            .SingleOrDefaultAsync(ct);
        invalidacion ??= await db.Set<CoberturaFiscalDevolucion>().AsNoTracking()
            .Where(x => x.EmpresaId == empresa && x.DocumentoOriginalId == documentoId && x.Activa && x.Respaldo.Tipo == "invalidacion")
            .OrderBy(x => x.RespaldoId)
            .Select(x => new { respaldoId = x.RespaldoId, x.Respaldo.CodigoGeneracion, x.Respaldo.Fecha,
                x.Respaldo.SelloRecibido, x.Respaldo.TipoVerificacion, x.Respaldo.ReferenciaVerificacion, x.Respaldo.FechaVerificacion })
            .FirstOrDefaultAsync(ct);
        return Ok(new
        {
            documentoId,
            invalidacion,
            respaldos = respaldos.Select(r => new
            {
                r.Id, r.Tipo, r.CodigoGeneracion, r.NumeroControl, r.Fecha, estado = "vinculado", r.DocumentoId,
                coberturas = r.coberturas.Select(c => new
                {
                    c.DevolucionId, c.VentaId, c.LineaDevolucionId, c.NumeroItemFiscal,
                    cantidad = c.Cantidad?.ToString(CultureInfo.InvariantCulture),
                }),
            }),
        });
    }
}
