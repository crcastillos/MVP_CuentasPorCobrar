using System.Globalization;
using System.Security.Cryptography;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TributoSV.Domain.Entities;
using TributoSV.Domain.Enums;
using TributoSV.Domain.Exceptions;

namespace TributoSV.Api.Controllers;

public sealed record CapturaLineaDespacho(long DescargoId, string? Cantidad);
public sealed record CapturaDespacho(Guid Clave, int Revision, CapturaLineaDespacho[]? Lineas);

public sealed partial class InventarioController
{
    private const string EntregaSinVerificar = "sin_verificar";
    private const string EntregaPendiente = "pendiente";
    private const string EntregaParcial = "parcial";
    private const string EntregaCompleta = "completo";
    private const string CompletarDatosDespacho = "Completa los datos fiscales antes de confirmar el despacho.";
    private const string LoteVencidoDespacho = "Este lote venció. Revisa la entrega antes de continuar.";

    private sealed record OrigenDespachoDto(long DescargoId, string Bodega, string Estante, string? Lote, string? Serie,
        DateOnly? Caducidad, string Cantidad, string? Despachada, string? Pendiente, bool PuedeDespachar, string? Motivo,
        string? Devuelta, string? Reintegrada, string? NoEntregadaBloqueada);
    private sealed record LineaDespachoDto(long LineaId, string? Codigo, string Nombre, string? Unidad,
        string Facturada, string? Despachada, string? Pendiente, OrigenDespachoDto[] Origenes,
        string? Devuelta, string? Reintegrada, string? NoEntregadaBloqueada);

    [HttpGet("despachos")]
    public async Task<IActionResult> ListarDespachos(int pagina, int tamano, string? buscar, string? estado, CancellationToken ct)
    {
        var empresa = await EmpresaAsync(ct);
        if (estado is not (null or "" or EntregaSinVerificar or EntregaPendiente or EntregaParcial or EntregaCompleta))
            throw Error("estado", "Selecciona un estado de entrega.");
        tamano = tamano is 10 or 20 or 50 ? tamano : 20;
        var hoy = FechaDespacho(DateTime.UtcNow);
        await using var tx = await db.IniciarTransaccionAsync(ct, System.Data.IsolationLevel.RepeatableRead);
        var presupuestos = db.Presupuestos.AsNoTracking().Where(p => p.EmpresaId == empresa);
        var consulta = VentasDespachables(empresa).Select(v => new
        {
            Venta = v,
            v.Documento.NumeroControl,
            FechaVenta = v.FechaDescargo,
            NumeroVersion = presupuestos.Where(p => p.Id == v.PresupuestoId).Select(p => p.NumeroVersion).First(),
            Referencia = presupuestos.Where(p => p.GrupoVersion == v.GrupoVersion && p.NumeroVersion == 1)
                .Select(p => p.NumeroComercial ?? p.Id).First(),
            Fiscal = v.Documento.Estado == EstadoDocumento.Validado && v.Documento.CodigoGeneracion != null &&
                v.Documento.NumeroControl != null && v.Documento.SelloRecibido != null,
            Estado = !v.SeguimientoDespacho ? EntregaSinVerificar : !v.Despachos.Any() ? EntregaPendiente :
                v.Descargos.Any(d => d.Cantidad > d.LineasDespacho.Sum(l => l.Cantidad)) ? EntregaParcial : EntregaCompleta,
            OrigenVigente = v.Descargos.Any(d => (d.IngresoLinea.Caducidad == null || d.IngresoLinea.Caducidad >= hoy) &&
                d.Cantidad > d.LineasDespacho.Sum(l => l.Cantidad)),
        });
        if (!string.IsNullOrEmpty(estado)) consulta = consulta.Where(x => x.Estado == estado);
        if (buscar?.Trim().ToUpperInvariant() is { Length: > 0 } termino)
        {
            var numero = long.TryParse(termino.StartsWith("P-") ? termino[2..] : termino, out var referencia) ? referencia : (long?)null;
            consulta = consulta.Where(x => x.Referencia == numero ||
                (x.NumeroControl != null && x.NumeroControl.ToUpper().Contains(termino)));
        }
        var total = await consulta.CountAsync(ct);
        pagina = Math.Clamp(pagina, 1, total == 0 ? 1 : (total - 1) / tamano + 1);
        var filas = await consulta.OrderByDescending(x => x.FechaVenta).ThenByDescending(x => x.Venta.Id)
            .Skip((pagina - 1) * tamano).Take(tamano).ToArrayAsync(ct);
        var items = filas.Select(x =>
        {
            var motivo = MotivoDespacho(x.Estado, x.Fiscal, x.OrigenVigente);
            return new { ventaId = x.Venta.Id, x.Venta.DocumentoId, referencia = $"P-{x.Referencia}", x.NumeroVersion, x.NumeroControl,
                x.FechaVenta, estadoFiscal = EstadoFiscalDespacho(x.Fiscal), estadoEntrega = x.Estado, puedeDespachar = motivo is null, motivo };
        }).ToArray();
        await tx.CommitAsync(ct);
        return Ok(new { items, total, pagina, tamano });
    }

    [HttpGet("despachos/{ventaId:long}")]
    public async Task<IActionResult> ConsultarDespacho(long ventaId, CancellationToken ct)
    {
        var empresa = await EmpresaAsync(ct);
        await using var tx = await db.IniciarTransaccionAsync(ct, System.Data.IsolationLevel.RepeatableRead);
        var venta = await VentaDespacho(empresa, ventaId, ct);
        if (venta is null) return NotFound();
        var detalle = await DetalleDespacho(venta, FechaDespacho(DateTime.UtcNow), ct);
        await tx.CommitAsync(ct);
        return Ok(detalle);
    }

    [HttpPost("despachos/{ventaId:long}")]
    public async Task<IActionResult> ConfirmarDespacho(long ventaId, CapturaDespacho captura, CancellationToken ct)
    {
        var empresa = await EmpresaAsync(ct);
        var actor = usuario.UserId!;
        if (captura.Clave == Guid.Empty) throw Error("clave", "Vuelve a abrir el registro de despacho.");
        if (captura.Revision < 0 || captura.Lineas is not { Length: > 0 and <= 2000 })
            throw Error("lineas", "Indica las cantidades que deseas entregar.");
        var cantidades = new SortedDictionary<long, decimal>();
        foreach (var linea in captura.Lineas)
        {
            if (linea is null || linea.DescargoId <= 0 || linea.Cantidad is not { Length: > 0 and <= 19 } texto ||
                texto.Any(c => !char.IsAsciiDigit(c) && c != '.') ||
                !decimal.TryParse(texto, NumberStyles.AllowDecimalPoint, CultureInfo.InvariantCulture, out var cantidad) ||
                cantidad <= 0 || cantidad >= 100000000000000m || cantidad.Scale > 4 || !cantidades.TryAdd(linea.DescargoId, cantidad))
                throw Error("lineas", "Usa cantidades positivas de hasta cuatro decimales y selecciona cada origen una vez.");
        }
        var huella = Convert.ToHexString(SHA256.HashData(JsonSerializer.SerializeToUtf8Bytes(new
        {
            captura.Revision,
            lineas = cantidades.Select(x => new { x.Key, cantidad = Abastecimiento.Exacta(x.Value) }),
        })));
        await using var tx = await db.IniciarTransaccionAsync(ct);
        await RecepcionCompra.BloquearAsync(db, $"despacho-clave:{empresa}:{captura.Clave}", ct);
        await RecepcionCompra.BloquearAsync(db, $"despacho-venta:{empresa}:{ventaId}", ct);
        var venta = await VentaDespacho(empresa, ventaId, ct);
        if (venta is null) return NotFound();
        var ahora = DateTime.UtcNow;
        var hoy = FechaDespacho(ahora);
        var anterior = await db.Set<DespachoVenta>().AsNoTracking()
            .SingleOrDefaultAsync(d => d.EmpresaId == empresa && d.Clave == captura.Clave, ct);
        if (anterior is not null)
        {
            if (anterior.VentaId != ventaId || anterior.ActorId != actor || anterior.Huella != huella)
                throw new ConflictException("Esta confirmación ya se usó con otros datos.", "DESPACHO_CLAVE");
            return Ok(new { despachoId = anterior.Id, detalle = await DetalleDespacho(venta, hoy, ct) });
        }
        var bloqueado = await db.Database.SqlQuery<long>($"SELECT id AS \"Value\" FROM documentos WHERE id = {venta.DocumentoId} AND empresa_id = {empresa} FOR UPDATE").ToListAsync(ct);
        if (bloqueado.Count != 1) return NotFound();
        if (await db.Set<InvalidacionDocumento>().AnyAsync(i => i.EmpresaId == empresa && i.DocumentoId == venta.DocumentoId, ct) ||
            await db.Set<CoberturaFiscalDevolucion>().AnyAsync(c => c.EmpresaId == empresa && c.DocumentoOriginalId == venta.DocumentoId &&
                c.Activa && c.Respaldo.Tipo == "invalidacion", ct))
            throw new ConflictException("El DTE está invalidado. No se permiten nuevos despachos.", "DTE_INVALIDADO");
        if (!venta.SeguimientoDespacho || !FiscalRegistradoDespacho(venta))
            throw new ConflictException(venta.SeguimientoDespacho ? CompletarDatosDespacho :
                "Esta venta anterior no tiene entrega verificada.", "DESPACHO_NO_PERMITIDO");
        if (captura.Revision != venta.Despachos.Count) throw CambioDespacho();
        var descargos = venta.Descargos.ToDictionary(x => x.Id);
        var entregas = CantidadesDespachadas(venta);
        var lineas = new List<LineaDespachoVenta>();
        foreach (var (id, cantidad) in cantidades)
        {
            if (!descargos.TryGetValue(id, out var origen)) throw Error("lineas", "Selecciona un origen de esta venta.");
            if (origen.IngresoLinea.Caducidad < hoy) throw new ConflictException(LoteVencidoDespacho, "DESPACHO_NO_PERMITIDO");
            if (origen.IngresoLinea.Serie is not null && cantidad != 1)
                throw Error("lineas", "Entrega cada serie como una unidad completa.");
            if (cantidad > origen.Cantidad - entregas.GetValueOrDefault(id)) throw CambioDespacho();
            lineas.Add(new LineaDespachoVenta { EmpresaId = empresa, VentaId = ventaId, DescargoId = id, Cantidad = cantidad });
        }
        var nombre = await db.Users.Where(x => x.Id == actor).Select(x => x.NombreCompleto).SingleAsync(ct);
        var despacho = new DespachoVenta
        {
            EmpresaId = empresa, VentaId = ventaId, Clave = captura.Clave, Huella = huella, Fecha = hoy,
            ConfirmadoEn = ahora, ActorId = actor, ConfirmadoPor = string.IsNullOrWhiteSpace(nombre) ? "Cuenta de empresa" : nombre,
            Lineas = lineas,
        };
        db.Add(despacho);
        await db.SaveChangesAsync(ct);
        var actual = (await VentaDespacho(empresa, ventaId, ct))!;
        var detalle = await DetalleDespacho(actual, hoy, ct);
        await tx.CommitAsync(ct);
        return Created($"/api/inventario/despachos/{ventaId}", new { despachoId = despacho.Id, detalle });
    }

    private IQueryable<VentaPresupuesto> VentasDespachables(long empresa) => db.Set<VentaPresupuesto>().AsNoTracking()
        .Where(v => v.EmpresaId == empresa && v.Descargos.Any());

    private Task<VentaPresupuesto?> VentaDespacho(long empresa, long ventaId, CancellationToken ct) =>
        VentasDespachables(empresa).Include(v => v.Documento)
            .Include(v => v.Descargos).ThenInclude(d => d.PresupuestoLinea)
            .Include(v => v.Descargos).ThenInclude(d => d.IngresoLinea).ThenInclude(i => i.Estante).ThenInclude(e => e.Bodega)
            .Include(v => v.Descargos).ThenInclude(d => d.IngresoLinea).ThenInclude(i => i.Ingreso)
            .Include(v => v.Despachos).ThenInclude(d => d.Lineas).AsSplitQuery().SingleOrDefaultAsync(v => v.Id == ventaId, ct);

    private async Task<object> DetalleDespacho(VentaPresupuesto venta, DateOnly hoy, CancellationToken ct)
    {
        var versiones = db.Presupuestos.AsNoTracking().Where(p => p.EmpresaId == venta.EmpresaId && p.GrupoVersion == venta.GrupoVersion);
        var version = await versiones.Where(p => p.Id == venta.PresupuestoId).Select(p => new
        {
            p.NumeroVersion,
            Referencia = versiones.Where(v => v.NumeroVersion == 1).Select(v => v.NumeroComercial ?? v.Id).First(),
        }).SingleAsync(ct);
        var entregas = CantidadesDespachadas(venta);
        var reintegradas = await CantidadesReintegradas(venta.EmpresaId, venta.Id, ct);
        var devueltas = await db.Set<LineaDevolucionCliente>().AsNoTracking()
            .Where(d => d.EmpresaId == venta.EmpresaId && d.VentaId == venta.Id)
            .GroupBy(d => d.DescargoId).Select(g => new { Id = g.Key, Cantidad = g.Sum(d => d.Cantidad) })
            .ToDictionaryAsync(x => x.Id, x => x.Cantidad, ct);
        var fiscal = FiscalRegistradoDespacho(venta);
        var invalidado = await db.Set<InvalidacionDocumento>().AnyAsync(i => i.EmpresaId == venta.EmpresaId && i.DocumentoId == venta.DocumentoId, ct) ||
            await db.Set<CoberturaFiscalDevolucion>().AnyAsync(c => c.EmpresaId == venta.EmpresaId && c.DocumentoOriginalId == venta.DocumentoId && c.Activa && c.Respaldo.Tipo == "invalidacion", ct);
        var estado = !venta.SeguimientoDespacho ? EntregaSinVerificar : venta.Despachos.Count == 0 ? EntregaPendiente :
            venta.Descargos.Any(d => d.Cantidad > entregas.GetValueOrDefault(d.Id)) ? EntregaParcial : EntregaCompleta;
        var motivo = invalidado ? "El DTE está invalidado. No se permiten nuevos despachos." : MotivoDespacho(estado, fiscal, venta.Descargos.Any(d =>
            (d.IngresoLinea.Caducidad is null || d.IngresoLinea.Caducidad >= hoy) && d.Cantidad > entregas.GetValueOrDefault(d.Id)));
        var lineas = venta.Descargos.GroupBy(d => d.PresupuestoLineaId).OrderBy(g => g.First().PresupuestoLinea.Posicion)
            .Select(g =>
            {
                var linea = g.First().PresupuestoLinea;
                var facturada = g.Sum(d => d.Cantidad);
                var despachada = g.Sum(d => entregas.GetValueOrDefault(d.Id));
                return new LineaDespachoDto(linea.Id, linea.Codigo, linea.Nombre ?? "Producto", linea.UnidadCodigo, Abastecimiento.Exacta(facturada),
                    MedidaDespacho(venta, despachada), MedidaDespacho(venta, facturada - despachada),
                    g.OrderBy(d => d.Id).Select(d =>
                    {
                        var i = d.IngresoLinea;
                        var cantidad = entregas.GetValueOrDefault(d.Id);
                        var pendiente = d.Cantidad - cantidad;
                        var motivoOrigen = motivo ?? (pendiente == 0 ? "Este origen ya se entregó." :
                            i.Caducidad < hoy ? LoteVencidoDespacho : null);
                        return new OrigenDespachoDto(d.Id, i.Estante.Bodega.Nombre, i.Estante.Codigo, i.Lote, i.Serie, i.Caducidad,
                            Abastecimiento.Exacta(d.Cantidad), MedidaDespacho(venta, cantidad), MedidaDespacho(venta, pendiente), motivoOrigen is null, motivoOrigen,
                            MedidaDespacho(venta, devueltas.GetValueOrDefault(d.Id)), MedidaDespacho(venta, reintegradas.GetValueOrDefault(d.Id)),
                            invalidado ? MedidaDespacho(venta, pendiente - reintegradas.GetValueOrDefault(d.Id)) : null);
                    }).ToArray(), MedidaDespacho(venta, g.Sum(d => devueltas.GetValueOrDefault(d.Id))),
                    MedidaDespacho(venta, g.Sum(d => reintegradas.GetValueOrDefault(d.Id))),
                    invalidado ? MedidaDespacho(venta, facturada - despachada - g.Sum(d => reintegradas.GetValueOrDefault(d.Id))) : null);
            }).ToArray();
        var origenes = venta.Descargos.ToDictionary(d => d.Id);
        var historial = venta.Despachos.OrderByDescending(d => d.ConfirmadoEn).ThenByDescending(d => d.Id).Select(d => new
        {
            d.Id, d.Fecha, d.ConfirmadoEn, d.ConfirmadoPor,
            lineas = d.Lineas.OrderBy(l => l.DescargoId).Select(l =>
            {
                var origen = origenes[l.DescargoId];
                return new { l.DescargoId, lineaId = origen.PresupuestoLineaId, origen.PresupuestoLinea.Codigo,
                    nombre = origen.PresupuestoLinea.Nombre ?? "Producto", cantidad = Abastecimiento.Exacta(l.Cantidad), origen.IngresoLinea.Lote, origen.IngresoLinea.Serie };
            }).ToArray(),
        }).ToArray();
        return new { ventaId = venta.Id, venta.DocumentoId, referencia = $"P-{version.Referencia}", version.NumeroVersion,
            venta.Documento.NumeroControl, fechaVenta = venta.FechaDescargo, estadoFiscal = EstadoFiscalDespacho(fiscal), dteInvalidado = invalidado,
            estadoEntrega = estado, puedeDespachar = motivo is null, motivo, revision = venta.Despachos.Count, lineas, historial };
    }

    private static string? MedidaDespacho(VentaPresupuesto venta, decimal cantidad) =>
        venta.SeguimientoDespacho ? Abastecimiento.Exacta(cantidad) : null;

    private static Dictionary<long, decimal> CantidadesDespachadas(VentaPresupuesto venta) =>
        venta.Despachos.SelectMany(d => d.Lineas).GroupBy(l => l.DescargoId).ToDictionary(g => g.Key, g => g.Sum(l => l.Cantidad));

    private static bool FiscalRegistradoDespacho(VentaPresupuesto venta) => venta.Documento.Estado == EstadoDocumento.Validado &&
        !string.IsNullOrWhiteSpace(venta.Documento.CodigoGeneracion) && !string.IsNullOrWhiteSpace(venta.Documento.NumeroControl) &&
        !string.IsNullOrWhiteSpace(venta.Documento.SelloRecibido);

    private static string EstadoFiscalDespacho(bool fiscal) => fiscal ? "registrado" : "pendiente";

    private static string? MotivoDespacho(string estado, bool fiscal, bool origenVigente) => estado switch
    {
        EntregaSinVerificar => "Esta venta anterior no tiene entrega verificada.",
        EntregaCompleta => "Ya se entregaron todas las unidades de esta venta.",
        _ when !fiscal => CompletarDatosDespacho,
        _ when !origenVigente => LoteVencidoDespacho,
        _ => null,
    };

    private static DateOnly FechaDespacho(DateTime utc) => DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(utc,
        TimeZoneInfo.FindSystemTimeZoneById("America/El_Salvador")));

    private static ConflictException CambioDespacho() =>
        new("El pendiente cambió. Actualiza la venta y revisa la cantidad.", "DESPACHO_CAMBIO");
}
