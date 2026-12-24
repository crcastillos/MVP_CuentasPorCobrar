using System.Globalization;
using System.Text.Json.Serialization;
using FluentValidation;
using FluentValidation.Results;
using Microsoft.EntityFrameworkCore;
using TributoSV.Domain.Entities;
using TributoSV.Domain.Exceptions;
using TributoSV.Infrastructure.Persistence;

namespace TributoSV.Api.Controllers;

public sealed record CapturaDistribucion(long? AsignacionId,
    [property: JsonNumberHandling(JsonNumberHandling.AllowReadingFromString)] decimal Cantidad,
    string[]? Series);

internal static class Abastecimiento
{
    internal sealed record Asignacion(long Id, long PresupuestoId, string Referencia, int NumeroVersion,
        long PresupuestoLineaId, long CompraLineaId, long CompraId, string ProveedorNombre, string NumeroDocumento,
        string Origen, long ProductoId, string Unidad, long RevisionAsignacion,
        string Cantidad, string Recibida, string Pendiente);

    internal sealed record DistribucionDetalle(long IngresoLineaId, long? AsignacionId, string Cantidad,
        string? Referencia, int? NumeroVersion, string[]? Series);

    internal sealed record OrigenDistribucion(long? ConciliacionId, long IngresoLineaId, long AsignacionId,
        decimal Cantidad, long Referencia, int NumeroVersion, string? Serie);

    public static IQueryable<OrigenDistribucion> ConReferencias(AppDbContext db, IQueryable<DistribucionBajoPedido> consulta) =>
        from d in consulta
        join a in db.Set<AsignacionBajoPedido>() on d.AsignacionId equals a.Id
        let version = a.Adquisicion.Presupuesto
        select new OrigenDistribucion(d.ConciliacionId, d.IngresoLineaId, d.AsignacionId, d.Cantidad,
            db.Presupuestos.Where(x => x.EmpresaId == version.EmpresaId && x.GrupoVersion == version.GrupoVersion &&
                x.NumeroVersion == 1).Select(x => x.NumeroComercial ?? x.Id).First(),
            version.NumeroVersion, d.IngresoLinea.Serie);

    public static List<DistribucionDetalle> Detalle(long ingresoLineaId, decimal cantidad, string? serie,
        IEnumerable<OrigenDistribucion> distribuciones)
    {
        var partes = distribuciones.ToArray();
        var detalle = partes.Select(x => new DistribucionDetalle(ingresoLineaId, x.AsignacionId,
            Exacta(x.Cantidad), $"P-{x.Referencia}", x.NumeroVersion, x.Serie is null ? null : [x.Serie])).ToList();
        var general = cantidad - partes.Sum(x => x.Cantidad);
        if (general > 0)
            detalle.Add(new(ingresoLineaId, null, Exacta(general), null, null, serie is null ? null : [serie]));
        return detalle;
    }

    public static string Exacta(decimal cantidad) => cantidad.ToString("0.############################", CultureInfo.InvariantCulture);

    public static IQueryable<DistribucionBajoPedido> Distribuciones(AppDbContext db, long empresa) =>
        db.Set<DistribucionBajoPedido>().AsNoTracking().Where(x => x.EmpresaId == empresa &&
            (x.ConciliacionId == null || db.Set<AsignacionConciliacion>().Any(a => a.Activa &&
                a.ConciliacionId == x.ConciliacionId && a.IngresoLineaId == x.IngresoLineaId)));

    public static async Task<Asignacion[]> Consultar(AppDbContext db, long empresa, long[]? compras,
        long? presupuesto, CancellationToken ct)
    {
        var consulta = db.Set<AsignacionBajoPedido>().AsNoTracking().Where(x => x.EmpresaId == empresa && x.Cantidad > 0);
        if (compras is not null) consulta = consulta.Where(x => compras.Contains(x.CompraId));
        if (presupuesto is not null) consulta = consulta.Where(x => x.PresupuestoId == presupuesto);
        var distribuciones = Distribuciones(db, empresa);
        var filas = await (from x in consulta
                          join compra in db.Compras on x.CompraId equals compra.Id
                          orderby x.Id
                          select new
        {
            x.Id, x.PresupuestoId, x.Adquisicion.Presupuesto.GrupoVersion, x.Adquisicion.Presupuesto.NumeroVersion,
            x.PresupuestoLineaId, x.CompraLineaId, x.PresupuestoLinea.ProductoId, x.Unidad, x.Cantidad,
            x.CompraId, ProveedorNombre = compra.Proveedor.Nombre, NumeroDocumento = compra.NumeroControl, compra.Origen,
            RevisionAsignacion = db.Set<CambioAsignacionBajoPedido>().Where(c => c.EmpresaId == empresa &&
                c.AsignacionId == x.Id).Max(c => c.Id),
            Recibida = distribuciones.Where(r => r.AsignacionId == x.Id).Sum(r => r.Cantidad),
        }).ToArrayAsync(ct);
        var grupos = filas.Select(x => x.GrupoVersion).Distinct().ToArray();
        var referencias = await db.Presupuestos.AsNoTracking().Where(x => x.EmpresaId == empresa &&
            x.NumeroVersion == 1 && grupos.Contains(x.GrupoVersion))
            .ToDictionaryAsync(x => x.GrupoVersion, x => x.NumeroComercial ?? x.Id, ct);
        return filas.Select(x => new Asignacion(x.Id, x.PresupuestoId, $"P-{referencias[x.GrupoVersion]}",
            x.NumeroVersion, x.PresupuestoLineaId, x.CompraLineaId, x.CompraId, x.ProveedorNombre, x.NumeroDocumento,
            x.Origen, x.ProductoId!.Value, x.Unidad, x.RevisionAsignacion,
            Exacta(x.Cantidad), Exacta(x.Recibida), Exacta(x.Cantidad - x.Recibida))).ToArray();
    }

    public static object General(LineaCompra linea, decimal fisica, IEnumerable<Asignacion> asignaciones)
    {
        var cantidad = linea.Cantidad - asignaciones.Sum(x => Parse(x.Cantidad));
        var recibida = fisica - asignaciones.Sum(x => Parse(x.Recibida));
        return new { cantidad = Exacta(cantidad), recibida = Exacta(recibida), pendiente = Exacta(cantidad - recibida) };
    }

    private static decimal Parse(string cantidad) => decimal.Parse(cantidad, CultureInfo.InvariantCulture);

    internal sealed class Recepcion(AppDbContext db, long empresa, Asignacion[] asignaciones)
    {
        private readonly Dictionary<long, decimal> capturadas = new();
        private readonly Dictionary<long, decimal> generales = new();
        private readonly ILookup<long, Asignacion> porLinea = asignaciones.ToLookup(x => x.CompraLineaId);

        public void Distribuir(LineaCompra compra, decimal recibidoGeneralPrevio, IReadOnlyList<LineaIngresoInventario> fisicas,
            CapturaDistribucion[]? captura, ConciliacionIngreso? conciliacion = null)
        {
            var opciones = porLinea[compra.Id].ToDictionary(x => x.Id);
            var cantidad = fisicas.Sum(x => x.Cantidad);
            var serie = fisicas[0].Serie is not null;
            if (opciones.Count == 0 && captura is not { Length: > 0 }) return;
            if (captura is not { Length: > 0 } || captura.Any(x => x is null || x.Cantidad <= 0 ||
                x.Cantidad > cantidad || x.Cantidad.Scale > 4) || captura.Sum(x => x.Cantidad) != cantidad ||
                captura.Select(x => x.AsignacionId).Distinct().Count() != captura.Length)
                throw Error("Distribuye todas las unidades recibidas entre los destinos de esta línea.");

            var numeros = fisicas.Where(x => x.Serie is not null).ToDictionary(x => x.Serie!, StringComparer.OrdinalIgnoreCase);
            var usadas = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            foreach (var parte in captura)
            {
                if (serie && (parte.Series is null || parte.Series.Length != parte.Cantidad ||
                    parte.Series.Any(s => s is null || !numeros.ContainsKey(s.Trim()) || !usadas.Add(s.Trim()))))
                    throw Error("Selecciona las series recibidas para cada destino, una sola vez.");
                if (!serie && parte.Series is { Length: > 0 })
                    throw Error("Esta línea no se recibe por serie.");
                if (parte.AsignacionId is not { } id)
                {
                    var pendiente = compra.Cantidad - opciones.Values.Sum(x => Parse(x.Cantidad)) - recibidoGeneralPrevio;
                    generales[compra.Id] = generales.GetValueOrDefault(compra.Id) + parte.Cantidad;
                    if (generales[compra.Id] > pendiente) throw Cambio();
                    continue;
                }

                if (!opciones.TryGetValue(id, out var opcion)) throw Cambio();
                if (fisicas.Any(x => x.ProductoId != opcion.ProductoId ||
                    RecepcionCompra.Normalizar(x.Unidad) != RecepcionCompra.Normalizar(opcion.Unidad)))
                    throw Error("Revisa el producto y la unidad verificados para el presupuesto.");
                capturadas[id] = capturadas.GetValueOrDefault(id) + parte.Cantidad;
                if (capturadas[id] > Parse(opcion.Pendiente)) throw Cambio();
                foreach (var fisica in serie ? parte.Series!.Select(s => numeros[s.Trim()]) : fisicas)
                    db.Add(new DistribucionBajoPedido
                    {
                        EmpresaId = empresa, CompraLineaId = compra.Id, AsignacionId = id,
                        IngresoLinea = fisica.Id == 0 ? fisica : null!, IngresoLineaId = fisica.Id,
                        Cantidad = serie ? 1 : parte.Cantidad, Conciliacion = conciliacion,
                    });
            }
        }
    }

    private static ValidationException Error(string mensaje) => new([new ValidationFailure("distribucion", mensaje)]);
    private static ConflictException Cambio() => new(
        "Las cantidades cambiaron mientras registrabas la recepción. Revisa los pendientes.", "ADQUISICION_DISTRIBUCION_CAMBIO");
}
