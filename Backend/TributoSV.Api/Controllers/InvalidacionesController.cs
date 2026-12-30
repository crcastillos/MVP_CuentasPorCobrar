using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TributoSV.Api.Proveedores;
using TributoSV.Domain.Entities;
using TributoSV.Domain.Exceptions;
using TributoSV.Infrastructure.Identity;
using TributoSV.Infrastructure.Persistence;

namespace TributoSV.Api.Controllers;

public sealed record CapturaInvalidacion(string? ContenidoJson, string? SelloRecibido, VerificacionRespaldo? Verificacion);
public sealed record ConfirmarInvalidacion(Guid Clave, string? Revision, string? ContenidoJson, string? SelloRecibido, VerificacionRespaldo? Verificacion);

[ApiController]
[Route("api/dte/{documentoId:long}/invalidacion")]
[Authorize(Policy = RequisitoAccesoCuenta.Cartera)]
public sealed class InvalidacionesController(AppDbContext db, AccesoCuenta acceso,
    TributoSV.Application.Common.Interfaces.ICurrentUserService usuario, IDataProtectionProvider proteccion) : ControllerBase
{
    private readonly ITimeLimitedDataProtector revisiones = proteccion.CreateProtector("TributoSV.InvalidacionDte.v1").ToTimeLimitedDataProtector();
    private sealed record Revision(long Empresa, string Usuario, long DocumentoId, CapturaInvalidacion Captura);
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    [HttpPost("previsualizar")]
    [RequestSizeLimit(8 * 1024 * 1024)]
    public async Task<IActionResult> Previsualizar(long documentoId, CapturaInvalidacion captura, CancellationToken ct)
    {
        var cuenta = await acceso.ConsultarAsync(ct);
        if (cuenta?.Empresa is null || !cuenta.CarteraEmpresa || usuario.UserId is null) return Forbid();
        var original = await db.Documentos.AsNoTracking().Include(d => d.Emisor)
            .SingleOrDefaultAsync(d => d.EmpresaId == cuenta.Empresa.Id && d.Id == documentoId, ct);
        if (original is null) return NotFound();
        var leido = await ValidarOriginal(original, captura, ct);
        var evidencia = EvidenciaValida(captura);
        var revision = revisiones.Protect(JsonSerializer.Serialize(new Revision(cuenta.Empresa.Id, usuario.UserId, documentoId, captura), Json), TimeSpan.FromMinutes(15));
        return Ok(new { revision, puedeConfirmar = evidencia, motivos = evidencia ? Array.Empty<string>() :
            new[] { "Documenta el sello y una constancia o consulta manual de recepción." },
            codigoGeneracion = leido.CodigoGeneracion, documentoId });
    }

    [HttpPost]
    [RequestSizeLimit(8 * 1024 * 1024)]
    public async Task<IActionResult> Confirmar(long documentoId, ConfirmarInvalidacion solicitud, CancellationToken ct)
    {
        var cuenta = await acceso.ConsultarAsync(ct);
        if (cuenta?.Empresa is null || !cuenta.CarteraEmpresa || usuario.UserId is null) return Forbid();
        var empresa = cuenta.Empresa.Id;
        if (solicitud.Clave == Guid.Empty) throw Error("clave", "Indica la clave de confirmación.");
        var captura = new CapturaInvalidacion(solicitud.ContenidoJson, solicitud.SelloRecibido, solicitud.Verificacion);
        var huella = Convert.ToHexString(SHA256.HashData(JsonSerializer.SerializeToUtf8Bytes(new { documentoId, captura }, Json)));
        await using var tx = await db.IniciarTransaccionAsync(ct);
        await RecepcionCompra.BloquearAsync(db, $"respaldo-fiscal:{empresa}", ct);
        var previo = await db.Set<EventoRespaldoFiscalDevolucion>().AsNoTracking()
            .SingleOrDefaultAsync(e => e.EmpresaId == empresa && e.Clave == solicitud.Clave, ct);
        if (previo is not null)
        {
            if (previo.ActorId != usuario.UserId || previo.Huella != huella)
                throw new ConflictException("La clave corresponde a otra operación.", "RESPALDO_CLAVE_REUTILIZADA");
            return Ok(JsonSerializer.Deserialize<JsonElement>(previo.Despues));
        }
        Revision? revision;
        try { revision = JsonSerializer.Deserialize<Revision>(revisiones.Unprotect(solicitud.Revision ?? ""), Json); }
        catch (Exception e) when (e is CryptographicException or JsonException or FormatException) { revision = null; }
        if (revision is null || revision.Empresa != empresa || revision.Usuario != usuario.UserId || revision.DocumentoId != documentoId || revision.Captura != captura)
            throw new ConflictException("La revisión venció o cambió.", "INVALIDACION_REVISION");
        if (!EvidenciaValida(captura)) throw Error("verificacion", "Documenta el sello y la evidencia de recepción.");
        var bloqueado = await db.Database.SqlQuery<long>($"SELECT id AS \"Value\" FROM documentos WHERE id = {documentoId} AND empresa_id = {empresa} FOR UPDATE").ToListAsync(ct);
        if (bloqueado.Count != 1) return NotFound();
        var original = await db.Documentos.AsNoTracking().Include(d => d.Emisor).SingleAsync(d => d.EmpresaId == empresa && d.Id == documentoId, ct);
        var leido = await ValidarOriginal(original, captura, ct);
        var existente = await db.Set<RespaldoFiscalDevolucion>().SingleOrDefaultAsync(x => x.EmpresaId == empresa && x.Ambiente == leido.Ambiente && x.CodigoGeneracion == leido.CodigoGeneracion, ct);
        if (existente is not null && (existente.Tipo != "invalidacion" || existente.Version != leido.Version || existente.SelloRecibido != captura.SelloRecibido!.Trim() ||
            !JsonElement.DeepEquals(JsonDocument.Parse(existente.Contenido).RootElement, leido.Documento)))
            throw new ConflictException("La identidad fiscal ya tiene contenido diferente.", "RESPALDO_IDENTIDAD_CONFLICTO");
        if (await db.Set<InvalidacionDocumento>().AnyAsync(x => x.EmpresaId == empresa && x.DocumentoId == documentoId, ct))
            throw new ConflictException("El documento ya tiene una invalidación registrada.", "DTE_INVALIDADO");
        if (existente is null)
        {
            existente = new RespaldoFiscalDevolucion { EmpresaId = empresa, Ambiente = leido.Ambiente, CodigoGeneracion = leido.CodigoGeneracion,
                Tipo = leido.Tipo, Version = leido.Version, Fecha = leido.Fecha, Contenido = leido.Documento.GetRawText(),
                SelloRecibido = captura.SelloRecibido!.Trim(), TipoVerificacion = captura.Verificacion!.Tipo!,
                ReferenciaVerificacion = captura.Verificacion.Referencia!.Trim(), FechaVerificacion = captura.Verificacion.Fecha,
                ConfirmadoPor = usuario.UserId, ConfirmadoEnUtc = DateTime.UtcNow };
            db.Add(existente);
            await db.SaveChangesAsync(ct);
        }
        db.Add(new InvalidacionDocumento { EmpresaId = empresa, DocumentoId = documentoId, RespaldoId = existente.Id });
        var resultado = new { respaldoId = existente.Id, documentoId, estado = "invalidado" };
        db.Add(new EventoRespaldoFiscalDevolucion { EmpresaId = empresa, RespaldoId = existente.Id, Clave = solicitud.Clave,
            Huella = huella, Accion = "confirmar", ActorId = usuario.UserId, FechaUtc = DateTime.UtcNow,
            Antes = "{}", Despues = JsonSerializer.Serialize(resultado, Json) });
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return Ok(resultado);
    }

    private async Task<RespaldoFiscalLeido> ValidarOriginal(Documento original, CapturaInvalidacion captura, CancellationToken ct)
    {
        var leido = LectorRespaldoFiscal.Leer(captura.ContenidoJson ?? "");
        if (leido.Tipo != "invalidacion" || original.TipoDte is not ("01" or "03") || original.JsonOriginal is null ||
            original.CodigoGeneracion is null || original.NumeroControl is null || original.SelloRecibido is null || original.Ambiente != leido.Ambiente)
            throw Error("contenidoJson", "Se requiere invalidación v3 y un DTE original completo del mismo ambiente.");
        var d = leido.Documento.GetProperty("documento");
        static string? Campo(JsonElement e, string nombre) => e.TryGetProperty(nombre, out var v) && v.ValueKind == JsonValueKind.String ? v.GetString() : null;
        var nitEvento = Campo(leido.Documento.GetProperty("emisor"), "nit")?.Replace("-", "").Replace(" ", "");
        var nitOriginal = original.Emisor.Nit?.Replace("-", "").Replace(" ", "");
        if (string.IsNullOrWhiteSpace(nitEvento) || string.IsNullOrWhiteSpace(nitOriginal) ||
            !string.Equals(Campo(d, "codigoGeneracion"), original.CodigoGeneracion, StringComparison.OrdinalIgnoreCase) ||
            !string.Equals(Campo(d, "tipoDte"), original.TipoDte, StringComparison.Ordinal) ||
            !string.Equals(Campo(d, "numeroControl"), original.NumeroControl, StringComparison.OrdinalIgnoreCase) ||
            !string.Equals(Campo(d, "selloRecibido"), original.SelloRecibido, StringComparison.Ordinal) ||
            Campo(d, "fecEmi") != original.FechaEmision.ToString("yyyy-MM-dd") ||
            !string.Equals(nitEvento, nitOriginal, StringComparison.OrdinalIgnoreCase))
            throw Error("contenidoJson", "La invalidación no corresponde al DTE original y su emisor.");
        var causal = leido.Documento.GetProperty("motivo").GetProperty("tipoAnulacion").GetInt32();
        if (causal is 1 or 2)
        {
            var reemplazo = Campo(d, "codigoGeneracionR");
            if (string.IsNullOrWhiteSpace(reemplazo) || !await db.Documentos.AnyAsync(x => x.EmpresaId == original.EmpresaId && x.Ambiente == original.Ambiente && x.Id != original.Id && x.CodigoGeneracion != null && x.CodigoGeneracion.ToUpper() == reemplazo.ToUpper(), ct))
                throw Error("contenidoJson", "La causal requiere un reemplazo verificable de la misma empresa y ambiente.");
        }
        return leido;
    }

    private static bool EvidenciaValida(CapturaInvalidacion c) =>
        !string.IsNullOrWhiteSpace(c.SelloRecibido) && c.SelloRecibido.Trim().Length <= 250 && !c.SelloRecibido.Any(char.IsControl) &&
        c.Verificacion is { Tipo: "constancia" or "consulta_manual", Resultado: "recibido" } v && v.Fecha != default &&
        !string.IsNullOrWhiteSpace(v.Referencia) && v.Referencia.Trim().Length <= 500 && !v.Referencia.Any(char.IsControl);

    private static FluentValidation.ValidationException Error(string campo, string mensaje) =>
        new([new FluentValidation.Results.ValidationFailure(campo, mensaje)]);
}
