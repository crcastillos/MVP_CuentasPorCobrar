using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TributoSV.Domain.Entities;
using TributoSV.Domain.Exceptions;
using TributoSV.Infrastructure.Persistence;

namespace TributoSV.Api.Controllers;

public sealed record CapturaSalidaInterna(Guid Clave, string? Equipo, string? OrdenTrabajo,
    string? Motivo, string? Responsable, CantidadSalidaInterna[]? Lineas);

public sealed record CantidadSalidaInterna(long IngresoLineaId,
    [property: JsonNumberHandling(JsonNumberHandling.AllowReadingFromString)] decimal Cantidad);

public sealed partial class InventarioController
{
    private static readonly TimeZoneInfo ZonaSalidaInterna = TimeZoneInfo.FindSystemTimeZoneById("America/El_Salvador");

    private static DateOnly FechaSalidaInterna(DateTime utc) =>
        DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(utc, ZonaSalidaInterna));

    private IQueryable<LineaIngresoInventario> OrigenesSalidaInterna(long empresa, DateOnly hoy) =>
        db.ConSaldo(empresa).Where(x => x.Estante.Activo && x.Estante.Bodega.Activo
            && x.Ingreso.FechaRecepcion <= hoy && (x.Caducidad == null || x.Caducidad >= hoy)
            && ((x.CompraLineaId != null && x.Ingreso.CompraId != null
                && x.CompraLinea!.CompraId == x.Ingreso.CompraId && x.CompraLinea.Destino == LineaCompra.Inventario)
                || (x.EsDevolucionCliente && x.DevolucionCliente != null &&
                    x.DevolucionCliente.Devolucion.EmpresaId == empresa)
                || (x.EsReintegroInvalidacion && x.ReintegroInvalidacion != null &&
                    x.ReintegroInvalidacion.Reintegro.EmpresaId == empresa)
                || (x.EsRecuperacion && db.Set<LineaOperacionInventario>().Any(l => l.EmpresaId == empresa &&
                    l.IngresoDerivadoLineaId == x.Id && l.Operacion.Tipo == "recuperacion"))
                || db.Set<AsignacionConciliacion>().Any(a => a.Activa && a.IngresoLineaId == x.Id
                    && a.Conciliacion.EmpresaId == empresa && a.Conciliacion.IngresoId == x.IngresoId
                    && db.Set<LineaCompra>().Any(l => l.Id == a.CompraLineaId &&
                        l.CompraId == a.Conciliacion.CompraId && l.Destino == LineaCompra.Inventario))));

    [HttpGet("salidas-internas/origenes")]
    public async Task<IActionResult> OrigenesSalidaInterna(CancellationToken ct)
    {
        var empresa = await EmpresaAsync(ct);
        var filas = await OrigenesSalidaInterna(empresa, FechaSalidaInterna(DateTime.UtcNow))
            .OrderBy(x => x.Ingreso.FechaRecepcion).ThenBy(x => x.Ingreso.ConfirmadoEnUtc)
            .ThenBy(x => x.IngresoId).ThenBy(x => x.Id)
            .ConSaldoCalculado().Select(s => new {
                s.Linea.Id, s.Linea.IngresoId, s.Linea.ProductoId, s.Linea.Producto.Codigo, Producto = s.Linea.Producto.Nombre,
                s.Linea.EstanteId, Estante = s.Linea.Estante.Codigo, Bodega = s.Linea.Estante.Bodega.Nombre,
                s.Linea.Ingreso.FechaRecepcion, s.Linea.Control, s.Linea.Unidad, s.Linea.Lote, s.Linea.Caducidad, s.Linea.Serie, s.Linea.CostoUnitario,
                Disponible = s.Fisico,
            }).ToListAsync(ct);
        return Ok(filas.Select(x => new {
            x.Id, x.IngresoId, x.ProductoId, x.Codigo, x.Producto, x.EstanteId, x.Estante, x.Bodega,
            x.FechaRecepcion, x.Control, x.Unidad, x.Lote, x.Caducidad, x.Serie,
            CostoUnitario = DecimalTexto(x.CostoUnitario), Disponible = DecimalTexto(x.Disponible),
        }));
    }

    [HttpPost("salidas-internas")]
    public async Task<IActionResult> RegistrarSalidaInterna(CapturaSalidaInterna request, CancellationToken ct)
    {
        var empresa = await EmpresaAsync(ct);
        var actor = usuario.UserId!;
        static string Requerido(string? valor, int maximo, string campo, string etiqueta) =>
            TextoBreve(valor, maximo, campo, etiqueta) ?? throw Error(campo, $"Ingresa {etiqueta}.");

        var equipo = Requerido(request.Equipo, 120, "equipo", "el equipo");
        var orden = Requerido(request.OrdenTrabajo, 120, "ordenTrabajo", "la orden de trabajo");
        var motivo = Requerido(request.Motivo, 500, "motivo", "el motivo");
        var responsable = Requerido(request.Responsable, 120, "responsable", "el responsable del uso");
        if (request.Clave == Guid.Empty || request.Lineas is not { Length: > 0 and <= 200 }
            || request.Lineas.Any(x => x is null || x.Cantidad <= 0 || x.Cantidad >= 100000000000000m || Escala(x.Cantidad) > 4)
            || request.Lineas.Select(x => x.IngresoLineaId).Distinct().Count() != request.Lineas.Length)
            throw Error("lineas", "Selecciona existencias distintas e indica una cantidad válida en cada línea.");

        var lineas = request.Lineas.OrderBy(x => x.IngresoLineaId).ToArray();
        var huella = Huella(new { equipo, orden, motivo, responsable, lineas });
        await using var tx = await db.IniciarTransaccionAsync(ct);
        await RecepcionCompra.BloquearAsync(db, FormattableString.Invariant($"salida-interna:{empresa}:{request.Clave}"), ct);
        var vales = db.Set<ValeSalidaInterna>();
        var previo = await vales.AsNoTracking().SingleOrDefaultAsync(x => x.EmpresaId == empresa && x.Clave == request.Clave, ct);
        if (previo is not null)
        {
            if (previo.ConfirmadoPor != actor || previo.Huella != huella)
                throw new ConflictException("Esta confirmación ya se usó. Revisa el vale o inicia otra salida.");
            return Ok(new { previo.Id });
        }

        var ids = lineas.Select(x => x.IngresoLineaId).ToArray();
        var posiciones = await db.LineasIngresoInventario.AsNoTracking()
            .Where(x => x.EmpresaId == empresa && ids.Contains(x.Id))
            .Select(x => new { x.Id, x.EstanteId, x.ProductoId }).ToArrayAsync(ct);
        if (posiciones.Length != ids.Length)
            throw Error("lineas", "Selecciona existencias disponibles de tu empresa.");

        await BloquearUbicacionesAsync(empresa, posiciones.Select(x => x.EstanteId), ct);
        foreach (var id in posiciones.Select(x => x.ProductoId).Distinct().Order())
            await db.BloquearProductoInventarioAsync(empresa, id, ct);
        var ahora = DateTime.UtcNow;
        var hoy = FechaSalidaInterna(ahora);
        var saldos = await OrigenesSalidaInterna(empresa, hoy).Where(x => ids.Contains(x.Id))
            .ConSaldoCalculado().Select(s => new { s.Linea.Id, Disponible = s.Fisico, s.Linea.Serie })
            .ToDictionaryAsync(x => x.Id, ct);
        foreach (var linea in lineas)
            if (!saldos.TryGetValue(linea.IngresoLineaId, out var saldo) || saldo.Disponible < linea.Cantidad
                || (saldo.Serie != null && linea.Cantidad != 1))
                throw new ConflictException("Cambió la cantidad disponible. Revisa el saldo y ajusta la salida.");

        var vale = new ValeSalidaInterna
        {
            EmpresaId = empresa, Clave = request.Clave, Huella = huella, Equipo = equipo, OrdenTrabajo = orden,
            Motivo = motivo, Responsable = responsable, ConfirmadoPor = actor, ConfirmadoEnUtc = ahora, Fecha = hoy,
            Lineas = lineas.Select(x => new LineaSalidaInterna {
                EmpresaId = empresa, IngresoLineaId = x.IngresoLineaId, Cantidad = x.Cantidad,
            }).ToList(),
        };
        vales.Add(vale);
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return CreatedAtAction(nameof(ConsultarValeSalidaInterna), new { id = vale.Id }, new { vale.Id });
    }

    [HttpGet("salidas-internas/{id:long}")]
    public async Task<IActionResult> ConsultarValeSalidaInterna(long id, CancellationToken ct)
    {
        var empresa = await EmpresaAsync(ct);
        var vale = await db.Set<ValeSalidaInterna>().AsNoTracking().Where(x => x.EmpresaId == empresa && x.Id == id)
            .Select(x => new {
                x.Id, x.Fecha, x.Equipo, x.OrdenTrabajo, x.Motivo, x.Responsable,
                ConfirmadoPor = db.Users.Where(u => u.Id == x.ConfirmadoPor).Select(u => u.Email).FirstOrDefault(),
                Lineas = x.Lineas.OrderBy(l => l.Id).Select(l => new {
                    l.Id, l.IngresoLineaId, l.IngresoLinea.IngresoId, l.IngresoLinea.Producto.Codigo,
                    Producto = l.IngresoLinea.Producto.Nombre, Bodega = l.IngresoLinea.Estante.Bodega.Nombre,
                    Estante = l.IngresoLinea.Estante.Codigo, l.Cantidad, l.IngresoLinea.CostoUnitario,
                    l.IngresoLinea.Unidad, l.IngresoLinea.Lote, l.IngresoLinea.Caducidad, l.IngresoLinea.Serie,
                }).ToArray(),
            }).SingleOrDefaultAsync(ct);
        return vale is null ? NotFound() : Ok(new {
            vale.Id, vale.Fecha, vale.Equipo, vale.OrdenTrabajo, vale.Motivo, vale.Responsable, vale.ConfirmadoPor,
            lineas = vale.Lineas.Select(l => new {
                l.Id, l.IngresoLineaId, l.IngresoId, l.Codigo, l.Producto, l.Bodega, l.Estante,
                Cantidad = DecimalTexto(l.Cantidad), CostoUnitario = DecimalTexto(l.CostoUnitario),
                l.Unidad, l.Lote, l.Caducidad, l.Serie,
            }),
        });
    }
}
