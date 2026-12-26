using System.Data;
using System.Security.Cryptography;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using TributoSV.Domain.Entities;
using TributoSV.Domain.Exceptions;
using TributoSV.Domain.Payments;
using TributoSV.Infrastructure.Persistence.Configurations;

namespace TributoSV.Api.Controllers;

public sealed partial class PresupuestosController
{
    public sealed record CapturaAnticipo(Guid Clave, DateOnly FechaPago,
        [property: JsonNumberHandling(JsonNumberHandling.AllowReadingFromString)] decimal Importe,
        long FormaPagoId, long? InstitucionBancariaId, string? Referencia, string? CuentaOrigen, string? OtroMedio,
        string? ComprobanteReferenciaCompartida, string? ComentarioReferenciaCompartida);

    private async Task<long?> EmpresaAnticipo(CancellationToken ct) =>
        await acceso.ConsultarAsync(ct) is { CarteraEmpresa: true, SoloRevisionPresupuestos: false, Empresa: { } empresa }
            ? empresa.Id : null;

    [HttpGet("{id:long}/anticipo")]
    public async Task<IActionResult> ConsultarAnticipo(long id, CancellationToken ct)
    {
        if (await EmpresaAnticipo(ct) is not { } empresa) return Forbid();
        await using var tx = await db.IniciarTransaccionAsync(ct, IsolationLevel.RepeatableRead);
        var version = await db.Presupuestos.AsNoTracking()
            .SingleOrDefaultAsync(p => p.EmpresaId == empresa && p.Id == id, ct);
        if (version is null) return NotFound();
        var estado = await EstadoAnticipo(version, ct);
        await tx.CommitAsync(ct);
        return Ok(estado);
    }

    [HttpPost("{id:long}/anticipo")]
    public async Task<IActionResult> ConfirmarAnticipo(long id, CapturaAnticipo datos,
        [FromServices] IDataProtectionProvider proteccion, CancellationToken ct)
    {
        if (await EmpresaAnticipo(ct) is not { } empresa) return Forbid();
        if (datos.Clave == Guid.Empty) throw Error("clave", "Vuelve a revisar el anticipo.");
        if (datos.Importe <= 0) throw Error("importe", "Escribe un importe mayor que $0.00");
        if (datos.Importe.Scale > 2) throw Error("importe", "Usa hasta 2 decimales");
        var referencia = TextoAnticipo(datos.Referencia, "referencia")
            ?? throw Error("referencia", "Ingresa la referencia del pago o el número de recibo.");
        var cuenta = TextoAnticipo(datos.CuentaOrigen, "cuentaOrigen");
        var otro = TextoAnticipo(datos.OtroMedio, "otroMedio");
        var comentario = datos.ComentarioReferenciaCompartida?.Trim();
        if (datos.ComentarioReferenciaCompartida is { Length: > 150 })
            throw Error("comentarioReferenciaCompartida", "Usa hasta 150 caracteres.");
        var huella = Convert.ToHexString(SHA256.HashData(JsonSerializer.SerializeToUtf8Bytes(
            new { datos.Clave, datos.FechaPago, Importe = Dinero(datos.Importe), datos.FormaPagoId,
                datos.InstitucionBancariaId, referencia, cuenta, otro }, Json)));
        var actor = usuario.UserId!;
        var versiones = db.Presupuestos.AsNoTracking().Where(p => p.EmpresaId == empresa);
        var version = await versiones.SingleOrDefaultAsync(p => p.Id == id, ct);
        if (version is null) return NotFound();

        await using var tx = await db.IniciarTransaccionAsync(ct);
        // Comparte la misma clave de bloqueo con el flujo de revisión y aprobación.
        await db.Database.ExecuteSqlInterpolatedAsync(
            $"SELECT pg_advisory_xact_lock(hashtextextended({$"presupuesto-version:{empresa}:{version.GrupoVersion}"}, 0))", ct);
        await db.Database.ExecuteSqlInterpolatedAsync(
            $"SELECT pg_advisory_xact_lock(hashtextextended({$"anticipo-clave:{empresa}:{datos.Clave}"}, 0))", ct);
        var tabla = db.Set<AnticipoPresupuesto>();
        var previo = await tabla.AsNoTracking().SingleOrDefaultAsync(a => a.EmpresaId == empresa && a.Clave == datos.Clave, ct);
        if (previo is not null)
        {
            if (previo.PresupuestoId != id || previo.ConfirmadoPor != actor || previo.Huella != huella
                || await ComentarioAnticipoOriginal(previo, ct) != comentario)
                throw new ConflictException("Esta confirmación se usó con otros datos. Revisa el anticipo.", "ANTICIPO_CLAVE_REUTILIZADA");
            return Ok(await EstadoAnticipo(version, ct));
        }
        version = await versiones.SingleAsync(p => p.Id == id, ct);
        if (await VentasDelGrupo(version).AnyAsync(ct))
            throw new ConflictException("Este presupuesto ya se facturó. Consulta la venta en cartera.", "VENTA_EXISTENTE");
        if (await tabla.AnyAsync(a => a.EmpresaId == empresa && a.GrupoVersion == version.GrupoVersion, ct))
            throw new ConflictException("Esta oferta ya tiene un anticipo confirmado. Revisa la versión aceptada.", "ANTICIPO_YA_CONFIRMADO");
        var aprobada = await UltimaAprobada(version, ct);
        if (aprobada?.Id != id || Vencido(version.ValidoHasta))
            throw new ConflictException("Abre la última versión aprobada y vigente para confirmar el anticipo.", "ANTICIPO_VERSION_NO_DISPONIBLE");

        var forma = await ValidarPagoAnticipo(version, datos, cuenta, otro, ct);
        var ahora = DateTime.UtcNow;
        var ambito = datos.InstitucionBancariaId is long bancoId ? $"banco:{bancoId}" : $"forma:{forma.Codigo}";
        var referenciaNormalizada = referencia.ToUpperInvariant();
        if (datos.InstitucionBancariaId is not null)
            await BloquearReferenciaAnticipo(empresa, ambito, referenciaNormalizada, ct);
        var conflicto = await RevisarReferenciaAnticipo(version, datos, actor, huella, ambito,
            referenciaNormalizada, comentario, proteccion, null, ct);
        if (conflicto is not null) return conflicto;
        tabla.Add(new AnticipoPresupuesto
        {
            EmpresaId = empresa, GrupoVersion = version.GrupoVersion, PresupuestoId = id, ClienteId = version.ClienteId,
            Clave = datos.Clave, Huella = huella, FechaPago = datos.FechaPago, Importe = datos.Importe, Moneda = "USD",
            FormaPagoId = forma.Id, InstitucionBancariaId = datos.InstitucionBancariaId, CuentaOrigen = cuenta, OtroMedio = otro,
            Referencia = referencia, ReferenciaNormalizada = referenciaNormalizada, AmbitoReferencia = ambito,
            ComentarioReferenciaCompartida = comentario,
            ConfirmadoPor = actor, ConfirmadoEnUtc = ahora,
        });
        try { await db.SaveChangesAsync(ct); }
        catch (DbUpdateException ex) when (ex.InnerException is PostgresException
            { SqlState: PostgresErrorCodes.UniqueViolation, ConstraintName: AnticipoPresupuestoConfiguration.ReferenciaUnica })
        {
            throw new ConflictException("Este pago ya está registrado. Revisa la referencia antes de continuar.", "ANTICIPO_PAGO_DUPLICADO");
        }
        var estado = await EstadoAnticipo(version, ct);
        await tx.CommitAsync(ct);
        return CreatedAtAction(nameof(ConsultarAnticipo), new { id }, estado);
    }

    private async Task<FormaPago> ValidarPagoAnticipo(Presupuesto version, CapturaAnticipo datos, string? cuenta, string? otro,
        CancellationToken ct)
    {
        var fechaAprobacion = await db.EventosPresupuesto.Where(e =>
                e.EmpresaId == version.EmpresaId && e.PresupuestoId == version.Id && e.Accion == "aprobar")
            .MaxAsync(e => (DateTime?)e.Fecha, ct);
        var ahora = DateTime.UtcNow;
        var hoy = FechaLocalAnticipo(ahora);
        if (fechaAprobacion is null)
            throw new ConflictException("La aprobación interna de esta versión no se pudo comprobar.", "ANTICIPO_APROBACION_FALTANTE");
        if (datos.FechaPago < FechaLocalAnticipo(fechaAprobacion.Value) || datos.FechaPago > hoy)
            throw Error("fechaPago", "Indica una fecha de pago entre la aprobación interna y hoy.");
        if (datos.Importe > version.Subtotal + version.Iva)
            throw Error("importe", "El importe no puede superar el total del presupuesto");

        await db.BloquearCatalogoCobroAsync(datos.FormaPagoId, datos.InstitucionBancariaId, ct);
        var forma = await db.FormasPago.AsNoTracking().SingleOrDefaultAsync(f => f.Id == datos.FormaPagoId && f.Activo, ct);
        if (forma is null || forma.Codigo == "13" || !FormasCobro.Oficiales.TryGetValue(forma.Codigo, out var regla))
            throw Error("formaPagoId", "Selecciona una forma activa para el dinero recibido.");
        if (regla.Banco == FormasCobro.Obligatorio && datos.InstitucionBancariaId is null)
            throw Error("institucionBancariaId", "Selecciona el banco.");
        if (datos.InstitucionBancariaId is { } banco && (regla.Banco == FormasCobro.NoAplica ||
            !await db.InstitucionesBancarias.AnyAsync(x => x.Id == banco && x.Activo, ct)))
            throw Error("institucionBancariaId", "Selecciona un banco disponible para esta forma de pago.");
        if (regla.CuentaOrigenObligatoria ? cuenta is null : cuenta is not null)
            throw Error("cuentaOrigen", regla.CuentaOrigenObligatoria ? "Ingresa la cuenta de origen." : "Quita la cuenta de origen.");
        if (regla.OtroMedioObligatorio ? otro is null : otro is not null)
            throw Error("otroMedio", regla.OtroMedioObligatorio ? "Describe el medio de pago." : "Quita el otro medio de pago.");
        return forma;
    }

    private Task BloquearReferenciaAnticipo(long empresa, string ambito, string referencia, CancellationToken ct) =>
        db.Database.ExecuteSqlInterpolatedAsync(
            $"SELECT pg_advisory_xact_lock(hashtextextended({$"anticipo-referencia:{empresa}:{ambito}:{referencia}"}, 0))", ct);

    private async Task<IActionResult?> RevisarReferenciaAnticipo(Presupuesto version, CapturaAnticipo datos, string actor,
        string huella, string ambito, string referenciaNormalizada, string? comentario,
        IDataProtectionProvider proteccion, long? excluir, CancellationToken ct)
    {
        if (datos.InstitucionBancariaId is not null)
        {
            var coincidencias = await db.Set<AnticipoPresupuesto>().AsNoTracking()
                .Where(a => a.EmpresaId == version.EmpresaId && a.AmbitoReferencia == ambito
                    && a.ReferenciaNormalizada == referenciaNormalizada && a.Id != excluir)
                .OrderBy(a => a.Id)
                .Select(a => new { a.Id, version = a.Presupuesto.NumeroVersion,
                    referencia = db.Presupuestos.Where(v => v.EmpresaId == version.EmpresaId
                            && v.GrupoVersion == a.GrupoVersion && v.NumeroVersion == 1)
                        .Select(v => v.NumeroComercial ?? v.Id).First() }).ToListAsync(ct);
            if (coincidencias.Count > 0)
            {
                var comprobantes = proteccion.CreateProtector("TributoSV.Anticipos.ReferenciaCompartida.v1").ToTimeLimitedDataProtector();
                var revision = JsonSerializer.Serialize(new { version.EmpresaId, version.Id, actor, huella, excluir, coincidencias });
                if (!CoincideReferenciaRevisada(comprobantes, datos.ComprobanteReferenciaCompartida, revision))
                    return Conflict(new { codigo = "ANTICIPO_REFERENCIA_COMPARTIDA",
                        detail = "Revisa los presupuestos que usan esta referencia.",
                        referenciaCompartida = new {
                            comprobante = comprobantes.Protect(revision, TimeSpan.FromMinutes(15)),
                            presupuestos = coincidencias.Select(a => new { a.referencia, a.version }),
                        } });
                if (string.IsNullOrEmpty(comentario))
                    throw Error("comentarioReferenciaCompartida", "Explica por qué usas la misma referencia.");
                return null;
            }
        }
        if (comentario is not null || datos.ComprobanteReferenciaCompartida is not null)
            throw Error("referencia", "Revisa nuevamente la referencia de pago.");
        return null;
    }

    private Task<Presupuesto?> UltimaAprobada(Presupuesto version, CancellationToken ct) =>
        db.Presupuestos.AsNoTracking().Where(p => p.EmpresaId == version.EmpresaId && p.GrupoVersion == version.GrupoVersion
            && p.Estado == Presupuesto.Aprobado).OrderByDescending(p => p.NumeroVersion).FirstOrDefaultAsync(ct);

    private async Task<object> EstadoAnticipo(Presupuesto version, CancellationToken ct)
    {
        var aprobada = await UltimaAprobada(version, ct);
        var anticipo = await db.Set<AnticipoPresupuesto>().AsNoTracking()
            .Include(a => a.Presupuesto).Include(a => a.FormaPago).Include(a => a.InstitucionBancaria)
            .SingleOrDefaultAsync(a => a.EmpresaId == version.EmpresaId && a.GrupoVersion == version.GrupoVersion, ct);
        var eventos = new List<EventoAnticipo>();
        string? motivoNoEditable = null;
        if (anticipo is not null)
        {
            motivoNoEditable = await MotivoAnticipoNoEditable(version.Id, aprobada?.Id, anticipo, ct);
            var ediciones = await (from e in db.Set<EdicionAnticipoPresupuesto>().AsNoTracking()
                join u in db.Users on e.ActorId equals u.Id
                where e.EmpresaId == version.EmpresaId && e.AnticipoId == anticipo.Id
                orderby e.Id
                select new { e.Id, e.FechaUtc, e.Motivo, e.Antes, e.Despues, autor = u.NombreCompleto ?? u.Email })
                .ToListAsync(ct);
            foreach (var e in ediciones)
                eventos.Add(new($"edicion-{e.Id}", "editado", anticipo.PresupuestoId, anticipo.Presupuesto.NumeroVersion,
                    e.autor ?? "Usuario", e.FechaUtc, e.Motivo, LeerInstantanea(e.Antes), LeerInstantanea(e.Despues)));

            var original = await db.Users.Where(u => u.Id == anticipo.ConfirmadoPor)
                .Select(u => u.NombreCompleto ?? u.Email).SingleOrDefaultAsync(ct);
            eventos.Add(new($"registro-{anticipo.Id}", "registrado", anticipo.PresupuestoId, anticipo.Presupuesto.NumeroVersion,
                original ?? "Usuario", anticipo.ConfirmadoEnUtc, null, null,
                ediciones.Count == 0 ? Instantanea(anticipo) : LeerInstantanea(ediciones[0].Antes)));
        }
        var conciliacion = anticipo is not null && aprobada is not null && anticipo.PresupuestoId != aprobada.Id;
        var facturado = await VentasDelGrupo(version).AnyAsync(ct);
        var puedeConfirmar = !facturado && anticipo is null && aprobada?.Id == version.Id && !Vencido(version.ValidoHasta)
            && await db.EventosPresupuesto.AnyAsync(e => e.EmpresaId == version.EmpresaId
                && e.PresupuestoId == version.Id && e.Accion == "aprobar", ct);
        return new
        {
            puedeConfirmar,
            compraBajoPedidoHabilitada = !facturado && !conciliacion && anticipo?.PresupuestoId == version.Id && !Vencido(version.ValidoHasta),
            requiereConciliacion = conciliacion,
            versionAprobadaId = aprobada?.Id,
            puedeEditar = anticipo is not null && motivoNoEditable is null,
            motivoNoEditable,
            eventos = eventos.AsEnumerable().Reverse().OrderByDescending(e => e.FechaUtc).ThenByDescending(e => e.Tipo == "editado").ToArray(),
            anticipo = anticipo is null ? null : new {
                anticipo.Id, anticipo.PresupuestoId, anticipo.Presupuesto.NumeroVersion, anticipo.ClienteId, anticipo.Moneda,
                anticipo.Revision, anticipo.FechaPago, anticipo.Referencia, anticipo.FormaPagoId, anticipo.InstitucionBancariaId,
                formaPago = anticipo.FormaPago.Nombre, banco = anticipo.InstitucionBancaria?.Nombre,
                anticipo.CuentaOrigen, anticipo.OtroMedio, anticipo.ComentarioReferenciaCompartida,
                anticipo.ConfirmadoEnUtc, anticipo.ConfirmadoPor, importe = Dinero(anticipo.Importe),
                total = Dinero(anticipo.Presupuesto.Subtotal + anticipo.Presupuesto.Iva),
                pendiente = Dinero(anticipo.Presupuesto.Subtotal + anticipo.Presupuesto.Iva - anticipo.Importe),
            },
        };
    }

    private sealed record EventoAnticipo(string Id, string Tipo, long PresupuestoId, int NumeroVersion,
        string Autor, DateTime FechaUtc, string? Motivo, InstantaneaAnticipo? Antes, InstantaneaAnticipo Despues);

    private static bool CoincideReferenciaRevisada(ITimeLimitedDataProtector protector, string? comprobante, string revision)
    {
        if (string.IsNullOrEmpty(comprobante)) return false;
        try { return protector.Unprotect(comprobante) == revision; }
        catch (CryptographicException) { return false; }
        catch (FormatException) { return false; }
    }

    private static DateOnly FechaLocalAnticipo(DateTime utc) => DateOnly.FromDateTime(utc.AddHours(-6));

    private static string? TextoAnticipo(string? valor, string campo)
    {
        var texto = valor?.Trim();
        if (texto is { Length: > 150 } || texto?.Any(char.IsControl) == true)
            throw Error(campo, "Usa hasta 150 caracteres en una sola línea.");
        return string.IsNullOrEmpty(texto) ? null : texto;
    }
}
