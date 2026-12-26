using System.Data;
using System.Globalization;
using FluentValidation;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TributoSV.Domain.Entities;

namespace TributoSV.Api.Controllers;

public sealed partial class PresupuestosController
{
    private sealed record FilaFacturacion(long Id, long Referencia, int NumeroVersion, string Cliente,
        string Tipo, DateOnly? ValidoHasta, DateTime ActualizadoEn, string Total, bool PuedeFacturar, string? Motivo);

    [HttpGet("facturacion")]
    public async Task<IActionResult> ListarFacturacion(int pagina, int tamano, string? buscar, string? tipo, CancellationToken ct)
    {
        if (await acceso.ConsultarAsync(ct) is not { Empresa: { } cuenta, CarteraEmpresa: true }) return Forbid();
        if (tipo is not (null or "" or "01" or "03"))
            throw ErrorFacturacion("tipo", "Selecciona Factura o Crédito fiscal.");

        tamano = tamano is 10 or 20 or 50 ? tamano : 20;
        pagina = Math.Clamp(pagina, 1, int.MaxValue / tamano);
        var hoy = FechaFacturacion();
        await using var tx = await db.IniciarTransaccionAsync(ct, IsolationLevel.RepeatableRead);
        var versiones = db.Presupuestos.AsNoTracking().Where(p => p.EmpresaId == cuenta.Id);
        var anticipos = db.Set<AnticipoPresupuesto>().Where(a => a.EmpresaId == cuenta.Id);
        var ventas = db.Set<VentaPresupuesto>().Where(v => v.EmpresaId == cuenta.Id);
        var candidatas = versiones.Where(p => p.Estado == Presupuesto.Aprobado && p.Cliente.EmpresaId == cuenta.Id
            && !versiones.Any(v => v.GrupoVersion == p.GrupoVersion && v.Estado == Presupuesto.Aprobado && v.NumeroVersion > p.NumeroVersion)
            && !ventas.Any(v => v.GrupoVersion == p.GrupoVersion));
        if (!string.IsNullOrEmpty(tipo)) candidatas = candidatas.Where(p => p.Tipo == tipo);

        var consulta = candidatas.Include(p => p.Cliente).Include(p => p.Lineas).ThenInclude(l => l.Unidad).AsSplitQuery()
            .Select(p => new { Presupuesto = p, Referencia = versiones
                .Where(v => v.GrupoVersion == p.GrupoVersion && v.NumeroVersion == 1)
                .Select(v => v.NumeroComercial ?? v.Id).First() });
        var termino = (buscar ?? "").Trim().ToLowerInvariant();
        if (termino.Length > 0)
        {
            var referencia = long.TryParse(termino.StartsWith("p-") ? termino[2..] : termino, out var numero) ? numero : (long?)null;
            consulta = consulta.Where(x => x.Referencia == referencia ||
                (x.Presupuesto.NombreClienteRevisado ?? x.Presupuesto.Cliente.Nombre).ToLower().Contains(termino));
        }

        var total = await consulta.CountAsync(ct);
        pagina = Math.Min(pagina, total == 0 ? 1 : (total - 1) / tamano + 1);
        var filas = await consulta.OrderByDescending(x => x.Presupuesto.ActualizadoEn)
            .ThenByDescending(x => x.Presupuesto.Id).Skip((pagina - 1) * tamano).Take(tamano).ToListAsync(ct);
        if (filas.Count == 0)
        {
            await tx.CommitAsync(ct);
            return Ok(new { pagina, tamano, total, items = Array.Empty<FilaFacturacion>() });
        }

        var empresa = await db.Set<Empresa>().AsNoTracking().SingleAsync(x => x.Id == cuenta.Id, ct);
        var ids = filas.Select(x => x.Presupuesto.Id).ToArray();
        var grupos = filas.Select(x => x.Presupuesto.GrupoVersion).ToArray();
        var anticiposPorGrupo = await anticipos.Where(a => grupos.Contains(a.GrupoVersion))
            .ToDictionaryAsync(a => a.GrupoVersion, a => a.PresupuestoId, ct);
        var productosPagina = filas.SelectMany(x => x.Presupuesto.Lineas).Where(l => l.ProductoId != null)
            .Select(l => l.ProductoId!.Value).Distinct().ToArray();
        var unidadesPorVerificar = (await db.Productos.Where(p => p.EmpresaId == cuenta.Id
            && productosPagina.Contains(p.Id) && p.UnidadCodigo == null).Select(p => p.Id).ToArrayAsync(ct)).ToHashSet();
        var actividades = filas.Select(x => x.Presupuesto.Cliente.Actividad).Append(empresa.Actividad).OfType<string>().Distinct().ToArray();
        var nombres = await db.ActividadesEconomicas.Where(a => actividades.Contains(a.Codigo))
            .ToDictionaryAsync(a => a.Codigo, a => a.Nombre, ct);
        var motivos = filas.ToDictionary(x => x.Presupuesto.Id, x =>
        {
            var p = x.Presupuesto;
            var lineas = p.Lineas.Where(l => l.ProductoId != null).ToArray();
            return MotivoDatosFacturacion(p, lineas, lineas.Any(l => unidadesPorVerificar.Contains(l.ProductoId!.Value)),
                lineas.All(l => l.Unidad?.Activo == true),
                anticiposPorGrupo.TryGetValue(p.GrupoVersion, out var anticipo) && anticipo != p.Id)
                ?? MotivoContenidoFacturacion(p, lineas, empresa, nombres, hoy);
        });
        var productos = filas.Where(x => motivos[x.Presupuesto.Id] is null).SelectMany(x => x.Presupuesto.Lineas)
            .Where(RequiereDescargo).Select(l => l.ProductoId!.Value).Distinct().ToArray();
        var origenes = productos.Length == 0 ? [] : await OrigenesFacturacion(cuenta.Id, productos, null, ct);
        var atribuciones = productos.Length == 0 ? new AtribucionesVenta([], []) :
            await AtribucionesFacturacion(cuenta.Id, ids, origenes.Select(o => o.IngresoLineaId).ToArray(), ct);
        var porProducto = origenes.ToLookup(o => o.ProductoId);
        var items = filas.Select(x =>
        {
            var p = x.Presupuesto;
            var motivo = motivos[p.Id] ?? MotivoDescargo(p.Lineas.Where(RequiereDescargo), porProducto, atribuciones);
            return new FilaFacturacion(p.Id, x.Referencia, p.NumeroVersion, p.NombreClienteRevisado ?? p.Cliente.Nombre,
                p.Tipo, p.ValidoHasta, p.ActualizadoEn, Dinero(p.Subtotal + p.Iva), motivo is null, motivo);
        }).ToArray();
        await tx.CommitAsync(ct);
        return Ok(new { pagina, tamano, total, items });
    }

    private static string? MotivoContenidoFacturacion(Presupuesto p, LineaPresupuesto[] lineas, Empresa empresa,
        IReadOnlyDictionary<string, string> actividades, DateOnly hoy)
    {
        if (lineas.Length == 0 || p.Subtotal + p.Iva >= 100000000000m)
            return "Revisa los renglones y el total del presupuesto.";
        try
        {
            ValidarImportesFacturacion(p, lineas);
            // Solo se validan los datos existentes. La condición, hora e identificadores reales se capturan al confirmar.
            var contenido = ContenidoFiscalVenta.Crear(p, empresa, actividades.GetValueOrDefault(empresa.Actividad ?? ""),
                actividades.GetValueOrDefault(p.Cliente.Actividad ?? ""), hoy, TimeOnly.MinValue, 1,
                lineas.ToDictionary(l => l.Id, l => int.Parse(l.UnidadCodigo!, CultureInfo.InvariantCulture)), ObservacionesFacturacion(p));
            ValidarContenidoFiscal(contenido, p.Tipo, pendiente: true);
            return null;
        }
        catch (ValidationException)
        {
            return "Revisa los datos fiscales y los importes del presupuesto.";
        }
    }

    private static string? MotivoDescargo(IEnumerable<LineaPresupuesto> lineas,
        ILookup<long, OrigenFiscal> porProducto, AtribucionesVenta atribuciones)
    {
        var requeridas = lineas.OrderBy(l => l.Posicion).ToArray();
        if (requeridas.Any(l => l.Cantidad is not { } cantidad || decimal.Round(cantidad, 4) != cantidad)) return "Revisa la cantidad de los renglones de inventario.";
        var usado = new Dictionary<long, decimal>();
        var seleccion = new Dictionary<(long Linea, long Origen), decimal>();
        foreach (var bajoPedido in new[] { true, false })
        foreach (var linea in requeridas)
        {
            var falta = bajoPedido ? atribuciones.Lineas.GetValueOrDefault(linea.Id) : linea.Cantidad!.Value
                - porProducto[linea.ProductoId!.Value].Sum(o => seleccion.GetValueOrDefault((linea.Id, o.IngresoLineaId)));
            foreach (var origen in porProducto[linea.ProductoId!.Value])
            {
                if (falta <= 0) break;
                if (origen.Unidad != linea.UnidadCodigo) continue;
                var libre = origen.Saldo - usado.GetValueOrDefault(origen.IngresoLineaId);
                if (bajoPedido) libre = Math.Min(libre, DisponibleBajoPedido(atribuciones, linea.Id, origen));
                var tomar = Math.Min(libre, falta);
                if (tomar <= 0 || (origen.Serie != null && tomar != 1)) continue;
                var clave = (linea.Id, origen.IngresoLineaId);
                seleccion[clave] = seleccion.GetValueOrDefault(clave) + tomar;
                usado[origen.IngresoLineaId] = usado.GetValueOrDefault(origen.IngresoLineaId) + tomar;
                falta -= tomar;
            }
            if (falta != 0)
            {
                var producto = linea.Codigo ?? linea.Nombre ?? "este producto";
                if (bajoPedido) return $"Faltan existencias de {producto} asignadas a este presupuesto. Revisa la recepción.";
                var cantidad = Abastecimiento.Exacta(falta);
                return falta == 1 ? $"Falta 1 unidad de {producto}." : $"Faltan {cantidad} unidades de {producto}.";
            }
            if (seleccion.Count > 2000) return "Revisa la selección de existencias. Hay demasiados orígenes para esta venta.";
        }
        return null;
    }
}
