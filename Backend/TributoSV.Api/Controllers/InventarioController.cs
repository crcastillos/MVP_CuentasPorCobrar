using System.Data;
using System.Security.Cryptography;
using System.Text.Json;
using System.Text.Json.Serialization;
using FluentValidation;
using FluentValidation.Results;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using TributoSV.Application.Common.Interfaces;
using TributoSV.Domain.Entities;
using TributoSV.Domain.Exceptions;
using TributoSV.Infrastructure.Identity;
using TributoSV.Infrastructure.Persistence;
using TributoSV.Infrastructure.Persistence.Configurations;

namespace TributoSV.Api.Controllers;

public sealed record RecibirLinea(long ProductoId, long EstanteId,
    [property: JsonNumberHandling(JsonNumberHandling.AllowReadingFromString)] decimal Cantidad,
    [property: JsonNumberHandling(JsonNumberHandling.AllowReadingFromString)] decimal? CostoUnitario,
    string? Lote, DateOnly? Caducidad, string[]? Series, string? PaisCodigo, string? Control,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] long? CompraLineaId,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] string? Unidad = null,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] CapturaDistribucion[]? Distribucion = null);
public sealed record ConfirmarIngreso(Guid Clave, DateOnly FechaRecepcion, long? CompraId, long? ProveedorId,
    RecibirLinea[] Lineas, string? Aprobacion,
    // Omitir campos nuevos nulos conserva la huella de los ingresos anteriores.
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] string? TipoDocumentoRespaldo,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] string? NumeroDocumentoRespaldo,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] string? Observacion);

[ApiController]
[Route("api/inventario")]
[Authorize(Policy = RequisitoAccesoCuenta.Inventario)]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed partial class InventarioController(AppDbContext db, AccesoCuenta acceso, ICurrentUserService usuario,
    IDataProtectionProvider proteccion) : ControllerBase
{
    private readonly ITimeLimitedDataProtector revisiones =
        proteccion.CreateProtector("TributoSV.Inventario.Caducidad.v1").ToTimeLimitedDataProtector();

    private sealed record Diferencia(int Linea, long ProductoId, string Lote, DateOnly Capturada, DateOnly[] Registradas);

    [HttpGet("opciones")]
    public async Task<IActionResult> Opciones(CancellationToken ct)
    {
        var empresa = await EmpresaAsync(ct);
        var compras = await db.Compras.AsNoTracking().Where(x => x.EmpresaId == empresa && x.Lineas.Any(l => l.Destino == LineaCompra.Inventario))
            .Include(x => x.Proveedor).Include(x => x.Lineas).OrderByDescending(x => x.Id).ToListAsync(ct);
        var recibidas = await RecepcionCompra.RecibidasAsync(db, empresa, compras.Select(x => x.Id).ToArray(), ct);
        var candidatos = await RecepcionCompra.CandidatosAsync(db, empresa, compras, ct);
        var asignaciones = (await Abastecimiento.Consultar(db, empresa, compras.Select(x => x.Id).ToArray(), null, ct))
            .ToLookup(x => x.CompraLineaId);
        return Ok(new
        {
            productos = await db.Productos.AsNoTracking().Where(x => x.EmpresaId == empresa &&
                (x.TipoControlInventario == "NINGUNO" || x.TipoControlInventario == "LOTE" || x.TipoControlInventario == "SERIE"))
                .OrderBy(x => x.Codigo).Select(x => new { x.Id, x.Codigo, x.Nombre, control = x.TipoControlInventario, x.UnidadCodigo, unidadNombre = x.Unidad == null ? null : x.Unidad.Nombre }).ToListAsync(ct),
            estantes = await db.Estantes.AsNoTracking().Where(x => x.Bodega.EmpresaId == empresa && x.Bodega.Activo && x.Activo)
                .OrderBy(x => x.Bodega.Codigo).ThenBy(x => x.Codigo)
                .Select(x => new { x.Id, x.Codigo, x.Nombre, bodega = x.Bodega.Nombre }).ToListAsync(ct),
            paises = await db.Paises.AsNoTracking().Where(x => x.Activo).OrderBy(x => x.Nombre)
                .Select(x => new { x.Codigo, x.Nombre }).ToListAsync(ct),
            compras = compras.Select(x => new { x.Id, tipo = RecepcionCompra.TipoVisible(x), x.NumeroControl, x.FechaEmision, x.Origen,
                numeroDocumento = x.NumeroControl, proveedor = x.Proveedor.Nombre,
                estadoRecepcion = RecepcionCompra.Estado(x, recibidas, candidatos[x.Id].Count > 0),
                lineas = x.Lineas.Where(l => l.Destino == LineaCompra.Inventario).OrderBy(l => l.Numero)
                    .Select(l => new { l.Id, l.Numero, l.Descripcion, l.Cantidad, l.Unidad,
                        asignaciones = asignaciones[l.Id],
                        general = Abastecimiento.General(l, recibidas.GetValueOrDefault(l.Id), asignaciones[l.Id]),
                        recibida = recibidas.GetValueOrDefault(l.Id), pendiente = Math.Max(0, l.Cantidad - recibidas.GetValueOrDefault(l.Id)) }).ToArray(),
            }).ToArray(),
            proveedores = await db.Proveedores.AsNoTracking().Where(x => x.EmpresaId == empresa && x.Activo)
                .OrderBy(x => x.Nombre).Select(x => new { x.Id, x.Nombre }).ToListAsync(ct),
        });
    }

    [HttpGet("existencias")]
    public async Task<IActionResult> Existencias(long? productoId, long? estanteId, CancellationToken ct)
    {
        var hoy = FechaSalidaInterna(DateTime.UtcNow);
        var consulta = db.ConSaldoFisico(await EmpresaAsync(ct));
        if (productoId is { } p) consulta = consulta.Where(x => x.ProductoId == p);
        if (estanteId is { } e) consulta = consulta.Where(x => x.EstanteId == e);
        var saldos = await consulta.ConSaldoCalculado()
            .GroupBy(x => new { x.Linea.ProductoId, x.Linea.Producto.Codigo, Producto = x.Linea.Producto.Nombre, x.Linea.EstanteId,
                Estante = x.Linea.Estante.Codigo, Bodega = x.Linea.Estante.Bodega.Nombre })
            .OrderBy(x => x.Key.Codigo).ThenBy(x => x.Key.Bodega).ThenBy(x => x.Key.Estante)
            .Select(x => new { x.Key.ProductoId, x.Key.Codigo, x.Key.Producto, x.Key.EstanteId, x.Key.Estante,
                x.Key.Bodega,
                Fisico = x.Sum(l => l.Fisico),
                PendienteDisposicion = x.Sum(l => l.Linea.PendienteDisposicion ? l.Fisico : 0m),
                Vencido = x.Sum(l => !l.Linea.PendienteDisposicion && l.Linea.Caducidad < hoy ? l.Fisico : 0m),
                Cantidad = x.Sum(l => !l.Linea.PendienteDisposicion && (l.Linea.Caducidad == null || l.Linea.Caducidad >= hoy) ? l.Fisico : 0m) }).ToListAsync(ct);
        return Ok(saldos.Select(x => new { x.ProductoId, x.Codigo, x.Producto, x.EstanteId, x.Estante, x.Bodega,
            x.Cantidad, fisico = Abastecimiento.Exacta(x.Fisico), pendienteDisposicion = Abastecimiento.Exacta(x.PendienteDisposicion),
            vencido = Abastecimiento.Exacta(x.Vencido) }));
    }

    [HttpGet("existencias/detalle")]
    public async Task<IActionResult> DetalleExistencias(long productoId, long estanteId, CancellationToken ct)
    {
        var hoy = FechaSalidaInterna(DateTime.UtcNow);
        return Ok(await Detalles(db.ConSaldo(await EmpresaAsync(ct))
            .Where(x => x.ProductoId == productoId && x.EstanteId == estanteId && (x.Caducidad == null || x.Caducidad >= hoy)), saldo: true).ToListAsync(ct));
    }

    [HttpGet("kardex/filtros")]
    public async Task<IActionResult> FiltrosKardex(CancellationToken ct)
    {
        var empresa = await EmpresaAsync(ct);
        return Ok(new
        {
            productos = await db.Productos.AsNoTracking().Where(x => x.EmpresaId == empresa)
                .OrderBy(x => x.Codigo).Select(x => new { x.Id, x.Codigo, x.Nombre }).ToListAsync(ct),
            bodegas = await db.Bodegas.AsNoTracking().Where(x => x.EmpresaId == empresa)
                .OrderBy(x => x.Codigo).Select(x => new { x.Id, x.Codigo, x.Nombre }).ToListAsync(ct),
            estantes = await db.Estantes.AsNoTracking().Where(x => x.Bodega.EmpresaId == empresa)
                .OrderBy(x => x.Codigo).Select(x => new { x.Id, x.BodegaId, x.Codigo, x.Nombre }).ToListAsync(ct),
        });
    }

    [HttpGet("kardex")]
    public async Task<IActionResult> Kardex(long productoId, long? bodegaId, long? estanteId,
        DateOnly? desde, DateOnly? hasta, long? despuesDe, CancellationToken ct, int? porPagina = null)
    {
        if (desde > hasta) throw Error("periodo", "La fecha inicial debe ser anterior o igual a la fecha final.");
        var empresa = await EmpresaAsync(ct);
        await using var tx = await db.IniciarTransaccionAsync(ct, IsolationLevel.RepeatableRead);
        if (!await db.Productos.AnyAsync(x => x.Id == productoId && x.EmpresaId == empresa, ct))
            return NotFound();
        if (bodegaId is { } b && !await db.Bodegas.AnyAsync(x => x.Id == b && x.EmpresaId == empresa, ct))
            return NotFound();
        if (estanteId is { } e && !await db.Estantes.AnyAsync(x => x.Id == e && x.Bodega.EmpresaId == empresa
            && (bodegaId == null || x.BodegaId == bodegaId), ct))
            return NotFound();

        var alcance = db.LineasIngresoInventario.AsNoTracking().Where(x => x.EmpresaId == empresa && x.ProductoId == productoId);
        if (bodegaId is { } bodega) alcance = alcance.Where(x => x.BodegaId == bodega);
        if (estanteId is { } estante) alcance = alcance.Where(x => x.EstanteId == estante);
        var hoy = FechaSalidaInterna(DateTime.UtcNow);
        var posicionesActuales = db.ConSaldo(empresa).Where(x => x.ProductoId == productoId && (x.Caducidad == null || x.Caducidad >= hoy));
        if (bodegaId is { } bodegaActual) posicionesActuales = posicionesActuales.Where(x => x.BodegaId == bodegaActual);
        if (estanteId is { } estanteActual) posicionesActuales = posicionesActuales.Where(x => x.EstanteId == estanteActual);
        var disponibleActual = await posicionesActuales.ConSaldoCalculado().SumAsync(x => x.Fisico, ct);
        var entradas = alcance.Where(x => !x.EsRecuperacion).Select(x => new
        {
            x.Id, x.IngresoId, x.Ingreso.CompraId, x.Ingreso.FechaRecepcion, x.Ingreso.ConfirmadoEnUtc,
            x.Producto.Codigo, Producto = x.Producto.Nombre, Bodega = x.Estante.Bodega.Nombre, Estante = x.Estante.Codigo,
            x.Cantidad, x.CostoUnitario, x.Lote, x.Caducidad, x.Serie,
            IngresoLineaId = x.Id, EdicionCompraId = 0L, ValeId = 0L, DocumentoId = 0L,
            DevolucionId = x.DevolucionCliente == null ? 0L : x.DevolucionCliente.DevolucionId,
            ReintegroId = x.ReintegroInvalidacion == null ? 0L : x.ReintegroInvalidacion.ReintegroId,
            DescargoReintegradoId = x.ReintegroInvalidacion == null ? 0L : x.ReintegroInvalidacion.DescargoId,
            DocumentoReintegradoId = x.ReintegroInvalidacion == null ? 0L : x.ReintegroInvalidacion.Reintegro.Venta.DocumentoId,
            Condicion = x.DevolucionCliente != null ? x.DevolucionCliente.Condicion : x.ReintegroInvalidacion == null ? null : x.ReintegroInvalidacion.Condicion,
            OperacionId = 0L, PendienteDelta = x.PendienteDisposicion ? x.Cantidad : 0m, TipoAjuste = (string?)null,
        });
        var compensaciones = alcance.Where(x => x.Compensacion != null).Select(x => new
        {
            Id = -2 * x.Compensacion!.Id, x.IngresoId, CompraId = (long?)x.Compensacion.EdicionCompra.CompraId,
            FechaRecepcion = x.Compensacion.FechaMovimiento, ConfirmadoEnUtc = x.Compensacion.EdicionCompra.FechaUtc,
            x.Producto.Codigo, Producto = x.Producto.Nombre, Bodega = x.Estante.Bodega.Nombre, Estante = x.Estante.Codigo,
            Cantidad = -x.Cantidad, x.CostoUnitario, x.Lote, x.Caducidad, x.Serie,
            IngresoLineaId = x.Id, EdicionCompraId = x.Compensacion.EdicionCompraId, ValeId = 0L, DocumentoId = 0L,
            DevolucionId = 0L, ReintegroId = 0L, DescargoReintegradoId = 0L, DocumentoReintegradoId = 0L, Condicion = (string?)null,
            OperacionId = 0L, PendienteDelta = 0m, TipoAjuste = (string?)null,
        });
        var salidas = alcance.SelectMany(x => x.SalidasInternas.Select(l => new
        {
            Id = -2 * l.Id - 1, x.IngresoId, x.Ingreso.CompraId,
            FechaRecepcion = l.Vale.Fecha, l.Vale.ConfirmadoEnUtc,
            x.Producto.Codigo, Producto = x.Producto.Nombre, Bodega = x.Estante.Bodega.Nombre, Estante = x.Estante.Codigo,
            Cantidad = -l.Cantidad, x.CostoUnitario, x.Lote, x.Caducidad, x.Serie,
            IngresoLineaId = x.Id, EdicionCompraId = 0L, ValeId = l.ValeId, DocumentoId = 0L,
            DevolucionId = 0L, ReintegroId = 0L, DescargoReintegradoId = 0L, DocumentoReintegradoId = 0L, Condicion = (string?)null,
            OperacionId = 0L, PendienteDelta = 0m, TipoAjuste = (string?)null,
        }));
        var ventas = alcance.SelectMany(x => x.DescargosVenta.Select(l => new
        {
            Id = -4000000000000000L - l.Id, x.IngresoId, x.Ingreso.CompraId,
            FechaRecepcion = l.Venta.FechaDescargo,
            ConfirmadoEnUtc = l.Venta.Documento.CreatedAt,
            x.Producto.Codigo, Producto = x.Producto.Nombre, Bodega = x.Estante.Bodega.Nombre, Estante = x.Estante.Codigo,
            Cantidad = -l.Cantidad, x.CostoUnitario, x.Lote, x.Caducidad, x.Serie,
            IngresoLineaId = x.Id, EdicionCompraId = 0L, ValeId = 0L, DocumentoId = l.Venta.DocumentoId,
            DevolucionId = 0L, ReintegroId = 0L, DescargoReintegradoId = 0L, DocumentoReintegradoId = 0L, Condicion = (string?)null,
            OperacionId = 0L, PendienteDelta = 0m, TipoAjuste = (string?)null,
        }));
        var ajustes = alcance.SelectMany(x => x.OperacionesInventario.Where(l => l.Cantidad > 0m && !l.EsContrapartidaDerivada).Select(l => new
        {
            Id = -6000000000000000L - l.Id, x.IngresoId, x.Ingreso.CompraId,
            FechaRecepcion = l.Operacion.Fecha, ConfirmadoEnUtc = l.Operacion.ConfirmadoEnUtc,
            x.Producto.Codigo, Producto = x.Producto.Nombre, Bodega = x.Estante.Bodega.Nombre, Estante = x.Estante.Codigo,
            Cantidad = l.Operacion.Tipo == "recuperacion" || (l.Operacion.Tipo == "inverso" && l.Operacion.InversaDe!.Tipo == "recuperacion")
                ? 0m : l.Operacion.Tipo == "inverso" ? l.Cantidad : -l.Cantidad, x.CostoUnitario, x.Lote, x.Caducidad, x.Serie,
            IngresoLineaId = x.Id, EdicionCompraId = 0L, ValeId = 0L, DocumentoId = 0L,
            DevolucionId = x.DevolucionCliente == null ? 0L : x.DevolucionCliente.DevolucionId,
            ReintegroId = x.ReintegroInvalidacion == null ? 0L : x.ReintegroInvalidacion.ReintegroId,
            DescargoReintegradoId = x.ReintegroInvalidacion == null ? 0L : x.ReintegroInvalidacion.DescargoId,
            DocumentoReintegradoId = x.ReintegroInvalidacion == null ? 0L : x.ReintegroInvalidacion.Reintegro.Venta.DocumentoId,
            Condicion = x.DevolucionCliente != null ? x.DevolucionCliente.Condicion : x.ReintegroInvalidacion == null ? null : x.ReintegroInvalidacion.Condicion,
            OperacionId = l.OperacionId, PendienteDelta = x.PendienteDisposicion ? (l.Operacion.Tipo == "inverso" ? l.Cantidad : -l.Cantidad) : 0m,
            TipoAjuste = (string?)(l.Operacion.Tipo == "inverso" && l.Operacion.InversaDe!.Tipo == "recuperacion" ? "inverso_recuperacion" : l.Operacion.Tipo),
        }));
        var movimientosBodega = entradas.Concat(compensaciones).Concat(salidas).Concat(ventas).Concat(ajustes);
        var periodo = movimientosBodega;
        var saldoInicial = 0m;
        var pendienteInicial = 0m;
        if (desde is { } inicial)
        {
            saldoInicial = await movimientosBodega.Where(x => x.FechaRecepcion < inicial).SumAsync(x => x.Cantidad, ct);
            pendienteInicial = await movimientosBodega.Where(x => x.FechaRecepcion < inicial).SumAsync(x => x.PendienteDelta, ct);
            periodo = periodo.Where(x => x.FechaRecepcion >= inicial);
        }
        if (hasta is { } final) periodo = periodo.Where(x => x.FechaRecepcion <= final);
        var saldoCierre = saldoInicial + await periodo.SumAsync(x => x.Cantidad, ct);
        var acumulado = saldoInicial;
        var pendienteAcumulado = pendienteInicial;
        var pagina = periodo;
        if (despuesDe is { } cursor)
        {
            var limite = await periodo.Where(x => x.Id == cursor)
                .Select(x => new { x.FechaRecepcion, x.ConfirmadoEnUtc, x.IngresoId, x.Id })
                .SingleOrDefaultAsync(ct);
            if (limite is null) throw Error("pagina", "Actualiza la consulta para volver a la primera pÃ¡gina.");
            // El cursor sigue el orden temporal y distingue entradas de compensaciones.
            pagina = periodo.Where(x => x.FechaRecepcion > limite.FechaRecepcion
                || (x.FechaRecepcion == limite.FechaRecepcion && (x.ConfirmadoEnUtc > limite.ConfirmadoEnUtc
                || (x.ConfirmadoEnUtc == limite.ConfirmadoEnUtc && (x.IngresoId > limite.IngresoId
                || (x.IngresoId == limite.IngresoId && x.Id > limite.Id))))));
            acumulado = saldoCierre - await pagina.SumAsync(x => x.Cantidad, ct);
            pendienteAcumulado = pendienteInicial + await periodo.SumAsync(x => x.PendienteDelta, ct) - await pagina.SumAsync(x => x.PendienteDelta, ct);
        }

        var tamano = porPagina is 10 or 20 or 50 ? porPagina.Value : 25;
        var total = await periodo.CountAsync(ct);
        var filas = await pagina.OrderBy(x => x.FechaRecepcion).ThenBy(x => x.ConfirmadoEnUtc)
            .ThenBy(x => x.IngresoId).ThenBy(x => x.Id).Take(tamano + 1).ToListAsync(ct);
        var movimientos = filas.Take(tamano).Select(x => {
            acumulado += x.Cantidad;
            pendienteAcumulado += x.PendienteDelta;
            return new {
            x.Id, x.IngresoId, x.CompraId, x.FechaRecepcion, x.Codigo, x.Producto, x.Bodega, x.Estante,
            Cantidad = DecimalTexto(x.Cantidad), CostoUnitario = DecimalTexto(x.CostoUnitario),
            Saldo = DecimalTexto(acumulado), disponible = DecimalTexto(acumulado - pendienteAcumulado),
            disponiblePorMovimientos = DecimalTexto(acumulado - pendienteAcumulado),
            pendienteDisposicion = Abastecimiento.Exacta(pendienteAcumulado), x.Lote, x.Caducidad, x.Serie,
            tipoMovimiento = x.TipoAjuste is "recuperacion" or "inverso_recuperacion" ? x.TipoAjuste : x.TipoAjuste != null ? "ajuste_inventario" : x.DocumentoId != 0 ? "descargo_venta" : x.ValeId != 0 ? "salida_interna" : x.EdicionCompraId != 0 ? "compensacion" : x.DevolucionId != 0 ? "devolucion_cliente" : x.ReintegroId != 0 ? "reintegro_invalidacion" : "ingreso",
            DevolucionId = x.DevolucionId == 0 ? (long?)null : x.DevolucionId, x.Condicion,
            ReintegroId = x.ReintegroId == 0 ? (long?)null : x.ReintegroId,
            OperacionInventarioId = x.OperacionId == 0 ? (long?)null : x.OperacionId,
            DescargoReintegradoId = x.DescargoReintegradoId == 0 ? (long?)null : x.DescargoReintegradoId,
            DocumentoReintegradoId = x.DocumentoReintegradoId == 0 ? (long?)null : x.DocumentoReintegradoId,
            x.IngresoLineaId, EdicionCompraId = x.EdicionCompraId == 0 ? (long?)null : x.EdicionCompraId,
            ValeId = x.ValeId == 0 ? (long?)null : x.ValeId,
            DocumentoId = x.DocumentoId == 0 ? (long?)null : x.DocumentoId,
        }; }).ToList();
        return Ok(new
        {
            SaldoInicial = DecimalTexto(saldoInicial), SaldoCierre = DecimalTexto(saldoCierre),
            disponibleOperativoActual = DecimalTexto(disponibleActual), fechaDisponibilidadActual = hoy, movimientos, total,
            Siguiente = filas.Count > tamano ? movimientos[^1].Id : (long?)null,
        });
    }

    private static string DecimalTexto(decimal valor) => valor.ToString(System.Globalization.CultureInfo.InvariantCulture);

    [HttpGet("ingresos/{id:long}")]
    public async Task<IActionResult> Consultar(long id, CancellationToken ct)
    {
        var empresa = await EmpresaAsync(ct);
        var ingreso = await db.IngresosInventario.AsNoTracking().Where(x => x.EmpresaId == empresa && x.Id == id)
            .Select(x => new
            {
                x.Id, x.FechaRecepcion, x.CompraId, x.ProveedorId, x.ConfirmadoEnUtc, x.Observacion,
                TipoDte = x.Compra == null || x.Compra.Origen != Compra.Json ? null : x.Compra.Tipo,
                TipoDocumentoRespaldo = x.Compra != null && x.Compra.Origen == Compra.Manual ? x.Compra.Tipo : x.TipoDocumentoRespaldo,
                NumeroDocumentoRespaldo = x.Compra == null ? x.NumeroDocumentoRespaldo : x.Compra.NumeroControl,
                Proveedor = x.Compra != null ? x.Compra.Proveedor.Nombre : x.Proveedor == null ? null : x.Proveedor.Nombre,
            }).SingleOrDefaultAsync(ct);
        if (ingreso is null) return NotFound();
        var distribucion = (await Abastecimiento.ConReferencias(db, Abastecimiento.Distribuciones(db, empresa)
            .Where(x => x.IngresoLinea.IngresoId == id)).ToArrayAsync(ct)).ToLookup(x => x.IngresoLineaId);
        var lineas = await Detalles(db.LineasIngresoInventario.AsNoTracking().Where(x => x.EmpresaId == empresa && x.IngresoId == id)).ToListAsync(ct);
        return Ok(new { ingreso.Id, ingreso.FechaRecepcion, ingreso.CompraId, ingreso.ProveedorId, ingreso.ConfirmadoEnUtc,
            distribucion = lineas.Where(l => l.CompraLineaNumero != null || distribucion.Contains(l.Id))
                .SelectMany(l => Abastecimiento.Detalle(l.Id, l.Cantidad, l.Serie, distribucion[l.Id])),
            ingreso.TipoDte, ingreso.TipoDocumentoRespaldo, ingreso.NumeroDocumentoRespaldo, ingreso.Proveedor, ingreso.Observacion,
            lineas });
    }

    [HttpPost("ingresos")]
    public async Task<IActionResult> Confirmar(ConfirmarIngreso request, CancellationToken ct)
    {
        var empresa = await EmpresaAsync(ct);
        var actor = usuario.UserId!;
        if (request.Clave == Guid.Empty || request.FechaRecepcion == default || request.Lineas is not { Length: > 0 })
            throw Error("ingreso", "Indica la fecha de recepciÃ³n y agrega al menos una lÃ­nea.");
        if (request.Lineas.Any(x => x is null))
            throw Error("ingreso", "Revisa las lÃ­neas del ingreso.");
        request = request with { Lineas = request.Lineas.Select((x, i) => x with
            { Unidad = TextoBreve(x.Unidad, 60, $"linea-{i + 1}", "la unidad documentada") }).ToArray() };
        for (var i = 0; i < request.Lineas.Length; i++)
        {
            var cantidad = request.Lineas[i].Cantidad;
            if (cantidad <= 0 || cantidad >= 100000000000000m || Escala(cantidad) > 4)
                throw LineaError(i + 1, "Ingresa una cantidad vÃ¡lida, mayor que cero y con hasta cuatro decimales.");
        }
        request = NormalizarRespaldo(request);
        var huella = Huella(request with { Aprobacion = null });
        await using var tx = await db.IniciarTransaccionAsync(ct);
        await db.Database.ExecuteSqlInterpolatedAsync(
            $"SELECT pg_advisory_xact_lock(hashtextextended({$"inventario:{empresa}:{request.Clave}"}, 0))", ct);
        var anterior = await db.IngresosInventario.AsNoTracking().SingleOrDefaultAsync(x => x.EmpresaId == empresa && x.Clave == request.Clave, ct);
        if (anterior is not null)
        {
            if (anterior.Huella != huella)
                throw new ConflictException("Esta confirmaciÃ³n ya se usÃ³ con otros datos. Revisa el ingreso registrado.");
            return Ok(new { anterior.Id });
        }

        await ValidarOrigenAsync(empresa, request, ct);
        var ubicaciones = await BloquearUbicacionesAsync(empresa, request.Lineas.Select(x => x.EstanteId), ct);
        var productos = new Dictionary<long, Producto>();
        foreach (var id in request.Lineas.Select(x => x.ProductoId).Distinct().Order())
        {
            var producto = await db.BloquearProductoInventarioAsync(empresa, id, ct);
            if (producto is null) throw Error("producto", "Selecciona un producto de tu empresa.");
            productos.Add(id, producto);
        }
        var paises = request.Lineas.Select(x => x.PaisCodigo?.Trim()).OfType<string>().Where(x => x.Length > 0).Distinct().ToArray();
        if (paises.Length > 0) await db.BloquearCatalogoMaestroAsync("CAT020", ct);
        var paisesActivos = paises.Length == 0 ? [] : await db.Paises.Where(x => x.Activo && paises.Contains(x.Codigo))
            .Select(x => x.Codigo).ToArrayAsync(ct);
        var ingreso = new IngresoInventario { EmpresaId = empresa, Clave = request.Clave, Huella = huella,
            FechaRecepcion = request.FechaRecepcion, CompraId = request.CompraId, ProveedorId = request.ProveedorId,
            TipoDocumentoRespaldo = request.TipoDocumentoRespaldo, NumeroDocumentoRespaldo = request.NumeroDocumentoRespaldo,
            Observacion = request.Observacion,
            ConfirmadoPor = actor, ConfirmadoEnUtc = DateTime.UtcNow };
        var filasLote = new List<(int Numero, LineaIngresoInventario Linea)>();
        var series = new HashSet<(long Producto, string Serie)>();
        var comprasOrigen = request.CompraId is long compraOrigen ? new[] { compraOrigen } : [];
        var asignacionesOrigen = await Abastecimiento.Consultar(db, empresa, comprasOrigen, null, ct);
        var distribuir = new Abastecimiento.Recepcion(db, empresa, asignacionesOrigen);
        var recibidasOrigen = await RecepcionCompra.RecibidasAsync(db, empresa, comprasOrigen, ct);
        var lineasOrigen = await db.Compras.AsNoTracking().Where(x => x.EmpresaId == empresa && comprasOrigen.Contains(x.Id))
            .SelectMany(x => x.Lineas).ToDictionaryAsync(x => x.Id, ct);
        var atribuidasOrigen = await Abastecimiento.Distribuciones(db, empresa)
            .Where(x => lineasOrigen.Keys.ToArray().Contains(x.CompraLineaId))
            .GroupBy(x => x.CompraLineaId).ToDictionaryAsync(x => x.Key, x => x.Sum(y => y.Cantidad), ct);
        for (var i = 0; i < request.Lineas.Length; i++)
        {
            var fila = request.Lineas[i];
            var primeraFisica = ingreso.Lineas.Count;
            var numero = i + 1;
            var producto = productos[fila.ProductoId];
            var unidad = producto.UnidadCodigo;
            if (unidad is null || (fila.Unidad is not null && fila.Unidad != unidad))
                throw LineaError(numero, "Usa la unidad de la ficha del producto. Si está por verificar, revisa la ficha.");
            if (fila.CompraLineaId is long lineaCompra && lineasOrigen.TryGetValue(lineaCompra, out var documentada)
                && documentada.Unidad is { } unidadCompra && RecepcionCompra.Normalizar(unidadCompra) != unidad)
                throw LineaError(numero, "La unidad de la factura no coincide con la del producto. Revisa el respaldo.");
            var control = producto.TipoControlInventario;
            if (control is not ("NINGUNO" or "LOTE" or "SERIE") || control != fila.Control)
                throw LineaError(numero, "Revisa el tipo de control del producto.");
            if (fila.CostoUnitario is not { } costo || costo <= 0 || costo >= 1000000000000m || Escala(costo) > 8)
                throw LineaError(numero, "Ingresa un costo en dÃ³lares mayor que cero y con hasta ocho decimales.");
            var pais = Texto(fila.PaisCodigo);
            if (pais is not null && (control == "NINGUNO" || !paisesActivos.Contains(pais)))
                throw LineaError(numero, "Selecciona un paÃ­s disponible para esta lÃ­nea o deja el campo vacÃ­o.");

            LineaIngresoInventario CrearLinea(decimal cantidad, string? serie = null, string? lote = null, DateOnly? caducidad = null) =>
                new() { EmpresaId = empresa, ProductoId = fila.ProductoId, EstanteId = fila.EstanteId,
                    BodegaId = ubicaciones[fila.EstanteId], Control = control, Cantidad = cantidad, CostoUnitario = costo,
                    Serie = serie, Lote = lote, Caducidad = caducidad, PaisCodigo = pais, CompraLineaId = fila.CompraLineaId,
                    Unidad = unidad };

            if (control == "SERIE")
            {
                if (fila.Series is not { Length: > 0 } || fila.Series.Length != fila.Cantidad)
                    throw LineaError(numero, "Captura un nÃºmero de serie por cada unidad.");
                foreach (var valor in fila.Series)
                {
                    var serie = Codigo(valor, numero, "Ingresa un nÃºmero de serie vÃ¡lido.");
                    if (!series.Add((fila.ProductoId, serie)))
                        throw LineaError(numero, $"La serie {serie} ya aparece en este ingreso.");
                    ingreso.Lineas.Add(CrearLinea(1, serie: serie));
                }
            }
            else if (control == "LOTE")
            {
                var lote = Codigo(fila.Lote, numero, "Ingresa el cÃ³digo del lote.");
                if (fila.Caducidad is not { } caducidad || caducidad == default)
                    throw LineaError(numero, "Ingresa la fecha de caducidad indicada en el lote.");
                var linea = CrearLinea(fila.Cantidad, lote: lote, caducidad: caducidad);
                ingreso.Lineas.Add(linea);
                filasLote.Add((numero, linea));
            }
            else ingreso.Lineas.Add(CrearLinea(fila.Cantidad));
            if (fila.CompraLineaId is long origen)
                distribuir.Distribuir(lineasOrigen[origen],
                    recibidasOrigen.GetValueOrDefault(origen) - atribuidasOrigen.GetValueOrDefault(origen),
                    ingreso.Lineas.GetRange(primeraFisica, ingreso.Lineas.Count - primeraFisica), fila.Distribucion);
            else if (fila.Distribucion is { Length: > 0 })
                throw LineaError(numero, "Selecciona una línea de compra para distribuir esta recepción.");
        }

        foreach (var grupo in series.GroupBy(x => x.Producto))
        {
            var numeros = grupo.Select(x => x.Serie).ToArray();
            var repetida = await db.Existencias(empresa).Where(x =>
                x.ProductoId == grupo.Key && x.Serie != null && numeros.Contains(x.Serie)).Select(x => x.Serie).FirstOrDefaultAsync(ct);
            if (repetida is not null)
                throw new ConflictException($"La serie {repetida} ya estÃ¡ registrada para este producto. Revisa el nÃºmero.");
        }

        var diferencias = await RevisarLotesAsync(empresa, filasLote, ct);
        if (diferencias.Count > 0)
        {
            var firma = Huella(new { empresa, actor, huella, diferencias });
            if (!AprobacionValida(request.Aprobacion, firma))
                return Ok(new { revision = revisiones.Protect(firma, TimeSpan.FromMinutes(15)), diferencias });
            ingreso.DiscrepanciasAprobadas = JsonSerializer.Serialize(diferencias);
        }
        db.IngresosInventario.Add(ingreso);
        try { await db.SaveChangesAsync(ct); }
        catch (DbUpdateException ex) when (ex.InnerException is PostgresException
            { SqlState: PostgresErrorCodes.UniqueViolation, ConstraintName: LineaIngresoInventarioConfiguration.SerieUnica })
        { throw new ConflictException("Una serie ya estÃ¡ registrada para este producto. Revisa los nÃºmeros de serie."); }
        await tx.CommitAsync(ct);
        return CreatedAtAction(nameof(Consultar), new { id = ingreso.Id }, new { ingreso.Id });
    }

    private async Task<Dictionary<long, long>> BloquearUbicacionesAsync(long empresa, IEnumerable<long> estantes, CancellationToken ct)
    {
        var ids = estantes.Distinct().ToArray();
        var ubicaciones = await db.Estantes.Where(x => ids.Contains(x.Id) && x.Bodega.EmpresaId == empresa)
            .Select(x => new { x.Id, x.BodegaId }).ToDictionaryAsync(x => x.Id, x => x.BodegaId, ct);
        if (ubicaciones.Count != ids.Length) throw Error("estante", "Selecciona un estante de tu empresa.");
        foreach (var id in ubicaciones.Values.Distinct().Order())
            if ((await db.BloquearBodegaAsync(empresa, id, ct))?.Activo != true)
                throw Error("estante", "Una bodega estÃ¡ inactiva. Selecciona otro estante.");
        foreach (var id in ids.Order())
            if ((await db.BloquearEstanteAsync(ubicaciones[id], id, ct))?.Activo != true)
                throw Error("estante", "Un estante estÃ¡ inactivo. Selecciona otro.");
        return ubicaciones;
    }

    private async Task ValidarOrigenAsync(long empresa, ConfirmarIngreso request, CancellationToken ct)
    {
        if (request.CompraId is { } c)
        {
            var compra = await db.Compras.AsNoTracking().Include(x => x.Lineas).SingleOrDefaultAsync(x => x.Id == c && x.EmpresaId == empresa, ct);
            if (request.ProveedorId.HasValue || compra is null)
                throw Error("compra", "Selecciona una compra de tu empresa. El proveedor se toma de la compra.");
            await RecepcionCompra.BloquearCompraAsync(db, compra, ct);
            compra = await db.Compras.AsNoTracking().Include(x => x.Lineas).SingleAsync(x => x.Id == c && x.EmpresaId == empresa, ct);
            var elegibles = compra.Lineas.Where(x => x.Destino == LineaCompra.Inventario).ToDictionary(x => x.Id);
            if (elegibles.Count == 0)
                throw Error("compra", "Esta compra no tiene lÃ­neas clasificadas para inventario.");
            for (var i = 0; i < request.Lineas.Length; i++)
            {
                var fila = request.Lineas[i];
                if (fila.CompraLineaId is not { } id || !elegibles.TryGetValue(id, out var comprada))
                    throw LineaError(i + 1, "Selecciona una lÃ­nea de inventario de la compra elegida.");
                if (comprada.Unidad is not null && fila.Unidad is not null && RecepcionCompra.Normalizar(comprada.Unidad) != RecepcionCompra.Normalizar(fila.Unidad))
                    throw LineaError(i + 1, "Usa la misma unidad que figura en la factura.");
            }
            if ((await RecepcionCompra.CandidatosAsync(db, empresa, [compra], ct))[c].Count > 0)
                throw new ConflictException("Ya hay un ingreso con este respaldo. RevÃ­salo antes de recibir mÃ¡s mercancÃ­a.", "COMPRA_INGRESO_POR_REVISAR");
            var recibidas = await RecepcionCompra.RecibidasAsync(db, empresa, [c], ct);
            foreach (var grupo in request.Lineas.GroupBy(x => x.CompraLineaId!.Value))
                if (grupo.Sum(x => x.Cantidad) + recibidas.GetValueOrDefault(grupo.Key) > elegibles[grupo.Key].Cantidad)
                    throw new ConflictException("La cantidad supera lo pendiente de recibir. Revisa la lÃ­nea.", "COMPRA_SALDO_INSUFICIENTE");
        }
        else if (request.Lineas.Any(x => x.CompraLineaId.HasValue))
            throw Error("compra", "Selecciona la compra a la que corresponde la lÃ­nea de inventario.");
        if (request.ProveedorId is { } p)
        {
            if (request.NumeroDocumentoRespaldo is not null) await RecepcionCompra.BloquearProveedorAsync(db, empresa, p, ct);
            if (!await db.Proveedores.AnyAsync(x => x.Id == p && x.EmpresaId == empresa && x.Activo, ct))
                throw Error("proveedor", "Selecciona un proveedor activo de tu empresa.");
        }
    }

    private static ConfirmarIngreso NormalizarRespaldo(ConfirmarIngreso request)
    {
        var tipo = TextoBreve(request.TipoDocumentoRespaldo, 60, "tipo-documento-respaldo", "el tipo de documento");
        var numero = TextoBreve(request.NumeroDocumentoRespaldo, 100, "numero-documento-respaldo", "el nÃºmero de documento");
        var observacion = TextoBreve(request.Observacion, 250, "observacion", "la observaciÃ³n");
        if (request.CompraId.HasValue && (tipo is not null || numero is not null))
            throw Error("compra", "El respaldo se toma de la compra seleccionada. Quita la referencia manual.");
        if ((tipo is null) != (numero is null))
            throw Error(tipo is null ? "tipo-documento-respaldo" : "numero-documento-respaldo",
                "Completa el tipo y el nÃºmero del documento de respaldo, o deja ambos campos vacÃ­os.");
        return request with { TipoDocumentoRespaldo = tipo, NumeroDocumentoRespaldo = numero, Observacion = observacion };
    }

    private static string? TextoBreve(string? valor, int limite, string campo, string etiqueta)
    {
        var texto = Texto(valor);
        if (texto is not null && (texto.Length > limite || texto.Any(char.IsControl)))
            throw Error(campo, $"Revisa {etiqueta}. Escribe hasta {limite} caracteres en una lÃ­nea.");
        return texto;
    }

    private async Task<List<Diferencia>> RevisarLotesAsync(long empresa, List<(int Numero, LineaIngresoInventario Linea)> filas, CancellationToken ct)
    {
        var diferencias = new List<Diferencia>();
        foreach (var grupo in filas.GroupBy(x => (x.Linea.ProductoId, Lote: x.Linea.Lote!)))
        {
            var previas = await db.Existencias(empresa).Where(x => x.ProductoId == grupo.Key.ProductoId && x.Lote == grupo.Key.Lote)
                .Select(x => x.Caducidad!.Value).Distinct().ToListAsync(ct);
            var todas = previas.Concat(grupo.Select(x => x.Linea.Caducidad!.Value)).Distinct().Order().ToArray();
            foreach (var (numero, linea) in grupo)
            {
                var otras = todas.Where(f => f != linea.Caducidad).ToArray();
                if (otras.Length > 0) diferencias.Add(new(numero, linea.ProductoId, grupo.Key.Lote, linea.Caducidad!.Value, otras));
            }
        }
        return diferencias;
    }

    private bool AprobacionValida(string? token, string firma)
    {
        if (string.IsNullOrEmpty(token)) return false;
        try { return revisiones.Unprotect(token) == firma; }
        catch (Exception ex) when (ex is CryptographicException or FormatException) { return false; }
    }

    private static IQueryable<DetalleLinea> Detalles(IQueryable<LineaIngresoInventario> q, bool saldo = false) =>
        q.OrderBy(x => x.Id).ConSaldoCalculado().Select(s => new DetalleLinea(s.Linea.Id, s.Linea.IngresoId, s.Linea.Ingreso.FechaRecepcion, s.Linea.Ingreso.CompraId,
            s.Linea.Producto.Codigo, s.Linea.Producto.Nombre, s.Linea.Estante.Bodega.Nombre, s.Linea.Estante.Codigo, saldo ? s.Fisico : s.Linea.Cantidad,
            s.Linea.CostoUnitario, s.Linea.Lote, s.Linea.Caducidad, s.Linea.Serie, s.Linea.Pais == null ? null : s.Linea.Pais.Nombre,
            s.Linea.CompraLinea == null ? null : s.Linea.CompraLinea.Numero, s.Linea.Unidad, s.Linea.Compensacion != null));

    public sealed record DetalleLinea(long Id, long IngresoId, DateOnly FechaRecepcion, long? CompraId, string Codigo,
        string Producto, string Bodega, string Estante, decimal Cantidad,
        [property: JsonNumberHandling(JsonNumberHandling.WriteAsString)] decimal CostoUnitario,
        string? Lote, DateOnly? Caducidad, string? Serie, string? Pais, int? CompraLineaNumero, string? Unidad, bool Compensada);

    private async Task<long> EmpresaAsync(CancellationToken ct) =>
        (await acceso.ConsultarAsync(ct))?.Empresa?.Id ?? throw new UnauthorizedAccessException();
    private static string Huella<T>(T datos) => Convert.ToHexString(SHA256.HashData(JsonSerializer.SerializeToUtf8Bytes(datos)));
    private static string? Texto(string? valor) => string.IsNullOrWhiteSpace(valor) ? null : valor.Trim();
    private static string Codigo(string? valor, int linea, string mensaje) =>
        Texto(valor) is { Length: <= 100 } texto && !texto.Any(char.IsControl) ? texto.ToUpperInvariant() : throw LineaError(linea, mensaje);
    private static int Escala(decimal valor) => (decimal.GetBits(valor)[3] >> 16) & 0xff;
    private static ValidationException LineaError(int linea, string mensaje) => Error($"linea-{linea}", $"LÃ­nea {linea}. {mensaje}");
    private static ValidationException Error(string campo, string mensaje) => new([new ValidationFailure(campo, mensaje)]);
}
