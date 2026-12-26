using System.Data;
using System.Globalization;
using System.Security.Cryptography;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TributoSV.Domain.Entities;
using TributoSV.Domain.Exceptions;

namespace TributoSV.Api.Controllers;

public sealed record CapturaLineaDevolucion(long DespachoId, long DescargoId, string? Cantidad,
    string? Condicion, long EstanteId, string? Motivo);
public sealed record CapturaDevolucion(Guid Clave, long VentaId, string? Revision, bool PropiedadAcreditada, string? TipoPropiedad, string? ReferenciaPropiedad,
    CapturaLineaDevolucion[]? Lineas);

public sealed partial class InventarioController
{
    private sealed record EntregaDevolucion(long DespachoId, long DescargoId, long LineaId, string? Codigo, string Nombre,
        string? Unidad, decimal Entregada, decimal Devuelta, long ProductoId, string Control, string? Serie, string? Lote,
        DateOnly? Caducidad, string? PaisCodigo, decimal CostoUnitario, DateOnly FechaIngresoOriginal);

    private async Task<List<EntregaDevolucion>> EntregasDevolucion(long empresa, long ventaId, CancellationToken ct)
    {
        var devueltas = await db.Set<LineaDevolucionCliente>().AsNoTracking()
            .Where(x => x.EmpresaId == empresa && x.VentaId == ventaId)
            .GroupBy(x => new { x.DespachoId, x.DescargoId })
            .Select(g => new { g.Key.DespachoId, g.Key.DescargoId, Cantidad = g.Sum(x => x.Cantidad) })
            .ToDictionaryAsync(x => (x.DespachoId, x.DescargoId), x => x.Cantidad, ct);
        var entregas = await db.Set<LineaDespachoVenta>().AsNoTracking()
            .Where(x => x.EmpresaId == empresa && x.VentaId == ventaId)
            .OrderBy(x => x.DespachoId).ThenBy(x => x.DescargoId)
            .Select(x => new
            {
                x.DespachoId, x.DescargoId, x.Cantidad, x.Descargo.PresupuestoLineaId,
                x.Descargo.PresupuestoLinea.Codigo, x.Descargo.PresupuestoLinea.Nombre,
                Origen = x.Descargo.IngresoLinea,
                Fecha = x.Descargo.IngresoLinea.FechaIngresoOriginal ?? x.Descargo.IngresoLinea.Ingreso.FechaRecepcion,
            }).ToArrayAsync(ct);
        return entregas.Select(x => new EntregaDevolucion(x.DespachoId, x.DescargoId, x.PresupuestoLineaId,
            x.Codigo, x.Nombre ?? "Producto", x.Origen.Unidad, x.Cantidad,
            devueltas.GetValueOrDefault((x.DespachoId, x.DescargoId)), x.Origen.ProductoId, x.Origen.Control,
            x.Origen.Serie, x.Origen.Lote, x.Origen.Caducidad, x.Origen.PaisCodigo, x.Origen.CostoUnitario, x.Fecha)).ToList();
    }

    private static string RevisionDevolucion(IEnumerable<EntregaDevolucion> lineas) => Huella(lineas.Select(x =>
        new { x.DespachoId, x.DescargoId, x.Entregada, x.Devuelta }).ToArray());

    private IQueryable<VentaPresupuesto> VentasConEntrega(long empresa) => db.Set<VentaPresupuesto>().AsNoTracking()
        .Where(x => x.EmpresaId == empresa && x.SeguimientoDespacho && x.Despachos.Any());

    private IQueryable<Presupuesto> PresupuestosEmpresa(long empresa) => db.Presupuestos.AsNoTracking().Where(x => x.EmpresaId == empresa);

    [HttpGet("devoluciones/ventas/{ventaId:long}")]
    public async Task<IActionResult> VentaDevolucion(long ventaId, CancellationToken ct)
    {
        var empresa = await EmpresaAsync(ct);
        await using var tx = await db.IniciarTransaccionAsync(ct, IsolationLevel.RepeatableRead);
        var presupuesto = PresupuestosEmpresa(empresa);
        var venta = await VentasConEntrega(empresa).Where(x => x.Id == ventaId).Select(x => new
        {
            x.Id, x.DocumentoId, x.Documento.NumeroControl,
            Cliente = presupuesto.Where(p => p.Id == x.PresupuestoId).Select(p => p.NombreClienteRevisado ?? p.Cliente.Nombre).First(),
            Referencia = presupuesto.Where(p => p.GrupoVersion == x.GrupoVersion && p.NumeroVersion == 1)
                .Select(p => p.NumeroComercial ?? p.Id).First(),
        }).SingleOrDefaultAsync(ct);
        if (venta is null) return NotFound();
        var entregas = await EntregasDevolucion(empresa, ventaId, ct);
        var estantes = await db.Estantes.AsNoTracking().Where(x => x.Bodega.EmpresaId == empresa && x.Activo && x.Bodega.Activo)
            .OrderBy(x => x.Bodega.Codigo).ThenBy(x => x.Codigo)
            .Select(x => new { x.Id, x.Codigo, x.Nombre, bodega = x.Bodega.Nombre }).ToArrayAsync(ct);
        var lineas = entregas.Where(x => x.Entregada > x.Devuelta).Select(x => new {
            x.DespachoId, x.DescargoId, x.LineaId, x.Codigo, x.Nombre, x.Unidad,
            entregada = Abastecimiento.Exacta(x.Entregada), devuelta = Abastecimiento.Exacta(x.Devuelta),
            disponible = Abastecimiento.Exacta(x.Entregada - x.Devuelta),
            x.Serie, x.Lote, x.Caducidad, x.PaisCodigo, costoUnitario = Abastecimiento.Exacta(x.CostoUnitario), x.FechaIngresoOriginal,
        }).ToArray();
        await tx.CommitAsync(ct);
        return Ok(new { ventaId = venta.Id, venta.DocumentoId, referencia = $"P-{venta.Referencia}", venta.NumeroControl,
            venta.Cliente, revision = RevisionDevolucion(entregas), lineas, estantes });
    }

    [HttpPost("devoluciones")]
    public async Task<IActionResult> ConfirmarDevolucion(CapturaDevolucion captura, CancellationToken ct)
    {
        var empresa = await EmpresaAsync(ct);
        var actor = usuario.UserId!;
        if (!captura.PropiedadAcreditada || captura.TipoPropiedad != "propia")
            throw Error("propiedad", "Confirma que la mercancía es propia y que su propiedad está acreditada.");
        var referencia = TextoBreve(captura.ReferenciaPropiedad, 250, "referenciaPropiedad", "la referencia de propiedad")
            ?? throw Error("referenciaPropiedad", "Indica cómo se acreditó la propiedad.");
        if (captura.Clave == Guid.Empty || captura.VentaId <= 0 || string.IsNullOrWhiteSpace(captura.Revision) ||
            captura.Lineas is not { Length: > 0 and <= 200 })
            throw Error("lineas", "Selecciona la venta y las unidades que se devolverán.");
        var seleccion = new List<(CapturaLineaDevolucion Linea, decimal Cantidad, string Motivo)>();
        foreach (var linea in captura.Lineas)
        {
            if (linea is null || linea.DespachoId <= 0 || linea.DescargoId <= 0 || linea.EstanteId <= 0 ||
                linea.Condicion is not ("apta" or "danada" or "vencida") ||
                linea.Cantidad is not { Length: > 0 and <= 19 } texto || texto.Any(c => !char.IsAsciiDigit(c) && c != '.') ||
                !decimal.TryParse(texto, NumberStyles.AllowDecimalPoint, CultureInfo.InvariantCulture, out var cantidad) ||
                cantidad <= 0 || cantidad >= 100000000000000m || cantidad.Scale > 4)
                throw Error("lineas", "Revisa la condición y la cantidad de cada línea.");
            var motivo = TextoBreve(linea.Motivo, 500, "motivo", "el motivo")
                ?? throw Error("motivo", "Indica el motivo de la devolución.");
            seleccion.Add((linea, cantidad, motivo));
        }
        if (seleccion.Select(x => (x.Linea.DespachoId, x.Linea.DescargoId)).Distinct().Count() != seleccion.Count)
            throw Error("lineas", "Selecciona cada entrega una sola vez.");
        var huella = Huella(new { captura.VentaId, captura.Revision, referencia,
            lineas = seleccion.OrderBy(x => x.Linea.DespachoId).ThenBy(x => x.Linea.DescargoId)
                .Select(x => new { x.Linea.DespachoId, x.Linea.DescargoId, x.Cantidad, x.Linea.Condicion, x.Linea.EstanteId, x.Motivo }) });
        await using var tx = await db.IniciarTransaccionAsync(ct);
        await RecepcionCompra.BloquearAsync(db, $"devolucion-clave:{empresa}:{captura.Clave}", ct);
        await RecepcionCompra.BloquearAsync(db, $"despacho-venta:{empresa}:{captura.VentaId}", ct);
        var previa = await db.Set<DevolucionCliente>().SingleOrDefaultAsync(x => x.EmpresaId == empresa && x.Clave == captura.Clave, ct);
        if (previa is not null)
        {
            if (previa.Huella != huella || previa.ConfirmadoPor != actor)
                throw new ConflictException("Esta confirmación ya se usó con otros datos.");
            return Ok(new { previa.Id });
        }
        if (!await VentasConEntrega(empresa).AnyAsync(x => x.Id == captura.VentaId, ct)) return NotFound();
        var entregas = await EntregasDevolucion(empresa, captura.VentaId, ct);
        if (RevisionDevolucion(entregas) != captura.Revision)
            throw new ConflictException("La entrega cambió. Actualiza la venta y revisa la devolución.");
        var posiciones = await BloquearUbicacionesAsync(empresa, seleccion.Select(x => x.Linea.EstanteId), ct);
        foreach (var producto in entregas.Where(x => seleccion.Any(s => s.Linea.DescargoId == x.DescargoId))
            .Select(x => x.ProductoId).Distinct().Order())
            await db.BloquearProductoInventarioAsync(empresa, producto, ct);
        var hoy = FechaSalidaInterna(DateTime.UtcNow);
        var ingreso = new IngresoInventario { EmpresaId = empresa, Clave = Guid.NewGuid(), Huella = huella,
            FechaRecepcion = hoy, ConfirmadoPor = actor, ConfirmadoEnUtc = DateTime.UtcNow };
        var devolucion = new DevolucionCliente { EmpresaId = empresa, VentaId = captura.VentaId, Clave = captura.Clave,
            Huella = huella, ReferenciaPropiedad = referencia, ConfirmadoPor = actor, Fecha = hoy, ConfirmadoEnUtc = ingreso.ConfirmadoEnUtc };
        var series = new HashSet<(long, string)>();
        foreach (var (capturaLinea, cantidad, motivo) in seleccion)
        {
            var origen = entregas.SingleOrDefault(x => x.DespachoId == capturaLinea.DespachoId && x.DescargoId == capturaLinea.DescargoId)
                ?? throw Error("lineas", "Selecciona una entrega de esta venta.");
            if (cantidad > origen.Entregada - origen.Devuelta)
                throw new ConflictException("La cantidad devuelta supera lo entregado. Actualiza la venta.");
            if (origen.Serie is not null)
            {
                if (cantidad != 1 || !series.Add((origen.ProductoId, origen.Serie.ToUpperInvariant())) ||
                    await db.ConSaldoFisico(empresa).AnyAsync(x => x.ProductoId == origen.ProductoId && x.Serie != null &&
                        x.Serie.ToUpper() == origen.Serie.ToUpper(), ct))
                    throw new ConflictException("Esta serie ya está en inventario. Revisa la entrega.");
            }
            var producto = await db.Productos.AsNoTracking().SingleAsync(x => x.EmpresaId == empresa && x.Id == origen.ProductoId, ct);
            if (producto.UnidadCodigo != origen.Unidad || producto.TipoControlInventario != origen.Control)
                throw new ConflictException("La unidad o el tipo de control del producto cambió. Revisa la ficha.");
            if (origen.Caducidad < hoy && capturaLinea.Condicion != "vencida")
                throw Error("condicion", "El lote venció. Regístralo como vencido.");
            if (capturaLinea.Condicion == "vencida" && (origen.Caducidad is null || origen.Caducidad >= hoy))
                throw Error("condicion", "Revisa la fecha de vencimiento del lote.");
            var fila = new LineaIngresoInventario { EmpresaId = empresa, ProductoId = origen.ProductoId,
                BodegaId = posiciones[capturaLinea.EstanteId], EstanteId = capturaLinea.EstanteId,
                Control = origen.Control, Cantidad = cantidad, CostoUnitario = origen.CostoUnitario, Unidad = origen.Unidad,
                Serie = origen.Serie, Lote = origen.Lote, Caducidad = origen.Caducidad, PaisCodigo = origen.PaisCodigo,
                FechaIngresoOriginal = origen.FechaIngresoOriginal,
                EsDevolucionCliente = true, PendienteDisposicion = capturaLinea.Condicion != "apta" };
            ingreso.Lineas.Add(fila);
            devolucion.Lineas.Add(new LineaDevolucionCliente { EmpresaId = empresa, VentaId = captura.VentaId,
                DespachoId = origen.DespachoId, DescargoId = origen.DescargoId, Cantidad = cantidad,
                Condicion = capturaLinea.Condicion!, Motivo = motivo, IngresoLinea = fila });
        }
        db.Add(ingreso);
        db.Add(devolucion);
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return Created($"/api/inventario/devoluciones/{devolucion.Id}", new { devolucion.Id });
    }
}
