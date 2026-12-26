using System.Security.Cryptography;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TributoSV.Domain.Entities;
using TributoSV.Domain.Exceptions;
using TributoSV.Infrastructure.Identity;

namespace TributoSV.Api.Controllers;

public sealed partial class PresupuestosController
{
    public sealed record CapturaAsignacion(Guid Clave, Guid RevisionPresupuesto, Guid RevisionAnticipo, int RevisionCompra,
        long PresupuestoLineaId, long CompraLineaId,
        [property: JsonNumberHandling(JsonNumberHandling.AllowReadingFromString)] decimal Cantidad,
        string? UnidadVerificada, long? AsignacionId, string? Motivo, string? EvidenciaUnidad, long? RevisionAsignacion);

    [HttpGet("{id:long}/adquisicion")]
    [Authorize(Policy = RequisitoAccesoCuenta.Compras)]
    public async Task<IActionResult> ConsultarAdquisicion(long id, CancellationToken ct)
    {
        if (await EmpresaAnticipo(ct) is not long empresa) return Forbid();
        await using var tx = await db.IniciarTransaccionAsync(ct, System.Data.IsolationLevel.RepeatableRead);
        var version = await db.Presupuestos.AsNoTracking().Include(x => x.Lineas)
            .SingleOrDefaultAsync(x => x.EmpresaId == empresa && x.Id == id, ct);
        if (version is null) return NotFound();
        var anticipo = await db.Set<AnticipoPresupuesto>().AsNoTracking()
            .SingleOrDefaultAsync(x => x.EmpresaId == empresa && x.PresupuestoId == id, ct);
        var facturado = await VentasDelGrupo(version).AnyAsync(ct);
        var puedeVincular = !facturado && anticipo is not null && !Vencido(version.ValidoHasta)
            && (await UltimaAprobada(version, ct))?.Id == id;
        var asignaciones = await Abastecimiento.Consultar(db, empresa, null, id, ct);
        var acumuladas = asignaciones.ToLookup(x => x.PresupuestoLineaId);
        var historial = await db.Set<CambioAsignacionBajoPedido>().AsNoTracking()
            .Where(x => x.EmpresaId == empresa && x.Asignacion.PresupuestoId == id)
            .OrderByDescending(x => x.Id).Select(x => new { x.Id, x.AsignacionId, x.FechaUtc, x.Motivo, x.Anterior, x.Nueva,
                autor = db.Users.Where(u => u.Id == x.Actor).Select(u => u.NombreCompleto ?? u.Email).FirstOrDefault() ?? x.Actor
            }).ToArrayAsync(ct);
        var productos = version.Lineas.Select(x => x.ProductoId).OfType<long>().Distinct().ToArray();
        var controles = await db.Productos.AsNoTracking().Where(x => x.EmpresaId == empresa && productos.Contains(x.Id))
            .ToDictionaryAsync(x => x.Id, x => x.TipoControlInventario, ct);
        var lineas = version.Lineas.OrderBy(x => x.Posicion).Select(x =>
            {
                var asignada = acumuladas[x.Id].Sum(a => decimal.Parse(a.Cantidad, System.Globalization.CultureInfo.InvariantCulture));
                var recibida = acumuladas[x.Id].Sum(a => decimal.Parse(a.Recibida, System.Globalization.CultureInfo.InvariantCulture));
                var control = x.ProductoId is long producto ? controles.GetValueOrDefault(producto) : null;
                var inventariable = control is "NINGUNO" or "LOTE" or "SERIE";
                var motivoNoVinculable = inventariable ? null : x.ProductoId is null ? "Un comentario no requiere recepción."
                    : control == "SERVICIO" ? "Un servicio no requiere recepción de inventario."
                    : "El producto necesita un tipo de control compatible con la recepción.";
                return new { x.Id, x.ProductoId, descripcion = x.Nombre ?? "Comentario", inventariable, motivoNoVinculable,
                    aprobada = Abastecimiento.Exacta(x.Cantidad.GetValueOrDefault()),
                    asignada = Abastecimiento.Exacta(asignada), recibida = Abastecimiento.Exacta(recibida),
                    pendiente = Abastecimiento.Exacta(asignada - recibida) };
            }).ToArray();
        return Ok(new { presupuestoId = id, version.NumeroVersion, revisionPresupuesto = version.Revision,
            revisionAnticipo = anticipo?.Revision, puedeVincular,
            motivo = puedeVincular ? null : facturado ? "Este presupuesto ya se facturó. Consulta los vínculos existentes."
                : anticipo is null ? "Esta versión no tiene un anticipo confirmado."
                : "Puedes recibir lo que ya se vinculó a esta versión. Las asignaciones nuevas están cerradas.",
            lineas, asignaciones, historial = historial.Select(x => new { x.Id, x.AsignacionId, x.autor, x.FechaUtc, x.Motivo,
                cantidadAnterior = Abastecimiento.Exacta(x.Anterior), cantidadNueva = Abastecimiento.Exacta(x.Nueva) }) });
    }

    [HttpPost("{id:long}/adquisicion/vinculos")]
    [Authorize(Policy = RequisitoAccesoCuenta.Compras)]
    public async Task<IActionResult> VincularCompra(long id, CapturaAsignacion datos, CancellationToken ct)
    {
        if (await EmpresaAnticipo(ct) is not long empresa) return Forbid();
        if (datos.Clave == Guid.Empty) throw Error("clave", "Vuelve a revisar la asignación.");
        if (datos.Cantidad < 0 || datos.Cantidad >= 1000000000000m || datos.Cantidad.Scale > 4 ||
            (datos.Cantidad == 0 && datos.AsignacionId is null))
            throw Error("cantidad", "Escribe una cantidad válida con hasta cuatro decimales.");
        var unidad = datos.UnidadVerificada?.Trim();
        var motivo = datos.Motivo?.Trim();
        var evidencia = datos.EvidenciaUnidad?.Trim();
        if (string.IsNullOrEmpty(unidad) || unidad.Length > 60)
            throw Error("unidadVerificada", "Indica la unidad comprobada.");
        if (motivo?.Length > 500 || (datos.AsignacionId.HasValue && string.IsNullOrEmpty(motivo)))
            throw Error("motivo", "Indica el motivo de la corrección en hasta 500 caracteres.");
        if (evidencia?.Length > 500) throw Error("evidenciaUnidad", "Describe el respaldo en hasta 500 caracteres.");

        var versiones = db.Presupuestos.AsNoTracking().Where(x => x.EmpresaId == empresa);
        var version = await versiones.SingleOrDefaultAsync(x => x.Id == id, ct);
        if (version is null) return NotFound();
        var actor = usuario.UserId!;
        var huella = Convert.ToHexString(SHA256.HashData(JsonSerializer.SerializeToUtf8Bytes(new { id, datos })));
        await using var tx = await db.IniciarTransaccionAsync(ct);
        await RecepcionCompra.BloquearAsync(db, $"presupuesto-version:{empresa}:{version.GrupoVersion}", ct);
        await RecepcionCompra.BloquearAsync(db, $"asignacion-compra:{empresa}:{datos.Clave}", ct);
        var previa = await db.Set<CambioAsignacionBajoPedido>().AsNoTracking().Include(x => x.Asignacion)
            .SingleOrDefaultAsync(x => x.EmpresaId == empresa && x.Clave == datos.Clave, ct);
        if (previa is not null)
        {
            if (previa.Actor != actor || previa.Huella != huella)
                throw CambioAsignacion();
            return Ok(new { previa.Asignacion.AdquisicionId, previa.AsignacionId });
        }

        if (await VentasDelGrupo(version).AnyAsync(ct))
            throw new ConflictException("Este presupuesto ya se facturó. Consulta los vínculos existentes.", "VENTA_EXISTENTE");

        var compras = db.Compras.AsNoTracking().Where(x => x.EmpresaId == empresa && x.Ambiente != "00" &&
            x.Lineas.Any(l => l.Id == datos.CompraLineaId));
        var compra = await compras.SingleOrDefaultAsync(ct);
        if (compra is null) return NotFound();
        await RecepcionCompra.BloquearCompraAsync(db, compra, ct);
        compra = await compras.Include(x => x.Lineas).SingleOrDefaultAsync(ct);
        if (compra is null || compra.RevisionEdicion != datos.RevisionCompra) throw CambioAsignacion();
        version = await versiones.Include(x => x.Lineas).SingleAsync(x => x.Id == id, ct);
        var anticipo = await db.Set<AnticipoPresupuesto>().AsNoTracking()
            .SingleOrDefaultAsync(x => x.EmpresaId == empresa && x.PresupuestoId == id, ct);
        if (anticipo is null || anticipo.Revision != datos.RevisionAnticipo || version.Revision != datos.RevisionPresupuesto)
            throw CambioAsignacion();

        var linea = version.Lineas.SingleOrDefault(x => x.Id == datos.PresupuestoLineaId);
        var documentada = compra.Lineas.Single(x => x.Id == datos.CompraLineaId);
        if (linea?.ProductoId is not long productoId || linea.Cantidad is not decimal aprobada ||
            documentada.Destino != LineaCompra.Inventario)
            throw Error("compraLineaId", "Selecciona una línea inventariable y el producto del presupuesto.");
        var producto = await db.BloquearProductoInventarioAsync(empresa, productoId, ct);
        if (producto?.TipoControlInventario is not ("NINGUNO" or "LOTE" or "SERIE"))
            throw Error("presupuestoLineaId", "El producto no admite recepción de inventario.");
        if (producto.TipoControlInventario == "SERIE" && decimal.Truncate(datos.Cantidad) != datos.Cantidad)
            throw Error("cantidad", "Escribe un número entero de unidades para este producto.");
        if (linea.UnidadCodigo is null || producto?.UnidadCodigo != linea.UnidadCodigo || unidad != linea.UnidadCodigo)
            throw Error("unidadVerificada", "La unidad debe coincidir con la del presupuesto y la ficha del producto.");

        var unidadNormal = RecepcionCompra.Normalizar(unidad);
        if (documentada.Unidad is null ? string.IsNullOrEmpty(evidencia) :
            RecepcionCompra.Normalizar(documentada.Unidad) != unidadNormal)
            throw Error("unidadVerificada", "Verifica que la unidad coincida con la factura o indica su respaldo.");

        var asignaciones = db.Set<AsignacionBajoPedido>().Where(x => x.EmpresaId == empresa);
        var actual = await asignaciones.SingleOrDefaultAsync(x =>
            x.PresupuestoLineaId == linea.Id && x.CompraLineaId == documentada.Id, ct);
        if (datos.AsignacionId.HasValue && actual?.Id != datos.AsignacionId ||
            !datos.AsignacionId.HasValue && actual?.Cantidad > 0)
            throw CambioAsignacion();
        if (datos.AsignacionId is long idAsignacion && datos.RevisionAsignacion !=
            await db.Set<CambioAsignacionBajoPedido>().Where(x => x.EmpresaId == empresa && x.AsignacionId == idAsignacion)
                .MaxAsync(x => x.Id, ct))
            throw CambioAsignacion();
        var anterior = actual?.Cantidad ?? 0;
        if (datos.Cantidad == anterior) throw Error("cantidad", "Escribe una cantidad distinta para guardar el cambio.");
        if (datos.Cantidad > anterior && (Vencido(version.ValidoHasta) || (await UltimaAprobada(version, ct))?.Id != id))
            throw CambioAsignacion();
        if (actual is not null && RecepcionCompra.Normalizar(actual.Unidad) != unidadNormal)
            throw Error("unidadVerificada", "Conserva la unidad ya verificada en esta asignación.");

        var disputadas = asignaciones.Where(x => x.Cantidad > 0);
        var idActual = actual?.Id ?? 0;
        var otras = disputadas.Where(x => x.Id != idActual);
        if (datos.Cantidad > 0 && (await otras.AnyAsync(x =>
            (x.PresupuestoLineaId == linea.Id && x.Unidad.ToUpper() != unidadNormal) ||
            (x.CompraLineaId == documentada.Id && (x.PresupuestoLinea.ProductoId != productoId || x.Unidad.ToUpper() != unidadNormal)), ct)))
            throw Error("unidadVerificada", "Revisa el producto y la unidad ya verificados para estas líneas.");

        var recibidas = Abastecimiento.Distribuciones(db, empresa);
        var recibidaAsignacion = await recibidas.Where(x => x.AsignacionId == idActual).SumAsync(x => x.Cantidad, ct);
        if (datos.Cantidad < recibidaAsignacion)
            throw Error("cantidad", "La cantidad no puede quedar por debajo de lo ya recibido.");
        var fisica = (await RecepcionCompra.RecibidasAsync(db, empresa, [compra.Id], ct)).GetValueOrDefault(documentada.Id);
        var atribuida = await recibidas.Where(x => x.CompraLineaId == documentada.Id).SumAsync(x => x.Cantidad, ct);
        var totalCompra = await otras.Where(x => x.CompraLineaId == documentada.Id).SumAsync(x => x.Cantidad, ct);
        var totalOferta = await otras.Where(x => x.PresupuestoLineaId == linea.Id).SumAsync(x => x.Cantidad, ct);
        if (totalCompra + datos.Cantidad + fisica - atribuida > documentada.Cantidad || totalOferta + datos.Cantidad > aprobada)
            throw Error("cantidad", "La cantidad supera lo disponible en la compra o en el presupuesto.");

        var ahora = DateTime.UtcNow;
        var adquisicion = await db.Set<AdquisicionBajoPedido>().SingleOrDefaultAsync(x =>
            x.EmpresaId == empresa && x.AnticipoId == anticipo.Id, ct);
        if (adquisicion is null)
        {
            adquisicion = new AdquisicionBajoPedido { EmpresaId = empresa, PresupuestoId = id,
                AnticipoId = anticipo.Id, Actor = actor, FechaUtc = ahora };
            db.Add(adquisicion);
        }
        if (actual is null)
        {
            actual = new AsignacionBajoPedido { EmpresaId = empresa, PresupuestoId = id, Adquisicion = adquisicion,
                PresupuestoLineaId = linea.Id, CompraId = compra.Id, CompraLineaId = documentada.Id, Unidad = unidad };
            db.Add(actual);
        }
        actual.Cantidad = datos.Cantidad;
        db.Add(new CambioAsignacionBajoPedido { EmpresaId = empresa, Asignacion = actual, Clave = datos.Clave,
            Huella = huella, Actor = actor, FechaUtc = ahora, Motivo = motivo, EvidenciaUnidad = evidencia,
            Anterior = anterior, Nueva = datos.Cantidad });
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return Ok(new { actual.AdquisicionId, asignacionId = actual.Id });
    }

    private static ConflictException CambioAsignacion() => new(
        "La compra o el presupuesto cambió. Revisa las cantidades antes de continuar.", "ADQUISICION_CAMBIO");
}
