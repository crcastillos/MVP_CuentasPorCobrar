using System.Security.Cryptography;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using TributoSV.Domain.Entities;
using TributoSV.Domain.Exceptions;
using TributoSV.Infrastructure.Persistence.Configurations;

namespace TributoSV.Api.Controllers;

public sealed partial class PresupuestosController
{
    public sealed record CapturaEdicionAnticipo(Guid Clave, Guid Revision, string? Motivo, DateOnly FechaPago,
        [property: JsonNumberHandling(JsonNumberHandling.AllowReadingFromString)] decimal Importe,
        long FormaPagoId, long? InstitucionBancariaId, string? Referencia, string? CuentaOrigen, string? OtroMedio,
        string? ComprobanteReferenciaCompartida, string? ComentarioReferenciaCompartida);

    private sealed record InstantaneaAnticipo(DateOnly FechaPago, string Importe, long FormaPagoId, string FormaPago,
        long? InstitucionBancariaId, string? Banco, string Referencia, string? CuentaOrigen, string? OtroMedio,
        string? ComentarioReferenciaCompartida);

    private static InstantaneaAnticipo Instantanea(AnticipoPresupuesto a) => new(a.FechaPago, Dinero(a.Importe),
        a.FormaPagoId, a.FormaPago.Nombre, a.InstitucionBancariaId, a.InstitucionBancaria?.Nombre, a.Referencia,
        a.CuentaOrigen, a.OtroMedio, a.ComentarioReferenciaCompartida);

    private static InstantaneaAnticipo LeerInstantanea(string json) =>
        JsonSerializer.Deserialize<InstantaneaAnticipo>(json, Json)!;

    private async Task<string?> ComentarioAnticipoOriginal(AnticipoPresupuesto anticipo, CancellationToken ct)
    {
        var primera = await db.Set<EdicionAnticipoPresupuesto>().AsNoTracking()
            .Where(e => e.EmpresaId == anticipo.EmpresaId && e.AnticipoId == anticipo.Id)
            .OrderBy(e => e.Id).Select(e => e.Antes).FirstOrDefaultAsync(ct);
        return primera is null ? anticipo.ComentarioReferenciaCompartida : LeerInstantanea(primera).ComentarioReferenciaCompartida;
    }

    private async Task<string?> MotivoAnticipoNoEditable(long version, long? aprobada, AnticipoPresupuesto anticipo, CancellationToken ct)
    {
        if (aprobada != anticipo.PresupuestoId)
            return "Hay otra versión aprobada. El anticipo original queda disponible para consulta.";
        if (version != anticipo.PresupuestoId)
            return "Abre la versión que recibió el anticipo para editarlo.";
        if (await db.Set<VentaPresupuesto>().AnyAsync(x => x.EmpresaId == anticipo.EmpresaId && x.GrupoVersion == anticipo.GrupoVersion, ct))
            return "Este presupuesto ya se facturó. El anticipo está disponible para consulta.";
        if (await db.Set<AdquisicionBajoPedido>().AnyAsync(x => x.EmpresaId == anticipo.EmpresaId && x.AnticipoId == anticipo.Id, ct))
            return "Este anticipo ya se usó para vincular una compra. Puedes consultarlo en su versión original.";
        return null;
    }

    [HttpPut("{id:long}/anticipo")]
    public async Task<IActionResult> EditarAnticipo(long id, CapturaEdicionAnticipo cambios,
        [FromServices] IDataProtectionProvider proteccion, CancellationToken ct)
    {
        if (await EmpresaAnticipo(ct) is not { } empresa) return Forbid();
        if (cambios.Clave == Guid.Empty || cambios.Revision == Guid.Empty)
            throw Error("revision", "Vuelve a revisar el anticipo.");
        if (string.IsNullOrWhiteSpace(cambios.Motivo)) throw Error("motivo", "Explica por qué editas el anticipo.");
        if (cambios.Motivo.Length > 150) throw Error("motivo", "Usa hasta 150 caracteres.");
        if (cambios.Importe <= 0) throw Error("importe", "Escribe un importe mayor que $0.00");
        if (cambios.Importe.Scale > 2) throw Error("importe", "Usa hasta 2 decimales");
        if (cambios.ComentarioReferenciaCompartida is { Length: > 150 })
            throw Error("comentarioReferenciaCompartida", "Usa hasta 150 caracteres.");

        var motivo = cambios.Motivo.Trim();
        var referencia = TextoAnticipo(cambios.Referencia, "referencia")
            ?? throw Error("referencia", "Ingresa la referencia del pago o el número de recibo.");
        var cuenta = TextoAnticipo(cambios.CuentaOrigen, "cuentaOrigen");
        var otro = TextoAnticipo(cambios.OtroMedio, "otroMedio");
        var comentario = cambios.ComentarioReferenciaCompartida?.Trim();
        var datos = new CapturaAnticipo(cambios.Clave, cambios.FechaPago, cambios.Importe, cambios.FormaPagoId,
            cambios.InstitucionBancariaId, referencia, cuenta, otro, cambios.ComprobanteReferenciaCompartida, comentario);
        var huella = Convert.ToHexString(SHA256.HashData(JsonSerializer.SerializeToUtf8Bytes(new {
            cambios.Revision, motivo, datos.FechaPago, importe = Dinero(datos.Importe), datos.FormaPagoId,
            datos.InstitucionBancariaId, referencia, cuenta, otro, comentario,
        }, Json)));
        // La revisión de la referencia debe permanecer válida cuando se agrega su comentario.
        var huellaReferencia = Convert.ToHexString(SHA256.HashData(JsonSerializer.SerializeToUtf8Bytes(new {
            cambios.Clave, cambios.Revision, datos.FechaPago, importe = Dinero(datos.Importe), datos.FormaPagoId,
            datos.InstitucionBancariaId, referencia, cuenta, otro,
        }, Json)));
        var version = await db.Presupuestos.AsNoTracking().SingleOrDefaultAsync(p => p.EmpresaId == empresa && p.Id == id, ct);
        if (version is null) return NotFound();
        var actor = usuario.UserId!;
        await using var tx = await db.IniciarTransaccionAsync(ct);
        await db.Database.ExecuteSqlInterpolatedAsync(
            $"SELECT pg_advisory_xact_lock(hashtextextended({$"presupuesto-version:{empresa}:{version.GrupoVersion}"}, 0))", ct);
        var anticipo = await db.Set<AnticipoPresupuesto>().Include(a => a.FormaPago).Include(a => a.InstitucionBancaria)
            .SingleOrDefaultAsync(a => a.EmpresaId == empresa && a.GrupoVersion == version.GrupoVersion, ct);
        if (anticipo is null) return NotFound();
        if (anticipo.PresupuestoId != id)
            throw new ConflictException("El anticipo pertenece a otra versión y queda disponible para consulta.", "ANTICIPO_NO_EDITABLE");

        var ediciones = db.Set<EdicionAnticipoPresupuesto>();
        var previa = await ediciones.AsNoTracking().SingleOrDefaultAsync(e => e.EmpresaId == empresa
            && e.AnticipoId == anticipo.Id && e.Clave == cambios.Clave, ct);
        if (previa is not null)
        {
            if (previa.ActorId != actor || previa.Huella != huella)
                throw new ConflictException("Esta confirmación se usó con otros datos. Revisa el anticipo.", "ANTICIPO_CLAVE_REUTILIZADA");
            return Ok(await EstadoAnticipo(version, ct));
        }
        if (await MotivoAnticipoNoEditable(id, (await UltimaAprobada(version, ct))?.Id, anticipo, ct) is { } bloqueo)
            throw new ConflictException(bloqueo, "ANTICIPO_NO_EDITABLE");
        if (anticipo.Revision != cambios.Revision)
            throw new ConflictException("El anticipo cambió mientras lo editabas. Revisa los datos actuales antes de guardar.", "ANTICIPO_REVISION_CAMBIO");

        var antes = Instantanea(anticipo);
        var forma = await ValidarPagoAnticipo(version, datos, cuenta, otro, ct);
        var ambito = datos.InstitucionBancariaId is long bancoId ? $"banco:{bancoId}" : $"forma:{forma.Codigo}";
        var normalizada = referencia.ToUpperInvariant();
        if (ambito != anticipo.AmbitoReferencia || normalizada != anticipo.ReferenciaNormalizada)
        {
            var referencias = new[] { (Ambito: anticipo.AmbitoReferencia, Referencia: anticipo.ReferenciaNormalizada),
                (Ambito: ambito, Referencia: normalizada) };
            foreach (var clave in referencias.Where(r => r.Ambito.StartsWith("banco:", StringComparison.Ordinal))
                .OrderBy(r => r.Ambito, StringComparer.Ordinal).ThenBy(r => r.Referencia, StringComparer.Ordinal))
                await BloquearReferenciaAnticipo(empresa, clave.Ambito, clave.Referencia, ct);
            var conflicto = await RevisarReferenciaAnticipo(version, datos, actor, huellaReferencia, ambito, normalizada,
                comentario, proteccion, anticipo.Id, ct);
            if (conflicto is not null) return conflicto;
        }
        else
        {
            comentario = anticipo.ComentarioReferenciaCompartida;
        }

        var banco = datos.InstitucionBancariaId is long nuevoBanco
            ? await db.InstitucionesBancarias.Where(b => b.Id == nuevoBanco).Select(b => b.Nombre).SingleAsync(ct)
            : null;
        var despues = new InstantaneaAnticipo(datos.FechaPago, Dinero(datos.Importe), forma.Id, forma.Nombre,
            datos.InstitucionBancariaId, banco, referencia, cuenta, otro, comentario);
        if (antes == despues) throw new ConflictException("No hay cambios para guardar.", "ANTICIPO_SIN_CAMBIOS");

        anticipo.FechaPago = datos.FechaPago;
        anticipo.Importe = datos.Importe;
        anticipo.FormaPagoId = forma.Id;
        anticipo.InstitucionBancariaId = datos.InstitucionBancariaId;
        anticipo.Referencia = referencia;
        anticipo.ReferenciaNormalizada = normalizada;
        anticipo.AmbitoReferencia = ambito;
        anticipo.CuentaOrigen = cuenta;
        anticipo.OtroMedio = otro;
        anticipo.ComentarioReferenciaCompartida = comentario;
        anticipo.Revision = Guid.NewGuid();
        ediciones.Add(new EdicionAnticipoPresupuesto { EmpresaId = empresa, AnticipoId = anticipo.Id, Clave = cambios.Clave,
            Huella = huella, ActorId = actor, FechaUtc = DateTime.UtcNow, Motivo = motivo,
            Antes = JsonSerializer.Serialize(antes, Json), Despues = JsonSerializer.Serialize(despues, Json) });
        try { await db.SaveChangesAsync(ct); }
        catch (DbUpdateConcurrencyException)
        {
            throw new ConflictException("El anticipo cambió mientras lo editabas. Revisa los datos actuales antes de guardar.", "ANTICIPO_REVISION_CAMBIO");
        }
        catch (DbUpdateException ex) when (ex.InnerException is PostgresException
            { SqlState: PostgresErrorCodes.UniqueViolation, ConstraintName: AnticipoPresupuestoConfiguration.ReferenciaUnica })
        {
            throw new ConflictException("Este pago ya está registrado. Revisa la referencia antes de continuar.", "ANTICIPO_PAGO_DUPLICADO");
        }
        var estado = await EstadoAnticipo(version, ct);
        await tx.CommitAsync(ct);
        return Ok(estado);
    }
}
