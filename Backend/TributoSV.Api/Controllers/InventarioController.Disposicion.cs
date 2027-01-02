using System.Globalization;
using System.Data;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TributoSV.Domain.Entities;
using TributoSV.Domain.Exceptions;
using TributoSV.Infrastructure.Persistence;

namespace TributoSV.Api.Controllers;

public sealed record CapturaDisposicionInventario(Guid Clave, string? Revision, long IngresoLineaId,
    string? Accion, string? Cantidad, string? Motivo, string? Responsable, string? Evidencia, bool VerificacionFisica);
public sealed record CapturaInversoInventario(Guid Clave, string? Revision, string? Motivo, string? Responsable,
    string? Evidencia, bool VerificacionFisica);

public sealed partial class InventarioController
{
    [HttpGet("conteos-ajustes/{id:long}")]
    public async Task<IActionResult> DetalleOperacionInventario(long id, CancellationToken ct)
    {
        var empresa = await EmpresaAsync(ct);
        var operacion = await db.Set<OperacionInventario>().AsNoTracking().Where(x => x.EmpresaId == empresa && x.Id == id)
            .Select(x => new { x.Id, x.Tipo, x.Fecha, x.ConfirmadoEnUtc, x.ActorId, x.Motivo, x.Responsable, x.Evidencia, x.InversaDeId, x.EstanteId, x.RevisionInventario,
                lineas = x.Lineas.OrderBy(l => l.Id).Select(l => new { l.IngresoLineaId, l.IngresoDerivadoLineaId, l.Cantidad, l.IngresoLinea.Unidad,
                    l.IngresoLinea.ProductoId, l.IngresoLinea.IngresoId, l.IngresoLinea.EstanteId,
                    Codigo = l.IngresoLinea.Producto.Codigo, Nombre = l.IngresoLinea.Producto.Nombre,
                    FechaOrigen = l.IngresoLinea.FechaIngresoOriginal ?? l.IngresoLinea.Ingreso.FechaRecepcion,
                    l.IngresoLinea.Lote, l.IngresoLinea.Serie, l.IngresoLinea.Caducidad, l.IngresoLinea.CostoUnitario }).ToArray(),
                conteos = x.Conteos.OrderBy(c => c.Id).Select(c => new { c.ProductoId, c.Unidad, c.FisicoReferencia, c.Contado, c.Estado }).ToArray() }).SingleOrDefaultAsync(ct);
        if (operacion is null) return NotFound();
        return Ok(new { operacion.Id, operacion.Tipo, operacion.Fecha, operacion.ConfirmadoEnUtc, operacion.ActorId,
            operacion.Motivo, operacion.Responsable, operacion.Evidencia, operacion.InversaDeId, operacion.EstanteId, operacion.RevisionInventario,
            conteos = operacion.conteos.Select(c => new { c.ProductoId, c.Unidad, fisicoReferencia = Abastecimiento.Exacta(c.FisicoReferencia),
                contado = c.Contado is { } cantidad ? Abastecimiento.Exacta(cantidad) : null,
                diferencia = c.Contado is { } contado ? Abastecimiento.Exacta(contado - c.FisicoReferencia) : null, c.Estado }),
            lineas = operacion.lineas.Select(l => new { l.IngresoLineaId, l.IngresoDerivadoLineaId, l.ProductoId, l.IngresoId, l.EstanteId,
                l.Codigo, l.Nombre, l.FechaOrigen, cantidad = Abastecimiento.Exacta(l.Cantidad),
                l.Unidad, l.Lote, l.Serie, l.Caducidad, costoUnitario = Abastecimiento.Exacta(l.CostoUnitario) }) });
    }

    [HttpGet("conteos-ajustes")]
    public async Task<IActionResult> HistorialOperacionesInventario(int pagina, int tamano, DateOnly? desde, DateOnly? hasta,
        long? estanteId, long? productoId, string? tipo, CancellationToken ct)
    {
        var empresa = await EmpresaAsync(ct);
        if (desde > hasta) throw Error("desde", "La fecha inicial debe ser anterior o igual a la final.");
        if (tipo is not (null or "" or "conteo" or "baja" or "recuperacion" or "inverso"))
            throw Error("tipo", "Selecciona un tipo válido.");
        await using var tx = await db.IniciarTransaccionAsync(ct, IsolationLevel.RepeatableRead);
        var consulta = db.Set<OperacionInventario>().AsNoTracking().Where(x => x.EmpresaId == empresa);
        if (desde is { } inicio) consulta = consulta.Where(x => x.Fecha >= inicio);
        if (hasta is { } fin) consulta = consulta.Where(x => x.Fecha <= fin);
        if (tipo is { Length: > 0 }) consulta = consulta.Where(x => x.Tipo == tipo);
        if (estanteId is { } estante) consulta = consulta.Where(x => x.EstanteId == estante || x.Lineas.Any(l => l.IngresoLinea.EstanteId == estante));
        if (productoId is { } producto) consulta = consulta.Where(x => x.Conteos.Any(c => c.ProductoId == producto) || x.Lineas.Any(l => l.IngresoLinea.ProductoId == producto));
        var total = await consulta.CountAsync(ct);
        (pagina, tamano) = PaginaDevolucion(pagina, tamano, total);
        var items = await consulta.OrderByDescending(x => x.ConfirmadoEnUtc).ThenByDescending(x => x.Id)
            .Skip((pagina - 1) * tamano).Take(tamano).Select(x => new { x.Id, x.Tipo, x.Fecha, x.ConfirmadoEnUtc,
                x.Motivo, x.Responsable, x.ActorId, x.InversaDeId }).ToArrayAsync(ct);
        await tx.CommitAsync(ct);
        return Ok(new { items, total, pagina, tamano });
    }

    private async Task<(LineaIngresoInventario Linea, decimal Saldo, string Revision)?> PosicionDisposicion(long empresa, long id, CancellationToken ct)
    {
        var linea = await db.LineasIngresoInventario.AsNoTracking().Include(x => x.Ingreso).Include(x => x.DevolucionCliente)
            .Include(x => x.ReintegroInvalidacion).SingleOrDefaultAsync(x => x.EmpresaId == empresa && x.Id == id && x.PendienteDisposicion, ct);
        if (linea is null || (linea.DevolucionCliente is null && linea.ReintegroInvalidacion is null)) return null;
        var saldo = await db.LineasIngresoInventario.AsNoTracking().Where(x => x.EmpresaId == empresa && x.Id == id)
            .ConSaldoCalculado().Select(x => x.Fisico).SingleAsync(ct);
        var salidas = await db.Set<LineaSalidaInterna>().Where(x => x.EmpresaId == empresa && x.IngresoLineaId == id).OrderBy(x => x.Id)
            .Select(x => new { x.Id, x.Cantidad }).ToArrayAsync(ct);
        var descargos = await db.Set<DescargoVenta>().Where(x => x.EmpresaId == empresa && x.IngresoLineaId == id).OrderBy(x => x.Id)
            .Select(x => new { x.Id, x.Cantidad }).ToArrayAsync(ct);
        var operaciones = await db.Set<LineaOperacionInventario>().Where(x => x.EmpresaId == empresa && x.IngresoLineaId == id).OrderBy(x => x.Id)
            .Select(x => new { x.Id, x.Cantidad, x.EsContrapartidaDerivada, x.Operacion.Tipo }).ToArrayAsync(ct);
        var revision = Huella(new { empresa, id, linea.Cantidad, linea.PendienteDisposicion, linea.ProductoId, linea.BodegaId,
            linea.EstanteId, linea.Control, linea.Unidad, linea.Lote, linea.Serie, linea.Caducidad, linea.CostoUnitario,
            linea.FechaIngresoOriginal, linea.Ingreso.FechaRecepcion, saldo, salidas, descargos, operaciones });
        return (linea, saldo, revision);
    }

    [HttpGet("conteos-ajustes/pendientes/{ingresoLineaId:long}")]
    public async Task<IActionResult> DetallePendienteConteo(long ingresoLineaId, CancellationToken ct)
    {
        var empresa = await EmpresaAsync(ct);
        await using var tx = await db.IniciarTransaccionAsync(ct, IsolationLevel.RepeatableRead);
        var posicion = await PosicionDisposicion(empresa, ingresoLineaId, ct);
        if (posicion is null) return NotFound();
        var (linea, saldo, revision) = posicion.Value;
        await tx.CommitAsync(ct);
        return Ok(new { ingresoLineaId, revision, pendiente = Abastecimiento.Exacta(saldo), linea.ProductoId,
            linea.EstanteId, linea.Unidad, linea.Lote, linea.Serie, linea.Caducidad, costoUnitario = Abastecimiento.Exacta(linea.CostoUnitario) });
    }

    [HttpPost("conteos-ajustes/disposiciones")]
    public async Task<IActionResult> RegistrarDisposicionInventario(CapturaDisposicionInventario solicitud, CancellationToken ct)
    {
        var empresa = await EmpresaAsync(ct);
        var actor = usuario.UserId!;
        var motivo = TextoBreve(solicitud.Motivo, 500, "motivo", "el motivo") ?? throw Error("motivo", "Ingresa el motivo.");
        var responsable = TextoBreve(solicitud.Responsable, 120, "responsable", "el responsable") ?? throw Error("responsable", "Ingresa el responsable.");
        var evidencia = TextoBreve(solicitud.Evidencia, 500, "evidencia", "la evidencia");
        if (solicitud.Clave == Guid.Empty || !solicitud.VerificacionFisica || solicitud.Accion is not ("baja" or "recuperacion") ||
            solicitud.Cantidad is not { } textoCantidad || !Regex.IsMatch(textoCantidad, @"^\d{1,14}(?:\.\d{1,4})?$") ||
            !decimal.TryParse(textoCantidad, NumberStyles.AllowDecimalPoint, CultureInfo.InvariantCulture, out var cantidad) ||
            cantidad <= 0 || cantidad >= 100000000000000m || Escala(cantidad) > 4 || string.IsNullOrWhiteSpace(solicitud.Revision) ||
            (solicitud.Accion == "recuperacion" && evidencia is null))
            throw Error("cantidad", "Verifica físicamente e indica una cantidad válida; la recuperación requiere evidencia.");
        var huella = Huella(solicitud);
        await using var tx = await db.IniciarTransaccionAsync(ct);
        await RecepcionCompra.BloquearAsync(db, $"operacion-inventario:{empresa}:{solicitud.Clave}", ct);
        var previo = await db.Set<OperacionInventario>().AsNoTracking().SingleOrDefaultAsync(x => x.EmpresaId == empresa && x.Clave == solicitud.Clave, ct);
        if (previo is not null)
        {
            if (previo.ActorId != actor || previo.Huella != huella) throw new ConflictException("La clave corresponde a otra operación.", "DISPOSICION_CLAVE");
            return Ok(new { previo.Id, repetido = true });
        }
        var posicionInicial = await PosicionDisposicion(empresa, solicitud.IngresoLineaId, ct);
        if (posicionInicial is null) return NotFound();
        await BloquearUbicacionesAsync(empresa, [posicionInicial.Value.Linea.EstanteId], ct);
        await db.BloquearProductoInventarioAsync(empresa, posicionInicial.Value.Linea.ProductoId, ct);
        var posicion = await PosicionDisposicion(empresa, solicitud.IngresoLineaId, ct);
        if (posicion is null) return NotFound();
        if (posicion.Value.Revision != solicitud.Revision)
            throw new ConflictException("El inventario cambió. Actualiza y revisa la posición.", "DISPOSICION_CAMBIO");
        if (cantidad > posicion.Value.Saldo || (posicion.Value.Linea.Serie != null && cantidad != 1m))
            throw new ConflictException("La cantidad excede el pendiente disponible.", "DISPOSICION_SALDO");
        var ahora = DateTime.UtcNow;
        var hoy = FechaSalidaInterna(ahora);
        var origen = posicion.Value.Linea;
        LineaIngresoInventario? derivada = null;
        if (solicitud.Accion == "recuperacion")
        {
            if (origen.Caducidad is { } caducidad && caducidad < hoy)
                throw new ConflictException("El lote está vencido y no puede recuperarse como disponible.", "DISPOSICION_VENCIDA");
            if (origen.Serie is { } serie && await db.ConSaldoFisico(empresa).AnyAsync(x => x.ProductoId == origen.ProductoId && x.Id != origen.Id &&
                x.Serie != null && x.Serie.ToUpper() == serie.ToUpper(), ct))
                throw new ConflictException("La serie ya está físicamente en inventario.", "DISPOSICION_SERIE");
            derivada = new LineaIngresoInventario { EmpresaId = empresa, ProductoId = origen.ProductoId, BodegaId = origen.BodegaId,
                EstanteId = origen.EstanteId, Control = origen.Control, Cantidad = cantidad, Unidad = origen.Unidad,
                CostoUnitario = origen.CostoUnitario, Lote = origen.Lote, Serie = origen.Serie, Caducidad = origen.Caducidad,
                PaisCodigo = origen.PaisCodigo, FechaIngresoOriginal = origen.FechaIngresoOriginal ?? origen.Ingreso.FechaRecepcion,
                EsRecuperacion = true };
            db.IngresosInventario.Add(new IngresoInventario { EmpresaId = empresa, Clave = Guid.NewGuid(), Huella = huella,
                FechaRecepcion = hoy, ConfirmadoPor = actor, ConfirmadoEnUtc = ahora, Lineas = [derivada] });
        }
        var operacion = new OperacionInventario { EmpresaId = empresa, Clave = solicitud.Clave, Huella = huella, Tipo = solicitud.Accion!,
            Motivo = motivo, Responsable = responsable, Evidencia = evidencia, ActorId = actor, Fecha = FechaSalidaInterna(ahora),
            ConfirmadoEnUtc = ahora, Lineas = [new LineaOperacionInventario { EmpresaId = empresa, IngresoLineaId = solicitud.IngresoLineaId,
                IngresoDerivadoLinea = derivada, Cantidad = cantidad }] };
        db.Add(operacion);
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return Created($"/api/inventario/conteos-ajustes/{operacion.Id}", new { operacion.Id, repetido = false });
    }

    [HttpPost("conteos-ajustes/{id:long}/inverso")]
    public async Task<IActionResult> RevertirBajaInventario(long id, CapturaInversoInventario solicitud, CancellationToken ct)
    {
        var empresa = await EmpresaAsync(ct);
        var actor = usuario.UserId!;
        var motivo = TextoBreve(solicitud.Motivo, 500, "motivo", "el motivo") ?? throw Error("motivo", "Ingresa el motivo.");
        var responsable = TextoBreve(solicitud.Responsable, 120, "responsable", "el responsable") ?? throw Error("responsable", "Ingresa el responsable.");
        var evidencia = TextoBreve(solicitud.Evidencia, 500, "evidencia", "la evidencia") ?? throw Error("evidencia", "Documenta la verificación física.");
        if (solicitud.Clave == Guid.Empty || !solicitud.VerificacionFisica || string.IsNullOrWhiteSpace(solicitud.Revision))
            throw Error("revision", "Verifica físicamente y revisa la posición.");
        var huella = Huella(new { id, solicitud });
        await using var tx = await db.IniciarTransaccionAsync(ct);
        await RecepcionCompra.BloquearAsync(db, $"operacion-inventario:{empresa}:{solicitud.Clave}", ct);
        var previo = await db.Set<OperacionInventario>().AsNoTracking().SingleOrDefaultAsync(x => x.EmpresaId == empresa && x.Clave == solicitud.Clave, ct);
        if (previo is not null)
        {
            if (previo.ActorId != actor || previo.Huella != huella) throw new ConflictException("La clave corresponde a otra operación.", "DISPOSICION_CLAVE");
            return Ok(new { previo.Id, repetido = true });
        }
        var original = await db.Set<OperacionInventario>().AsNoTracking().Include(x => x.Lineas)
            .SingleOrDefaultAsync(x => x.EmpresaId == empresa && x.Id == id && (x.Tipo == "baja" || x.Tipo == "recuperacion" || x.Tipo == "conteo"), ct);
        if (original is null) return NotFound();
        if (original.Tipo == "conteo")
            return await RevertirConteoInventario(empresa, original, solicitud, huella, motivo, responsable, evidencia, actor, tx, ct);
        if (original.Lineas.Count != 1) return NotFound();
        var anterior = original.Lineas[0];
        var inicial = await PosicionDisposicion(empresa, anterior.IngresoLineaId, ct);
        if (inicial is null) return NotFound();
        await BloquearUbicacionesAsync(empresa, [inicial.Value.Linea.EstanteId], ct);
        await db.BloquearProductoInventarioAsync(empresa, inicial.Value.Linea.ProductoId, ct);
        var posicion = await PosicionDisposicion(empresa, anterior.IngresoLineaId, ct);
        if (posicion is null) return NotFound();
        if (posicion.Value.Revision != solicitud.Revision)
            throw new ConflictException("El inventario cambió. Actualiza y revisa la posición.", "DISPOSICION_CAMBIO");
        if (await db.Set<OperacionInventario>().AnyAsync(x => x.EmpresaId == empresa && x.InversaDeId == id, ct))
            throw new ConflictException("La baja ya tiene una corrección.", "DISPOSICION_INVERSO_EXISTENTE");
        var linea = posicion.Value.Linea;
        if (original.Tipo == "baja")
        {
            if (linea.Serie is null && linea.Lote is null)
                throw new ConflictException("No se puede descartar un reingreso sin identificar la mercancía.", "DISPOSICION_REVISION");
            if (linea.Serie is { } serie && await db.ConSaldoFisico(empresa).AnyAsync(x => x.Id != linea.Id && x.ProductoId == linea.ProductoId &&
                x.Serie != null && x.Serie.ToUpper() == serie.ToUpper(), ct))
                throw new ConflictException("La serie ya está físicamente en inventario.", "DISPOSICION_SERIE");
            var reingreso = await db.LineasIngresoInventario.AnyAsync(x => x.EmpresaId == empresa && x.ProductoId == linea.ProductoId && x.Id != linea.Id &&
                x.Ingreso.ConfirmadoEnUtc > original.ConfirmadoEnUtc &&
                (linea.Serie != null ? x.Serie != null && x.Serie.ToUpper() == linea.Serie.ToUpper() : x.Lote != null && x.Lote.ToUpper() == linea.Lote!.ToUpper()), ct);
            if (reingreso) throw new ConflictException("Existe un ingreso posterior de la mercancía; requiere revisión.", "DISPOSICION_REVISION");
        }
        else
        {
            if (anterior.IngresoDerivadoLineaId is not { } derivadaId)
                throw new ConflictException("No consta la posición recuperada; requiere revisión.", "DISPOSICION_REVISION");
            var derivada = await db.LineasIngresoInventario.AsNoTracking().Where(x => x.EmpresaId == empresa && x.Id == derivadaId && x.EsRecuperacion)
                .ConSaldoCalculado().Select(x => new { x.Linea.Id, x.Linea.Cantidad, x.Fisico,
                    Usada = x.Linea.SalidasInternas.Any() || x.Linea.DescargosVenta.Any() || x.Linea.OperacionesInventario.Any() }).SingleOrDefaultAsync(ct);
            if (derivada is null || derivada.Usada || derivada.Fisico != anterior.Cantidad || derivada.Cantidad != anterior.Cantidad)
                throw new ConflictException("La posición recuperada tuvo uso posterior o ya no está íntegra.", "DISPOSICION_REVISION");
            if (linea.Serie is { } serie && await db.ConSaldoFisico(empresa).AnyAsync(x => x.Id != linea.Id && x.Id != derivadaId &&
                x.ProductoId == linea.ProductoId && x.Serie != null && x.Serie.ToUpper() == serie.ToUpper(), ct))
                throw new ConflictException("La serie ya está físicamente en otra posición.", "DISPOSICION_SERIE");
        }
        var ahora = DateTime.UtcNow;
        var inversa = new OperacionInventario { EmpresaId = empresa, Clave = solicitud.Clave, Huella = huella, Tipo = "inverso", InversaDeId = id,
            Motivo = motivo, Responsable = responsable, Evidencia = evidencia, ActorId = actor, Fecha = FechaSalidaInterna(ahora), ConfirmadoEnUtc = ahora,
            Lineas = [new LineaOperacionInventario { EmpresaId = empresa, IngresoLineaId = linea.Id, Cantidad = anterior.Cantidad }] };
        if (original.Tipo == "recuperacion") inversa.Lineas.Add(new LineaOperacionInventario { EmpresaId = empresa,
            IngresoLineaId = anterior.IngresoDerivadoLineaId!.Value, Cantidad = anterior.Cantidad, EsContrapartidaDerivada = true });
        db.Add(inversa);
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return Created($"/api/inventario/conteos-ajustes/{inversa.Id}", new { inversa.Id, repetido = false });
    }
}

