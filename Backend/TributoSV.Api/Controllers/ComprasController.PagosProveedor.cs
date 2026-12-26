using System.Globalization;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Security.Cryptography;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TributoSV.Application.Catalogos;
using TributoSV.Application.Documents;
using TributoSV.Domain.Entities;
using TributoSV.Domain.Exceptions;
using TributoSV.Domain.Payments;

namespace TributoSV.Api.Controllers;

public sealed partial class ComprasController
{
    public sealed record CapturaAplicacionProveedor(long CompraId, string? Importe, int Revision, int RevisionCompra);
    [JsonUnmappedMemberHandling(JsonUnmappedMemberHandling.Disallow)]
    public sealed record CapturaPagoProveedor(Guid Clave, long CompraId, int? Revision, DateOnly FechaPago, string? FechaHora,
        string? ZonaHoraria, long FormaPagoId, long? InstitucionBancariaId, string? CuentaOrigen, string? Referencia,
        string? Evidencia, string? IdentificadorMovimiento, string? ComentarioReferenciaCompartida, string? OtroMedio,
        string? Comentario, string? Moneda, string? Importe, CapturaAplicacionProveedor[]? Aplicaciones, string? Motivo,
        string? ComprobanteReferenciaCompartida);
    public sealed record AnularPagoProveedor(Guid Clave, int Revision, string? Motivo);

    private static readonly TimeZoneInfo ZonaPagoProveedor = TimeZoneInfo.FindSystemTimeZoneById("America/El_Salvador");

    [HttpGet("~/api/cuentas-por-pagar/pagos/opciones")]
    public async Task<IActionResult> OpcionesPagoProveedor(long compraId, [FromServices] CatalogosCobrosService catalogos, CancellationToken ct,
        long? pagoId = null)
    {
        if (!await PuedeVerCxP(ct)) return Forbid();
        var empresa = (await EmpresaAsync(ct)).Id;
        var compra = await CompraCxP(empresa, compraId).AsNoTracking().SingleOrDefaultAsync(ct);
        if (compra is null) return NotFound();
        var pago = pagoId.HasValue ? await PagosProveedor(empresa).AsNoTracking().SingleOrDefaultAsync(p => p.Id == pagoId, ct) : null;
        if (pagoId.HasValue && (pago is null || pago.ProveedorId != compra.ProveedorId || pago.Moneda != compra.Moneda)) return NotFound();
        var vigentes = AplicacionesVigentes(empresa);
        var candidatas = await db.Compras.AsNoTracking().Include(c => c.Proveedor).Include(c => c.CuentaPorPagar)
            .Where(c => c.EmpresaId == empresa && c.ProveedorId == compra.ProveedorId && c.Moneda == compra.Moneda &&
                c.Ambiente != "00" && c.Total > 0)
            .OrderByDescending(c => c.FechaEmision).ThenByDescending(c => c.Id)
            .Select(c => new { Compra = c, Pagado = vigentes.Where(a => a.CompraId == c.Id).Sum(a => a.Importe) })
            .Where(x => x.Pagado < x.Compra.Total || pagoId.HasValue &&
                vigentes.Any(a => a.CompraId == x.Compra.Id && a.PagoId == pagoId))
            .ToArrayAsync(ct);
        var opciones = await catalogos.ListarAsync(pago is not null, ct);
        var cuentas = candidatas.Select(x =>
        {
            var ficha = FichaCxP(x.Compra, x.Pagado);
            return new { ficha.CompraId, ficha.NumeroDocumento, ficha.Moneda, ficha.TotalDocumentado, ficha.SaldoConfirmado,
                ficha.Revision, ficha.RevisionCompra, ficha.Estado, disponibleAplicar = ImporteCxP(x.Compra.Total - x.Pagado) };
        });
        return Ok(new { formas = opciones.Formas.Where(f => f.Codigo != "13" && (f.Activo || f.Id == pago?.FormaPagoId)),
            bancos = opciones.Bancos.Where(b => b.Activo || b.Id == pago?.InstitucionBancariaId), cuentas });
    }

    [HttpGet("~/api/cuentas-por-pagar/{compraId:long}/pagos")]
    public async Task<IActionResult> ListarPagosProveedor(long compraId, CancellationToken ct, int pagina = 1, int tamano = 20)
    {
        if (!await PuedeVerCxP(ct)) return Forbid();
        var empresa = (await EmpresaAsync(ct)).Id;
        await using var tx = await db.IniciarTransaccionAsync(ct, System.Data.IsolationLevel.RepeatableRead);
        if (!await db.Compras.AnyAsync(c => c.EmpresaId == empresa && c.Id == compraId, ct)) return NotFound();
        var evidenciaAplicacion = JsonSerializer.Serialize(new { aplicaciones = new[] { new { compraId } } });
        var consulta = PagosProveedor(empresa).AsNoTracking().Where(p => p.Aplicaciones.Any(a => a.CompraId == compraId) ||
            db.Set<EventoPagoProveedor>().Any(e => e.EmpresaId == empresa && e.PagoId == p.Id &&
                EF.Functions.JsonContains(e.Despues, evidenciaAplicacion)));
        tamano = tamano is 10 or 20 or 50 ? tamano : 20;
        var total = await consulta.CountAsync(ct);
        pagina = Math.Clamp(pagina, 1, Math.Max(1, (int)Math.Ceiling(total / (double)tamano)));
        var pagos = await consulta.OrderByDescending(p => p.FechaPago).ThenByDescending(p => p.Id)
            .Skip((pagina - 1) * tamano).Take(tamano).ToArrayAsync(ct);
        var eventos = await HistorialPagos(empresa, pagos.Select(p => p.Id).ToArray(), ct);
        return Ok(new { items = pagos.Select(p => DetallePago(p, eventos[p.Id])), total, pagina, tamano });
    }

    [HttpGet("~/api/cuentas-por-pagar/pagos/{pagoId:long}")]
    public async Task<IActionResult> ConsultarPagoProveedor(long pagoId, CancellationToken ct)
    {
        if (!await PuedeVerCxP(ct)) return Forbid();
        var empresa = (await EmpresaAsync(ct)).Id;
        var pago = await PagosProveedor(empresa).AsNoTracking().SingleOrDefaultAsync(p => p.Id == pagoId, ct);
        return pago is null ? NotFound() : Ok(await DetallePagoAsync(pago, ct));
    }

    [HttpPost("~/api/cuentas-por-pagar/pagos")]
    public Task<IActionResult> CrearPagoProveedor(CapturaPagoProveedor datos, [FromServices] IDataProtectionProvider proteccion, CancellationToken ct) =>
        GuardarPagoProveedor(null, datos, proteccion, ct);

    [HttpPut("~/api/cuentas-por-pagar/pagos/{pagoId:long}")]
    public Task<IActionResult> CorregirPagoProveedor(long pagoId, CapturaPagoProveedor datos,
        [FromServices] IDataProtectionProvider proteccion, CancellationToken ct) =>
        GuardarPagoProveedor(pagoId, datos, proteccion, ct);

    private async Task<IActionResult> GuardarPagoProveedor(long? pagoId, CapturaPagoProveedor datos,
        IDataProtectionProvider proteccion, CancellationToken ct)
    {
        if (!await PuedeVerCxP(ct)) return Forbid();
        var empresa = (await EmpresaAsync(ct)).Id;
        if (datos.Clave == Guid.Empty || datos.CompraId <= 0 || (pagoId.HasValue && datos.Revision is null))
            throw Error("revision", "Vuelve a consultar la cuenta o el pago.");
        var motivo = TextoCompra(datos.Motivo, "motivo", 150);
        if (pagoId.HasValue && motivo is null) throw Error("motivo", "Escribe el motivo de la corrección.");
        var importe = LeerImporteProveedor(datos.Importe, "importe");
        var evidencia = TextoCompra(datos.Evidencia, "evidencia", 150);
        var referencia = TextoCompra(datos.Referencia, "referencia", 150);
        var movimiento = TextoCompra(datos.IdentificadorMovimiento, "identificadorMovimiento", 150);
        var justificacion = TextoCompra(datos.ComentarioReferenciaCompartida, "comentarioReferenciaCompartida", 150);
        var cuentaOrigen = TextoCompra(datos.CuentaOrigen, "cuentaOrigen", 150);
        var otro = TextoCompra(datos.OtroMedio, "otroMedio", 150);
        var comentario = TextoCompra(datos.Comentario, "comentario", 500);
        var hoy = DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, ZonaPagoProveedor));
        if (datos.FechaPago == default || datos.FechaPago > hoy) throw Error("fechaPago", "Selecciona la fecha real del pago, hasta hoy.");
        DateTime? instante = null;
        if (datos.FechaHora is not null || datos.ZonaHoraria is not null)
        {
            var fecha = ReglasFinancieras.FechaEfectiva(datos.FechaHora, datos.ZonaHoraria);
            if (DateOnly.FromDateTime(fecha.Date) != datos.FechaPago || fecha.UtcDateTime > DateTime.UtcNow)
                throw Error("fechaHora", "La hora debe corresponder a la fecha del pago y no estar en el futuro.");
            instante = fecha.UtcDateTime;
        }

        var capturas = datos.Aplicaciones ?? [];
        if (capturas.Length > 100 || capturas.Any(x => x is null || x.CompraId <= 0) ||
            capturas.Select(a => a.CompraId).Distinct().Count() != capturas.Length ||
            (!pagoId.HasValue && !capturas.Any(a => a.CompraId == datos.CompraId)))
            throw Error("aplicaciones", "Incluye una aplicación válida por factura.");
        var montos = capturas.ToDictionary(a => a.CompraId, a => LeerImporteProveedor(a.Importe, "aplicaciones"));
        if (montos.Values.Sum() > importe) throw Error("aplicaciones", "Lo aplicado supera el importe respaldado.");

        var actor = usuario.UserId!;
        var huella = HuellaEdicion(new { pagoId, datos });
        await using var tx = await db.IniciarTransaccionAsync(ct);
        await RecepcionCompra.BloquearAsync(db, $"pago-proveedor-clave:{empresa}:{datos.Clave}", ct);
        if (await ReintentoPago(empresa, datos.Clave, actor, huella, ct) is { } reintento) return reintento;

        var baseCompra = await db.Compras.AsNoTracking()
            .SingleOrDefaultAsync(c => c.EmpresaId == empresa && c.Id == datos.CompraId, ct);
        if (baseCompra is null) return NotFound();
        await RecepcionCompra.BloquearProveedorAsync(db, empresa, baseCompra.ProveedorId, ct);
        baseCompra = await db.Compras.Include(c => c.Proveedor)
            .SingleAsync(c => c.EmpresaId == empresa && c.Id == datos.CompraId, ct);
        var pago = pagoId.HasValue ? await PagosProveedor(empresa).SingleOrDefaultAsync(p => p.Id == pagoId, ct) : null;
        if (pagoId.HasValue && (pago is null || pago.ProveedorId != baseCompra.ProveedorId)) return NotFound();
        if (pago is not null && (pago.AnuladoEnUtc.HasValue || pago.Revision != datos.Revision)) throw PagoDesactualizado();
        if (datos.Moneda != baseCompra.Moneda || (pago is not null && pago.Moneda != datos.Moneda))
            throw Error("moneda", "Usa la misma moneda que figura en la factura y en el pago.");

        var refNormalizada = referencia?.ToUpperInvariant();
        var movNormalizado = movimiento?.ToUpperInvariant();
        if (datos.InstitucionBancariaId is null && (movimiento is not null || justificacion is not null))
            throw Error("identificadorMovimiento", "Selecciona el banco del movimiento.");
        if (datos.InstitucionBancariaId is long bancoId)
            await RecepcionCompra.BloquearAsync(db, $"pago-proveedor-banco:{empresa}:{bancoId}", ct);
        await db.BloquearCatalogoCobroAsync(datos.FormaPagoId, datos.InstitucionBancariaId, ct);
        var forma = await db.FormasPago.SingleOrDefaultAsync(f => f.Id == datos.FormaPagoId, ct);
        if (forma is null || (!forma.Activo && pago?.FormaPagoId != forma.Id) || forma.Codigo == "13" ||
            !FormasCobro.Oficiales.TryGetValue(forma.Codigo, out var regla))
            throw Error("formaPagoId", "Selecciona un medio de pago efectivo disponible.");
        var banco = datos.InstitucionBancariaId is long claveBanco
            ? await db.InstitucionesBancarias.SingleOrDefaultAsync(b => b.Id == claveBanco, ct) : null;
        if ((regla.Banco == FormasCobro.Obligatorio && banco is null) ||
            (datos.InstitucionBancariaId.HasValue && (banco is null || (!banco.Activo && pago?.InstitucionBancariaId != banco.Id) ||
            regla.Banco == FormasCobro.NoAplica)))
            throw Error("institucionBancariaId", "Selecciona un banco disponible para este medio.");
        if (regla.CuentaOrigenObligatoria && cuentaOrigen is null) throw Error("cuentaOrigen", "Indica la cuenta de origen.");
        if (regla.ReferenciaObligatoria && referencia is null) throw Error("referencia", "Indica la referencia del movimiento.");
        if (regla.OtroMedioObligatorio != (otro is not null)) throw Error("otroMedio", "Revisa la descripción del medio de pago.");

        var similares = PagosProveedor(empresa).AsNoTracking().Where(p => p.Id != pagoId &&
            p.InstitucionBancariaId == datos.InstitucionBancariaId);
        var evidenciaNormalizada = evidencia?.ToUpperInvariant();
        similares = banco is null
            ? similares.Where(p => evidenciaNormalizada != null && p.ProveedorId == baseCompra.ProveedorId &&
                p.EvidenciaNormalizada == evidenciaNormalizada)
            : similares.Where(p => p.ReferenciaNormalizada == refNormalizada && refNormalizada != null ||
                p.MovimientoNormalizado == movNormalizado && movNormalizado != null ||
                evidenciaNormalizada != null && p.EvidenciaNormalizada == evidenciaNormalizada);
        var coincidencias = await similares.OrderBy(p => p.Id).ToArrayAsync(ct);
        var identidadActual = pago is not null && pago.InstitucionBancariaId == datos.InstitucionBancariaId &&
            pago.ReferenciaNormalizada == refNormalizada && pago.MovimientoNormalizado == movNormalizado;
        if (coincidencias.Length > 0 && (!identidadActual || banco is null))
        {
            var comprobantes = proteccion.CreateProtector("TributoSV.CxP.ReferenciaCompartida.v1").ToTimeLimitedDataProtector();
            var revisionReferencia = HuellaEdicion(new { empresa, actor, pagoId, datos.CompraId, datos.Revision,
                datos.FechaPago, datos.Moneda, importe, datos.InstitucionBancariaId, refNormalizada, cuentaOrigen, capturas,
                coincidencias = coincidencias.Select(p => new { p.Id, p.Revision }) });
            var comprobado = false;
            try
            {
                comprobado = datos.ComprobanteReferenciaCompartida is string token &&
                    comprobantes.Unprotect(token) == revisionReferencia;
            }
            catch (CryptographicException) { }
            if (!comprobado || banco is null ||
            coincidencias.Any(p => (evidenciaNormalizada != null && p.EvidenciaNormalizada == evidenciaNormalizada &&
                    (movNormalizado == null || p.MovimientoNormalizado == null)) ||
                movNormalizado != null && p.MovimientoNormalizado == movNormalizado) ||
                movNormalizado is null || justificacion is null || coincidencias.Any(p => p.MovimientoNormalizado is null))
                return Conflict(new { codigo = "CXP_REFERENCIA_COINCIDENTE",
                detail = "Revisa los pagos que coinciden con esta referencia o respaldo.",
                comprobanteReferenciaCompartida = comprobantes.Protect(revisionReferencia, TimeSpan.FromMinutes(15)),
                coincidencias = coincidencias.Select(p => new { pagoId = p.Id, p.Referencia, p.IdentificadorMovimiento,
                    importe = ImporteCxP(p.Importe), porAplicar = ImporteCxP(p.AnuladoEnUtc.HasValue ? 0 : p.Importe - p.Aplicaciones.Sum(a => a.Importe)),
                    documentos = p.Aplicaciones.Select(a => a.Cuenta.Compra.NumeroControl).ToArray() }) });
        }
        if (justificacion is not null && movimiento is null) throw Error("identificadorMovimiento", "Indica el identificador verificable del movimiento.");

        var anteriores = pago?.Aplicaciones.ToDictionary(a => a.CompraId) ?? [];
        var ids = anteriores.Keys.Union(montos.Keys).ToArray();
        var compras = await db.Compras.Include(c => c.CuentaPorPagar)
            .Where(c => c.EmpresaId == empresa && c.ProveedorId == baseCompra.ProveedorId && ids.Contains(c.Id))
            .ToDictionaryAsync(c => c.Id, ct);
        var otrosPagos = await AplicacionesVigentes(empresa).Where(a => ids.Contains(a.CompraId) && a.PagoId != pagoId)
            .GroupBy(a => a.CompraId).ToDictionaryAsync(g => g.Key, g => g.Sum(a => a.Importe), ct);
        foreach (var captura in capturas)
        {
            if (!compras.TryGetValue(captura.CompraId, out var compra) || compra.Moneda != datos.Moneda ||
                compra.Ambiente == "00" || compra.Total <= 0)
                throw Error("aplicaciones", "Selecciona facturas elegibles del mismo proveedor y moneda.");
            if ((compra.CuentaPorPagar?.Revision ?? 0) != captura.Revision || compra.RevisionEdicion != captura.RevisionCompra)
                throw PagoDesactualizado();
            if (datos.FechaPago < compra.FechaEmision && comentario is null)
                throw Error("comentario", "Explica cómo se aplicó el pago anterior a la emisión de la factura.");
            if (otrosPagos.GetValueOrDefault(compra.Id) + montos[compra.Id] > compra.Total)
                throw Error("aplicaciones", "El importe supera lo disponible en una de las facturas.");
        }

        var antes = pago is null ? null : SerializarPago(pago);
        if (pago is null)
        {
            pago = new PagoProveedor { EmpresaId = empresa, Proveedor = baseCompra.Proveedor };
            db.Add(pago);
        }
        pago.Moneda = baseCompra.Moneda;
        pago.Importe = importe;
        pago.FechaPago = datos.FechaPago;
        pago.FechaHoraUtc = instante;
        pago.ZonaHoraria = datos.ZonaHoraria;
        pago.FormaPago = forma;
        pago.InstitucionBancaria = banco;
        pago.CuentaOrigen = cuentaOrigen;
        pago.Referencia = referencia;
        pago.ReferenciaNormalizada = refNormalizada;
        pago.Evidencia = evidencia;
        pago.EvidenciaNormalizada = evidenciaNormalizada;
        pago.IdentificadorMovimiento = movimiento;
        pago.MovimientoNormalizado = movNormalizado;
        pago.ComentarioReferenciaCompartida = justificacion ?? (identidadActual ? pago.ComentarioReferenciaCompartida : null);
        pago.OtroMedio = otro;
        pago.Comentario = comentario;
        pago.Revision++;
        foreach (var compra in compras.Values)
        {
            compra.CuentaPorPagar ??= new CuentaPorPagar { EmpresaId = empresa, CompraId = compra.Id,
                Compra = compra, Estado = CuentaPorPagar.PorConciliar };
            compra.CuentaPorPagar.Revision++;
            if (!montos.TryGetValue(compra.Id, out var monto))
            {
                db.Remove(anteriores[compra.Id]);
                pago.Aplicaciones.Remove(anteriores[compra.Id]);
            }
            else if (anteriores.TryGetValue(compra.Id, out var anterior)) anterior.Importe = monto;
            else pago.Aplicaciones.Add(new AplicacionPagoProveedor { EmpresaId = empresa, CompraId = compra.Id,
                Cuenta = compra.CuentaPorPagar, Importe = monto });
        }

        await db.SaveChangesAsync(ct);
        RegistrarEventoPago(pago, datos.Clave, huella, actor, pagoId.HasValue ? "corregido" : "registrado", motivo, antes);
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        var resultado = await PagosProveedor(empresa).AsNoTracking().SingleAsync(p => p.Id == pago.Id, ct);
        var detalle = await DetallePagoAsync(resultado, ct);
        return pagoId.HasValue ? Ok(detalle) : CreatedAtAction(nameof(ConsultarPagoProveedor), new { pagoId = pago.Id }, detalle);
    }

    [HttpPost("~/api/cuentas-por-pagar/pagos/{pagoId:long}/anulacion")]
    public async Task<IActionResult> AnularPago(long pagoId, AnularPagoProveedor datos, CancellationToken ct)
    {
        if (!await PuedeVerCxP(ct)) return Forbid();
        var empresa = (await EmpresaAsync(ct)).Id;
        var motivo = TextoCompra(datos.Motivo, "motivo", 150) ?? throw Error("motivo", "Indica el motivo de anulación.");
        if (datos.Clave == Guid.Empty) throw PagoDesactualizado();
        var actor = usuario.UserId!;
        var huella = HuellaEdicion(new { pagoId, datos });
        await using var tx = await db.IniciarTransaccionAsync(ct);
        await RecepcionCompra.BloquearAsync(db, $"pago-proveedor-clave:{empresa}:{datos.Clave}", ct);
        if (await ReintentoPago(empresa, datos.Clave, actor, huella, ct) is { } repetido) return repetido;
        var proveedor = await db.Set<PagoProveedor>().Where(p => p.EmpresaId == empresa && p.Id == pagoId)
            .Select(p => (long?)p.ProveedorId).SingleOrDefaultAsync(ct);
        if (proveedor is null) return NotFound();
        await RecepcionCompra.BloquearProveedorAsync(db, empresa, proveedor.Value, ct);
        var pago = await PagosProveedor(empresa).SingleAsync(p => p.Id == pagoId, ct);
        if (pago.Revision != datos.Revision || pago.AnuladoEnUtc.HasValue) throw PagoDesactualizado();
        if (pago.InstitucionBancariaId is long banco)
            await RecepcionCompra.BloquearAsync(db, $"pago-proveedor-banco:{empresa}:{banco}", ct);
        var antes = SerializarPago(pago);
        pago.AnuladoEnUtc = DateTime.UtcNow;
        pago.Revision++;
        foreach (var aplicacion in pago.Aplicaciones) aplicacion.Cuenta.Revision++;
        RegistrarEventoPago(pago, datos.Clave, huella, actor, "anulado", motivo, antes);
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return Ok(await DetallePagoAsync(pago, ct));
    }
}
