using Microsoft.EntityFrameworkCore;
using TributoSV.Domain.Entities;
using TributoSV.Infrastructure.Persistence;

namespace TributoSV.Api.Controllers;

internal static class RecepcionCompra
{
    public static string? Normalizar(string? valor) => valor?.Trim().ToUpperInvariant();

    public static string TipoDocumento(string valor) => Normalizar(valor) switch
    {
        "01" or "DTE-01" or "FACTURA" => "01",
        "03" or "DTE-03" or "COMPROBANTE DE CRÉDITO FISCAL" or "COMPROBANTE DE CREDITO FISCAL" or "CCF" => "03",
        var tipo => tipo!,
    };

    public static string TipoVisible(Compra compra) => (compra.Origen, compra.Tipo) switch
    {
        (Compra.Manual, "01") => "Factura",
        (Compra.Manual, "03") => "Comprobante de crédito fiscal",
        _ => compra.Tipo,
    };

    public static string ReferenciaCompacta(string valor) =>
        valor.Replace("-", "").Replace("/", "").Replace(".", "").Replace(" ", "");

    public static Task BloquearAsync(AppDbContext db, string clave, CancellationToken ct) =>
        db.Database.ExecuteSqlInterpolatedAsync($"SELECT pg_advisory_xact_lock(hashtextextended({clave}, 0))", ct);

    public static Task BloquearProveedorAsync(AppDbContext db, long empresaId, long proveedorId, CancellationToken ct) =>
        BloquearAsync(db, FormattableString.Invariant($"compras:{empresaId}:{proveedorId}"), ct);

    public static async Task BloquearCompraAsync(AppDbContext db, Compra compra, CancellationToken ct)
    {
        await BloquearProveedorAsync(db, compra.EmpresaId, compra.ProveedorId, ct);
        await db.Database.ExecuteSqlInterpolatedAsync($"""
            SELECT id FROM compra_lineas WHERE compra_id = {compra.Id} ORDER BY id FOR UPDATE
            """, ct);
    }

    public static async Task<Dictionary<long, decimal>> RecibidasAsync(AppDbContext db, long empresa,
        long[] compras, CancellationToken ct)
    {
        if (compras.Length == 0) return [];
        var directas = db.Existencias(empresa)
            .Where(x => x.EmpresaId == empresa && x.CompraLineaId != null && x.Ingreso.CompraId != null &&
                compras.Contains(x.Ingreso.CompraId.Value))
            .Select(x => new { Linea = x.CompraLineaId!.Value, x.Cantidad });
        var historicas = db.Set<AsignacionConciliacion>().AsNoTracking()
            .Where(x => x.Activa && x.Conciliacion.EmpresaId == empresa && compras.Contains(x.Conciliacion.CompraId))
            .Where(x => !db.Set<CompensacionCompra>().Any(c => c.IngresoLineaId == x.IngresoLineaId))
            .Select(x => new { Linea = x.CompraLineaId, x.Cantidad });
        return await directas.Concat(historicas).GroupBy(x => x.Linea)
            .Select(x => new { Linea = x.Key, Cantidad = x.Sum(y => y.Cantidad) })
            .ToDictionaryAsync(x => x.Linea, x => x.Cantidad, ct);
    }

    public static string? Coincidencia(Compra compra, IngresoInventario ingreso)
    {
        if (ingreso.CompraId.HasValue)
            return ingreso.CompraId == compra.Id && ingreso.Lineas.Any(x => x.CompraLineaId == null) ? "exacta" : null;

        var numero = Normalizar(ingreso.NumeroDocumentoRespaldo);
        if (string.IsNullOrEmpty(numero)) return null;
        var tipo = ingreso.TipoDocumentoRespaldo is { } respaldo ? TipoDocumento(respaldo) : null;
        var referencia = Normalizar(compra.NumeroControl)!;
        if (numero == referencia)
            return tipo == compra.Tipo && string.IsNullOrEmpty(compra.SeriePeriodo) ? "exacta" : "probable";

        var compacta = ReferenciaCompacta(numero);
        var completa = ReferenciaCompacta(referencia);
        return tipo == compra.Tipo && compacta.Length >= 3 &&
            (completa == compacta || completa.StartsWith(compacta, StringComparison.Ordinal) ||
             completa.EndsWith(compacta, StringComparison.Ordinal)) ? "probable" : null;
    }

    public static IQueryable<IngresoInventario> IngresosDeProveedores(AppDbContext db, long empresa, long[] proveedores) =>
        db.IngresosInventario.AsNoTracking().Where(x => x.EmpresaId == empresa &&
            ((x.CompraId != null && proveedores.Contains(x.Compra!.ProveedorId) && x.Lineas.Any(l => l.CompraLineaId == null)) ||
             (x.CompraId == null && x.ProveedorId != null && proveedores.Contains(x.ProveedorId.Value) && x.NumeroDocumentoRespaldo != null)));

    public static async Task<Dictionary<long, List<CandidatoIngreso>>> CandidatosAsync(
        AppDbContext db, long empresa, IReadOnlyCollection<Compra> compras, CancellationToken ct)
    {
        if (compras.Count == 0) return [];
        var ingresos = await IngresosDeProveedores(db, empresa, compras.Select(x => x.ProveedorId).Distinct().ToArray())
            .Include(x => x.Lineas).ToListAsync(ct);
        var ids = compras.Select(x => x.Id).ToArray();
        var decisiones = await db.Set<ConciliacionIngreso>().AsNoTracking()
            .Where(x => x.EmpresaId == empresa && ids.Contains(x.CompraId))
            .GroupBy(x => new { x.CompraId, x.IngresoId }).Select(x => x.OrderByDescending(y => y.Id).First()).ToListAsync(ct);
        var resueltos = decisiones.Where(x => x.Estado != "retirada").Select(x => (x.CompraId, x.IngresoId)).ToHashSet();
        var ingresosIds = ingresos.Select(i => i.Id).ToArray();
        var asignados = (await db.Set<AsignacionConciliacion>().AsNoTracking()
            .Where(x => x.Activa && x.Conciliacion.EmpresaId == empresa && ingresosIds.Contains(x.Conciliacion.IngresoId))
            .Select(x => x.Conciliacion.IngresoId).Distinct().ToListAsync(ct)).ToHashSet();
        var porProveedor = ingresos.ToLookup(x => x.ProveedorId);
        var vinculados = ingresos.ToLookup(x => x.CompraId);
        var resultado = new Dictionary<long, List<CandidatoIngreso>>();
        foreach (var compra in compras)
        {
            resultado.Add(compra.Id, porProveedor[compra.ProveedorId].Concat(vinculados[compra.Id])
                .Where(x => !resueltos.Contains((compra.Id, x.Id)) && !asignados.Contains(x.Id))
                .DistinctBy(x => x.Id).Select(x => new { x.Id, Coincidencia = Coincidencia(compra, x) })
                .Where(x => x.Coincidencia != null)
                .Select(x => new CandidatoIngreso(x.Id, x.Coincidencia!)).ToList());
        }
        return resultado;
    }

    public static string Estado(Compra compra, IReadOnlyDictionary<long, decimal> recibidas, bool requiereRevision)
    {
        if (compra.Lineas.Count == 0) return "sin_clasificar";
        var lineas = compra.Lineas.Where(x => x.Destino == LineaCompra.Inventario).ToArray();
        if (lineas.Length == 0) return "no_requiere_recepcion";
        if (requiereRevision) return "requiere_revision";
        if (lineas.All(x => recibidas.GetValueOrDefault(x.Id) >= x.Cantidad)) return "recibida";
        return lineas.Any(x => recibidas.GetValueOrDefault(x.Id) > 0) ? "parcial" : "por_recibir";
    }

    internal sealed record CandidatoIngreso(long IngresoId, string Coincidencia);
}
