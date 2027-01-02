using System.Data;
using System.Globalization;
using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TributoSV.Domain.Entities;
using TributoSV.Domain.Exceptions;
using TributoSV.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore.Storage;

namespace TributoSV.Api.Controllers;

public sealed record OrigenFaltanteConteo(long IngresoLineaId, string? Cantidad);
public sealed record LineaCapturaConteo(long ProductoId, string? Unidad, string? Contado, OrigenFaltanteConteo[]? Origenes);
public sealed record CapturaConteoInventario(Guid Clave, string? Revision, long EstanteId, string? Motivo,
    string? Responsable, LineaCapturaConteo[]? Lineas);

public sealed partial class InventarioController
{
    private async Task<IActionResult> RevertirConteoInventario(long empresa, OperacionInventario original,
        CapturaInversoInventario solicitud, string huella, string motivo, string responsable, string evidencia,
        string actor, IDbContextTransaction tx, CancellationToken ct)
    {
        if (original.EstanteId is not { } estanteId || original.Lineas.Count == 0)
            throw new ConflictException("El conteo no contiene ajustes físicos para revertir.", "DISPOSICION_REVISION");
        await BloquearUbicacionesAsync(empresa, [estanteId], ct);
        var ids = original.Lineas.Select(x => x.IngresoLineaId).ToArray();
        var origenes = await db.LineasIngresoInventario.AsNoTracking().Where(x => x.EmpresaId == empresa && ids.Contains(x.Id) && x.EstanteId == estanteId)
            .Select(x => new { x.Id, x.ProductoId, x.Lote, x.Serie }).ToArrayAsync(ct);
        if (origenes.Length != ids.Length) throw new ConflictException("No se puede verificar el origen del ajuste.", "DISPOSICION_REVISION");
        foreach (var producto in origenes.Select(x => x.ProductoId).Distinct().Order())
            await db.BloquearProductoInventarioAsync(empresa, producto, ct);
        var estado = await LeerEstadoConteo(empresa, estanteId, actor, ct);
        if (estado.Revision != solicitud.Revision)
            throw new ConflictException("El inventario cambió. Actualiza y revisa el estante.", "CONTEO_CAMBIO");
        if (await db.Set<OperacionInventario>().AnyAsync(x => x.EmpresaId == empresa && x.InversaDeId == original.Id, ct))
            throw new ConflictException("El conteo ya tiene una corrección.", "DISPOSICION_INVERSO_EXISTENTE");
        foreach (var origen in origenes)
        {
            if (origen.Serie is null && origen.Lote is null)
                throw new ConflictException("No se puede descartar un reingreso sin identificar la mercancía.", "DISPOSICION_REVISION");
            if (origen.Serie is { } serie && await db.ConSaldoFisico(empresa).AnyAsync(x => x.Id != origen.Id && x.ProductoId == origen.ProductoId &&
                x.Serie != null && x.Serie.ToUpper() == serie.ToUpper(), ct))
                throw new ConflictException("La serie ya está físicamente en inventario.", "DISPOSICION_SERIE");
            if (await db.LineasIngresoInventario.AnyAsync(x => x.EmpresaId == empresa && x.ProductoId == origen.ProductoId && x.Id != origen.Id &&
                x.Ingreso.ConfirmadoEnUtc > original.ConfirmadoEnUtc &&
                (origen.Serie != null ? x.Serie != null && x.Serie.ToUpper() == origen.Serie.ToUpper() : x.Lote != null && x.Lote.ToUpper() == origen.Lote!.ToUpper()), ct))
                throw new ConflictException("Existe un ingreso posterior de la mercancía; requiere revisión.", "DISPOSICION_REVISION");
        }
        var ahora = DateTime.UtcNow;
        var inversa = new OperacionInventario { EmpresaId = empresa, Clave = solicitud.Clave, Huella = huella, Tipo = "inverso", InversaDeId = original.Id,
            Motivo = motivo, Responsable = responsable, Evidencia = evidencia, ActorId = actor, Fecha = FechaSalidaInterna(ahora), ConfirmadoEnUtc = ahora,
            EstanteId = estanteId, RevisionInventario = estado.Revision,
            Lineas = original.Lineas.Select(x => new LineaOperacionInventario { EmpresaId = empresa, IngresoLineaId = x.IngresoLineaId, Cantidad = x.Cantidad }).ToList() };
        db.Add(inversa);
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return Created($"/api/inventario/conteos-ajustes/{inversa.Id}", new { inversa.Id, repetido = false });
    }

    private sealed record OrigenConteo(long Id, long ProductoId, string? Unidad, string Codigo, string Nombre,
        string? Lote, string? Serie, DateOnly? Caducidad, bool Pendiente, decimal Fisico, decimal CostoUnitario);
    private sealed record EstadoConteo(string Revision, OrigenConteo[] Origenes, object[] NoEntregados, long[] OrigenesSinSeguimiento);

    private async Task<EstadoConteo> LeerEstadoConteo(long empresa, long estanteId, string actor, CancellationToken ct)
    {
        var origenes = await db.Existencias(empresa).Where(x => x.EstanteId == estanteId).ConSaldoCalculado()
            .OrderBy(x => x.Linea.Id).Select(x => new OrigenConteo(x.Linea.Id, x.Linea.ProductoId, x.Linea.Unidad,
                x.Linea.Producto.Codigo, x.Linea.Producto.Nombre, x.Linea.Lote, x.Linea.Serie, x.Linea.Caducidad,
                x.Linea.PendienteDisposicion, x.Fisico, x.Linea.CostoUnitario)).ToArrayAsync(ct);
        var ids = origenes.Select(x => x.Id).ToArray();
        var salidas = await db.Set<LineaSalidaInterna>().AsNoTracking().Where(x => x.EmpresaId == empresa && ids.Contains(x.IngresoLineaId))
            .OrderBy(x => x.Id).Select(x => new { x.Id, x.IngresoLineaId, x.Cantidad }).ToArrayAsync(ct);
        var descargos = await db.Set<DescargoVenta>().AsNoTracking().Where(x => x.EmpresaId == empresa && ids.Contains(x.IngresoLineaId))
            .OrderBy(x => x.Id).Select(x => new { x.Id, x.IngresoLineaId, x.VentaId, x.Cantidad, x.Venta.SeguimientoDespacho,
                Entregado = x.LineasDespacho.Sum(d => d.Cantidad),
                Reintegrado = db.Set<LineaReintegroInvalidacion>().Where(r => r.EmpresaId == empresa && r.DescargoId == x.Id).Sum(r => r.Cantidad),
                Entregas = x.LineasDespacho.OrderBy(d => d.DespachoId).Select(d => new { d.DespachoId, d.Cantidad }).ToArray() }).ToArrayAsync(ct);
        var ajustes = await db.Set<LineaOperacionInventario>().AsNoTracking().Where(x => x.EmpresaId == empresa && ids.Contains(x.IngresoLineaId))
            .OrderBy(x => x.Id).Select(x => new { x.Id, x.IngresoLineaId, x.Cantidad, x.EsContrapartidaDerivada, x.Operacion.Tipo }).ToArrayAsync(ct);
        var revision = Huella(new { empresa, estanteId, actor, origenes, salidas, descargos, ajustes });
        var noEntregados = descargos.Where(x => !x.SeguimientoDespacho || x.Cantidad != x.Entregado + x.Reintegrado)
            .Select(x => (object)new { descargoId = x.Id, x.VentaId, x.IngresoLineaId,
                cantidad = x.SeguimientoDespacho && x.Cantidad >= x.Entregado + x.Reintegrado
                    ? Abastecimiento.Exacta(x.Cantidad - x.Entregado - x.Reintegrado) : null,
                seguimiento = x.SeguimientoDespacho, verificable = x.SeguimientoDespacho && x.Cantidad >= x.Entregado + x.Reintegrado }).ToArray();
        return new(revision, origenes, noEntregados,
            descargos.Where(x => !x.SeguimientoDespacho || x.Cantidad < x.Entregado + x.Reintegrado).Select(x => x.IngresoLineaId).Distinct().ToArray());
    }

    [HttpGet("conteos-ajustes/estantes/{estanteId:long}")]
    public async Task<IActionResult> ConsultarEstanteConteo(long estanteId, CancellationToken ct)
    {
        var empresa = await EmpresaAsync(ct);
        if (!await db.Estantes.AnyAsync(x => x.Id == estanteId && x.Bodega.EmpresaId == empresa && x.Activo && x.Bodega.Activo, ct)) return NotFound();
        await using var tx = await db.IniciarTransaccionAsync(ct, IsolationLevel.RepeatableRead);
        var estado = await LeerEstadoConteo(empresa, estanteId, usuario.UserId!, ct);
        await tx.CommitAsync(ct);
        var hoy = FechaSalidaInterna(DateTime.UtcNow);
        return Ok(new { estanteId, estado.Revision, noEntregados = estado.NoEntregados,
            lineas = estado.Origenes.GroupBy(x => (x.ProductoId, x.Unidad)).Select(g => new { g.Key.ProductoId, g.Key.Unidad,
                g.First().Codigo, g.First().Nombre, fisico = Abastecimiento.Exacta(g.Sum(x => x.Fisico)),
                disponible = Abastecimiento.Exacta(g.Where(x => !x.Pendiente && (x.Caducidad == null || x.Caducidad >= hoy)).Sum(x => x.Fisico)),
                pendiente = Abastecimiento.Exacta(g.Where(x => x.Pendiente).Sum(x => x.Fisico)),
                vencido = Abastecimiento.Exacta(g.Where(x => !x.Pendiente && x.Caducidad < hoy).Sum(x => x.Fisico)),
                origenes = g.Where(x => x.Fisico > 0).Select(x => new { ingresoLineaId = x.Id, x.Lote, x.Serie, x.Caducidad,
                    x.Pendiente, vencido = x.Caducidad < hoy, cantidad = Abastecimiento.Exacta(x.Fisico), costoUnitario = Abastecimiento.Exacta(x.CostoUnitario) }) }) });
    }

    private static bool CantidadConteo(string? texto, out decimal valor)
    {
        valor = 0;
        return texto is not null && Regex.IsMatch(texto, @"^\d{1,14}(?:\.\d{1,4})?$") &&
            decimal.TryParse(texto, NumberStyles.AllowDecimalPoint, CultureInfo.InvariantCulture, out valor) && valor < 100000000000000m;
    }

    [HttpPost("conteos-ajustes/conteos")]
    public async Task<IActionResult> ConfirmarConteoInventario(CapturaConteoInventario solicitud, CancellationToken ct)
    {
        var empresa = await EmpresaAsync(ct);
        var actor = usuario.UserId!;
        var motivo = TextoBreve(solicitud.Motivo, 500, "motivo", "el motivo") ?? throw Error("motivo", "Ingresa el motivo.");
        var responsable = TextoBreve(solicitud.Responsable, 120, "responsable", "el responsable") ?? throw Error("responsable", "Ingresa el responsable.");
        if (solicitud.Clave == Guid.Empty || string.IsNullOrWhiteSpace(solicitud.Revision) || solicitud.Lineas is not { Length: > 0 and <= 500 } ||
            solicitud.Lineas.Any(x => x is null) || solicitud.Lineas.Select(x => (x.ProductoId, x.Unidad)).Distinct().Count() != solicitud.Lineas.Length)
            throw Error("lineas", "Revisa las líneas del conteo.");
        var huella = Huella(solicitud);
        await using var tx = await db.IniciarTransaccionAsync(ct);
        await RecepcionCompra.BloquearAsync(db, $"operacion-inventario:{empresa}:{solicitud.Clave}", ct);
        var previa = await db.Set<OperacionInventario>().AsNoTracking().SingleOrDefaultAsync(x => x.EmpresaId == empresa && x.Clave == solicitud.Clave, ct);
        if (previa is not null)
        {
            if (previa.ActorId != actor || previa.Huella != huella) throw new ConflictException("La clave corresponde a otra operación.", "CONTEO_CLAVE");
            return Ok(new { previa.Id, repetido = true });
        }
        await BloquearUbicacionesAsync(empresa, [solicitud.EstanteId], ct);
        var productosEnEstante = await db.Existencias(empresa).Where(x => x.EstanteId == solicitud.EstanteId).Select(x => x.ProductoId).Distinct().ToArrayAsync(ct);
        var productos = productosEnEstante.Concat(solicitud.Lineas.Select(x => x.ProductoId)).Distinct().Order().ToArray();
        foreach (var producto in productos)
            if (await db.BloquearProductoInventarioAsync(empresa, producto, ct) is null)
                throw Error("lineas", "Selecciona productos de tu empresa.");
        var catalogo = await db.Productos.AsNoTracking().Where(x => x.EmpresaId == empresa && productos.Contains(x.Id))
            .Select(x => new { x.Id, x.UnidadCodigo, x.TipoControlInventario }).ToDictionaryAsync(x => x.Id, ct);
        var estado = await LeerEstadoConteo(empresa, solicitud.EstanteId, actor, ct);
        if (estado.Revision != solicitud.Revision)
            throw new ConflictException("El inventario cambió durante el conteo. Actualiza y revisa las líneas.", "CONTEO_CAMBIO");
        var ahora = DateTime.UtcNow;
        var operacion = new OperacionInventario { EmpresaId = empresa, Clave = solicitud.Clave, Huella = huella, Tipo = "conteo",
            Motivo = motivo, Responsable = responsable, ActorId = actor, Fecha = FechaSalidaInterna(ahora), ConfirmadoEnUtc = ahora,
            EstanteId = solicitud.EstanteId, RevisionInventario = estado.Revision, CapturaJson = JsonSerializer.Serialize(solicitud) };
        foreach (var captura in solicitud.Lineas)
        {
            var origenes = estado.Origenes.Where(x => x.ProductoId == captura.ProductoId && x.Unidad == captura.Unidad).ToArray();
            if (origenes.Length == 0 && (!catalogo.TryGetValue(captura.ProductoId, out var productoNuevo) ||
                productoNuevo.UnidadCodigo is null || productoNuevo.UnidadCodigo != captura.Unidad ||
                productoNuevo.TipoControlInventario is not ("NINGUNO" or "LOTE" or "SERIE")))
                throw Error("lineas", "Selecciona un producto inventariable con unidad verificable.");
            if (origenes.Any(x => x.Fisico < 0m)) throw new ConflictException("El origen tiene saldo inconsistente y requiere revisión.", "CONTEO_REVISION");
            var fisico = origenes.Sum(x => x.Fisico);
            if (fisico >= 100000000000000m) throw Error("lineas", "El saldo excede el rango admitido para un conteo.");
            decimal? contado = null;
            if (captura.Contado is not null)
            {
                if (!CantidadConteo(captura.Contado, out var numero)) throw Error("contado", "Indica cero o una cantidad con hasta cuatro decimales.");
                contado = numero;
                if ((origenes.Any(x => x.Serie is not null) || catalogo[captura.ProductoId].TipoControlInventario == "SERIE") && numero != decimal.Truncate(numero))
                    throw Error("contado", "El conteo de productos por serie debe ser entero.");
            }
            var seleccion = captura.Origenes ?? [];
            if (seleccion.Any(x => x is null) || seleccion.Select(x => x.IngresoLineaId).Distinct().Count() != seleccion.Length)
                throw Error("origenes", "Revisa los orígenes seleccionados.");
            var movimientos = new List<LineaOperacionInventario>();
            foreach (var elegido in seleccion)
            {
                var origen = origenes.SingleOrDefault(x => x.Id == elegido.IngresoLineaId);
                if (origen is null || !CantidadConteo(elegido.Cantidad, out var cantidad) || cantidad <= 0 || cantidad > origen.Fisico ||
                    (origen.Serie is not null && cantidad != 1m)) throw Error("origenes", "Identifica un origen y una cantidad física válidos.");
                movimientos.Add(new LineaOperacionInventario { EmpresaId = empresa, IngresoLineaId = origen.Id, Cantidad = cantidad });
            }
            var diferencia = contado - fisico;
            if ((contado is null || diferencia >= 0m) && movimientos.Count > 0)
                throw Error("origenes", "Solo un faltante puede atribuirse a orígenes.");
            var resultado = contado is null ? "sin_contar" : diferencia == 0m ? "sin_diferencia" : "por_conciliar";
            if (diferencia < 0m && movimientos.Count > 0)
            {
                if (movimientos.Sum(x => x.Cantidad) == -diferencia &&
                    !origenes.Any(x => estado.OrigenesSinSeguimiento.Contains(x.Id)))
                {
                    operacion.Lineas.AddRange(movimientos);
                    resultado = "ajustado";
                }
            }
            operacion.Conteos.Add(new ResultadoConteoInventario { EmpresaId = empresa, ProductoId = captura.ProductoId,
                Unidad = captura.Unidad, FisicoReferencia = fisico, Contado = contado, Estado = resultado });
        }
        db.Add(operacion);
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return Created($"/api/inventario/conteos-ajustes/{operacion.Id}", new { operacion.Id, repetido = false });
    }
}
