using System.Globalization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TributoSV.Api.Proveedores;
using TributoSV.Domain.Entities;

namespace TributoSV.Api.Controllers;

public sealed partial class ComprasController
{
    [HttpGet]
    public async Task<IActionResult> Listar(string? buscar, DateOnly? desde, DateOnly? hasta, string? origen,
        CancellationToken ct, int page = 1, int pageSize = 25)
    {
        if (desde > hasta) throw Error("desde", "La fecha inicial debe ser anterior o igual a la fecha final.");
        if (origen is not (null or Compra.Json or Compra.Manual)) throw Error("origen", "Selecciona un origen disponible.");
        var empresa = await EmpresaAsync(ct);
        var consulta = db.Compras.AsNoTracking().Where(x => x.EmpresaId == empresa.Id);
        if (desde.HasValue) consulta = consulta.Where(x => x.FechaEmision >= desde.Value);
        if (hasta.HasValue) consulta = consulta.Where(x => x.FechaEmision <= hasta.Value);
        if (origen is not null) consulta = consulta.Where(x => x.Origen == origen);
        if (!string.IsNullOrWhiteSpace(buscar))
        {
            var termino = buscar.Trim().ToUpperInvariant();
            consulta = consulta.Where(x => x.NumeroControl.ToUpper().Contains(termino) || x.Proveedor.Nombre.ToUpper().Contains(termino));
        }
        if (pageSize is not (10 or 20 or 25 or 50)) pageSize = 25;
        await using var tx = await db.IniciarTransaccionAsync(ct, System.Data.IsolationLevel.RepeatableRead);
        var total = await consulta.CountAsync(ct);
        page = Math.Clamp(page, 1, Math.Max(1, (int)Math.Ceiling(total / (double)pageSize)));
        var filas = await consulta.Include(x => x.Proveedor).Include(x => x.Lineas)
            .OrderByDescending(x => x.FechaEmision).ThenByDescending(x => x.Id)
            .Skip((page - 1) * pageSize).Take(pageSize).ToListAsync(ct);
        var saldos = await RecepcionCompra.RecibidasAsync(db, empresa.Id, filas.Select(x => x.Id).ToArray(), ct);
        var pendientes = await RecepcionCompra.CandidatosAsync(db, empresa.Id, filas, ct);
        var items = filas.Select(x => new
        {
            x.Id, x.ProveedorId, proveedor = x.Proveedor.Nombre, x.Origen, tipo = RecepcionCompra.TipoVisible(x),
            numeroDocumento = x.NumeroControl, x.FechaEmision, x.Moneda, x.Total,
            totalExacto = DecimalExacto(x.Total),
            estadoRecepcion = RecepcionCompra.Estado(x, saldos, pendientes[x.Id].Count > 0),
        }).ToArray();
        return Ok(new { items, total, page, pageSize });
    }

    [HttpGet("{id:long}")]
    public async Task<IActionResult> Consultar(long id, CancellationToken ct)
    {
        var empresa = await EmpresaAsync(ct);
        await using var tx = await db.IniciarTransaccionAsync(ct, System.Data.IsolationLevel.RepeatableRead);
        var compra = await db.Compras.AsNoTracking().Where(x => x.EmpresaId == empresa.Id && x.Id == id)
            .Include(x => x.Proveedor).Include(x => x.Lineas).Include(x => x.CuentaPorPagar).SingleOrDefaultAsync(ct);
        if (compra is null) return NotFound();

        var recibidas = await RecepcionCompra.RecibidasAsync(db, empresa.Id, [id], ct);
        var candidatos = await RecepcionCompra.CandidatosAsync(db, empresa.Id, [compra], ct);
        var unidades = compra.Origen == Compra.Json ? compra.Lineas.Select(l => l.Unidad).OfType<string>().Distinct().ToArray() : [];
        var nombresUnidad = unidades.Length == 0 ? new Dictionary<string, string>()
            : await db.UnidadesMedida.Where(x => unidades.Contains(x.Codigo)).ToDictionaryAsync(x => x.Codigo, x => x.Nombre, ct);
        var directas = db.IngresosInventario.AsNoTracking().Where(x => x.EmpresaId == empresa.Id && x.CompraId == id).Select(x => x.Id);
        var historicas = db.Set<AsignacionConciliacion>().AsNoTracking().Where(x => x.Activa && x.Conciliacion.EmpresaId == empresa.Id
            && x.Conciliacion.CompraId == id).Select(x => x.Conciliacion.IngresoId);
        var recepciones = await directas.Union(historicas).OrderBy(x => x).ToArrayAsync(ct);
        var asignaciones = (await Abastecimiento.Consultar(db, empresa.Id, [id], null, ct)).ToLookup(x => x.CompraLineaId);
        return Ok(new
        {
            compra.Id, empresa = empresa.RazonSocial, proveedor = compra.Proveedor.Nombre, compra.ProveedorId,
            compra.RevisionEdicion,
            tipo = RecepcionCompra.TipoVisible(compra), compra.Version, compra.Origen, numeroDocumento = compra.NumeroControl,
            compra.SeriePeriodo, compra.EvidenciaDistincion, observacion = compra.ObservacionInterna,
            condicionDocumentada = compra.CuentaPorPagar?.CondicionDocumentada,
            cuentaPorPagar = await PuedeVerCxP(ct) ? FichaCxP(compra, await PagadoCxP(compra, ct)) : null,
            compra.Impuestos, compra.Descuentos, compra.Cargos,
            impuestosExactos = DecimalExacto(compra.Impuestos), descuentosExactos = DecimalExacto(compra.Descuentos),
            cargosExactos = DecimalExacto(compra.Cargos),
            estadoRecepcion = RecepcionCompra.Estado(compra, recibidas, candidatos[id].Count > 0), recepciones,
            datos = DatosConTotalExacto(new DatosDteCompra(compra.CodigoGeneracion, compra.Ambiente, compra.NumeroControl,
                compra.FechaEmision, compra.Moneda, compra.Total, compra.CuentaPorPagar?.CondicionDocumentada)),
            lineas = compra.Lineas.OrderBy(l => l.Numero).Select(l => new
            {
                l.Id, l.Numero, l.Descripcion, l.Cantidad, l.Destino, l.Unidad, l.Importe,
                asignaciones = asignaciones[l.Id],
                general = l.Destino == LineaCompra.Inventario
                    ? Abastecimiento.General(l, recibidas.GetValueOrDefault(l.Id), asignaciones[l.Id]) : null,
                importeExacto = DecimalExacto(l.Importe),
                unidadNombre = l.Unidad is { } unidad ? nombresUnidad.GetValueOrDefault(unidad, unidad) : null,
                recibida = l.Destino == LineaCompra.Inventario ? recibidas.GetValueOrDefault(l.Id) : (decimal?)null,
                pendiente = l.Destino == LineaCompra.Inventario ? Math.Max(0, l.Cantidad - recibidas.GetValueOrDefault(l.Id)) : (decimal?)null,
            }).ToArray(),
        });
    }

    private static object DatosConTotalExacto(DatosDteCompra datos) => new
    {
        datos.CodigoGeneracion, datos.Ambiente, datos.NumeroControl, datos.FechaEmision, datos.Moneda, datos.Total, datos.CondicionDocumentada,
        totalExacto = DecimalExacto(datos.Total),
    };

    private static string? DecimalExacto(decimal? importe) => importe?.ToString(CultureInfo.InvariantCulture);
}
