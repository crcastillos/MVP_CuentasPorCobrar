using System.Security.Cryptography;
using System.Text.Json;
using FluentValidation;
using FluentValidation.Results;
using Microsoft.EntityFrameworkCore;
using TributoSV.Domain.Entities;
using TributoSV.Domain.Enums;

namespace TributoSV.Application.Documents;

public class FiltrosReporteGeneral
{
    public DateOnly Desde { get; set; }
    public DateOnly Hasta { get; set; }
    public string Ambiente { get; set; } = "01";
    public string? Emisor { get; set; }
    public string? Cliente { get; set; }
    public string? NumeroControl { get; set; }
}

public sealed class FiltrosResumenVentas : FiltrosReporteGeneral
{
    public long? ClienteId { get; set; }
    public string? NitCliente { get; set; }
}

public sealed record ClienteReporteGeneral(string Nombre, int Ventas, decimal ComprasNetas);

public sealed record DesgloseSaldoReporte(decimal? BaseSinIva, decimal? Iva, decimal OtrosImportes,
    decimal SinDesglose, bool Prorrateado)
{
    public string? Nota => Prorrateado ? "Importes prorrateados por DTE cuando hay cobros o ajustes." : null;
}

public sealed record GrupoReporteGeneral(long EmisorId, string Emisor, string? Nit, string Moneda,
    int Ventas, int Notas, decimal? IngresosAntesDeNotas, decimal? Devoluciones, decimal? IvaVentas,
    decimal? IvaNotas, decimal RentaRetenidaDte, decimal RentaRetenidaItems, decimal TotalPagarDte,
    decimal CobradoAlCorte, decimal NotasAplicadasAlSaldo, decimal SaldoAlCorte, DesgloseSaldoReporte DesgloseSaldo,
    IReadOnlyList<ClienteReporteGeneral> Clientes, int DteSinBase, int DteSinIva, decimal AjustesAplicados = 0m)
{
    public decimal? IngresosNetos => IngresosAntesDeNotas - Devoluciones;
    public decimal? IvaNeto => IvaVentas - IvaNotas;
    public decimal? IvaPorPagar => IvaNeto;
    public decimal SaldoAntesDeRetenciones => TotalPagarDte - CobradoAlCorte - NotasAplicadasAlSaldo - AjustesAplicados;
}

public sealed record ReporteGeneralVentasDto(FiltrosResumenVentas Filtros, DateOnly FechaCorte,
    IReadOnlyList<GrupoReporteGeneral> Grupos, string? ClienteSeleccionado, string Version = "")
{
    public string Ambiente => Filtros.Ambiente == "01" ? "Producción" : "Pruebas";
    public string Alcance => "El período se aplica a la fecha de emisión de las ventas y las notas de crédito.";
    public string AlcanceCobros => "El total a pagar del DTE incluye IVA cuando aplica. A ese importe se le restan los cobros y ajustes registrados.";
    public string AlcanceFiscal => "El IVA estimado descuenta el IVA de las notas de crédito emitidas. La renta retenida en ítems es la retención aplicada al saldo.";
}

public sealed partial class CuentasPorCobrarService
{
    private IQueryable<Documento> DocumentosDelPeriodo(FiltrosReporteGeneral filtros, string usuario)
    {
        if (filtros.Desde == default || filtros.Hasta == default || filtros.Desde > filtros.Hasta)
            throw ErrorReporte("desde", "Indica un rango válido de fechas de emisión.");
        if (filtros.Ambiente is not ("00" or "01"))
            throw ErrorReporte("ambiente", "Selecciona un ambiente válido.");

        filtros.Emisor = NormalizarFiltroReporte(filtros.Emisor);
        filtros.Cliente = NormalizarFiltroReporte(filtros.Cliente);
        filtros.NumeroControl = NormalizarFiltroReporte(filtros.NumeroControl);

        var consulta = _db.DocumentosDeCartera(usuario).AsNoTracking().Where(d => d.Estado == EstadoDocumento.Validado &&
            d.Ambiente == filtros.Ambiente && d.FechaEmision >= filtros.Desde && d.FechaEmision <= filtros.Hasta);
        if (filtros.Emisor is { } emisor)
        {
            var texto = emisor.ToLowerInvariant();
            var identificacion = emisor.Replace("-", "");
            consulta = consulta.Where(d => d.Emisor.Nombre.ToLower().Contains(texto) ||
                (identificacion != "" && d.Emisor.Nit != null && d.Emisor.Nit.Replace("-", "").Contains(identificacion)));
        }
        if (filtros.NumeroControl is { } control)
        {
            var texto = control.ToLowerInvariant();
            consulta = consulta.Where(d => d.NumeroControl != null && d.NumeroControl.ToLower().Contains(texto));
        }
        return consulta;
    }

    public async Task<ReporteGeneralVentasDto> ReporteGeneralAsync(FiltrosResumenVentas filtros, string usuario, CancellationToken ct)
    {
        var consulta = DocumentosDelPeriodo(filtros, usuario).Where(d => d.TipoDte == "01" || d.TipoDte == "03" || d.TipoDte == "05");
        filtros.NitCliente = NormalizarFiltroReporte(filtros.NitCliente);
        if (filtros.ClienteId is <= 0)
            throw ErrorReporte("clienteId", "Selecciona un cliente válido.");
        string? clienteSeleccionado = null;
        if (filtros.ClienteId is { } clienteId)
        {
            var identidades = IdentidadesClientesResumen(usuario, filtros.Ambiente);
            var seleccion = await identidades.Where(c => c.Id == clienteId).FirstOrDefaultAsync(ct);
            clienteSeleccionado = seleccion?.Nombre;
            if (seleccion is null)
                consulta = consulta.Where(d => false);
            else
            {
                var receptores = identidades.Where(c => c.Clave == seleccion.Clave).Select(c => c.Id);
                consulta = consulta.Where(d => receptores.Contains(d.ReceptorId));
            }
        }
        if (filtros.NitCliente is { } nitCliente)
        {
            var nit = nitCliente.Replace("-", "").Replace(" ", "");
            if (nit.Length == 0 || nit.Any(c => !char.IsAsciiDigit(c)))
                throw ErrorReporte("nitCliente", "Ingresa el NIT del cliente con números o guiones.");
            consulta = consulta.Where(d =>
                (d.Receptor.Nit != null && d.Receptor.Nit.Replace("-", "").Replace(" ", "").Contains(nit)) ||
                (d.Receptor.TipoDocumento == "36" && d.Receptor.NumDocumento != null &&
                    d.Receptor.NumDocumento.Replace("-", "").Replace(" ", "").Contains(nit)));
        }
        if (filtros.Cliente is { } cliente)
        {
            var texto = cliente.ToLowerInvariant();
            var identificacion = cliente.Replace("-", "");
            consulta = consulta.Where(d => d.Receptor.Nombre.ToLower().Contains(texto) ||
                (identificacion != "" && d.Receptor.Nit != null && d.Receptor.Nit.Replace("-", "").Contains(identificacion)) ||
                (identificacion != "" && d.Receptor.NumDocumento != null && d.Receptor.NumDocumento.Replace("-", "").Contains(identificacion)));
        }
        var documentos = await consulta.OrderBy(d => d.Id).Select(d => new
        {
            d.EmisorId, Emisor = d.Emisor.Nombre, Nit = d.Emisor.Nit,
            Moneda = d.TipoMoneda ?? "USD",
            Cliente = d.Receptor.Nombre, NitCliente = d.Receptor.Nit, DocumentoCliente = d.Receptor.NumDocumento,
            d.Receptor.TipoDocumento, d.TipoDte, d.SubTotal, d.TotalNoSuj, d.TotalExenta, d.TotalGravada,
            d.SubTotalVentas, d.TotalDescu, d.TotalIva, d.ReteRenta, d.TotalPagar,
            IvaTributo = d.Tributos.Where(t => t.Codigo == "20").Sum(t => (decimal?)t.Valor),
            TieneIvaTributo = d.Tributos.Any(t => t.Codigo == "20"),
            IvaItems = d.TipoDte == "01" && d.Items.Any(i => i.VentaGravada > 0) &&
                !d.Items.Any(i => i.VentaGravada > 0 && (i.IvaItem == null || i.IvaItem <= 0 || i.IvaItem >= i.VentaGravada))
                ? d.Items.Sum(i => i.IvaItem) : null,
            Cobros = _db.CobrosDocumentos.Where(c => c.DocumentoId == d.Id && c.AnuladoEn == null).Sum(c => c.Importe),
            Retenciones = _db.RetencionesDocumentos.Where(r => r.DocumentoId == d.Id && r.Vigente)
                .SelectMany(r => r.Items).Sum(i => i.Importe),
            NotasAplicadas = _db.AplicacionesNotasCredito.Where(n => n.DocumentoId == d.Id && n.RetiradaEn == null).Sum(n => n.Importe),
            Ajustes = _db.Set<AjusteRetorno>().Where(a => a.DocumentoId == d.Id && a.Estado == "aplicado").Sum(a => a.Importe),
        }).ToListAsync(ct);

        var grupos = documentos.GroupBy(d => (d.EmisorId, d.Emisor, d.Nit, d.Moneda)).Select(grupo =>
        {
            var montos = grupo.Select(d =>
            {
                var iva = d.TipoDte == "01" ? d.TotalIva ?? d.IvaItems : d.TieneIvaTributo ? d.IvaTributo : d.TotalIva;
                if (iva is null && d.TotalGravada == 0m) iva = 0m;
                var subtotalAntesDescuento = d.SubTotalVentas ??
                    (d.TotalNoSuj + d.TotalExenta + d.TotalGravada);
                var subtotal = d.SubTotal ?? (subtotalAntesDescuento - d.TotalDescu);
                var baseSinIva = d.TipoDte == "01" ? subtotal - iva : subtotal;
                return (Dte: d, Iva: iva, Base: baseSinIva);
            }).ToList();
            var ventas = montos.Where(m => m.Dte.TipoDte != "05").Select(m => (m.Dte, m.Iva, m.Base,
                Saldo: ReglasFinancieras.Saldo(m.Dte.TotalPagar, m.Dte.Cobros, m.Dte.Retenciones, m.Dte.NotasAplicadas, m.Dte.Ajustes))).ToList();
            var notas = montos.Where(m => m.Dte.TipoDte == "05").ToList();

            var clientes = montos.Where(m => !string.IsNullOrWhiteSpace(m.Dte.Cliente))
                .GroupBy(m => ClaveCliente(m.Dte.NitCliente, m.Dte.TipoDocumento, m.Dte.DocumentoCliente, m.Dte.Cliente))
                .Where(g => g.Any(m => m.Dte.TipoDte != "05") && g.All(m => m.Base.HasValue))
                .Select(g => new ClienteReporteGeneral(g.Last(m => m.Dte.TipoDte != "05").Dte.Cliente,
                    g.Count(m => m.Dte.TipoDte != "05"), g.Sum(m => m.Dte.TipoDte == "05" ? -m.Base!.Value : m.Base!.Value)))
                .Where(c => c.ComprasNetas > 0m)
                .OrderByDescending(c => c.ComprasNetas).ThenBy(c => c.Nombre, StringComparer.Ordinal).Take(5).ToList();
            return new GrupoReporteGeneral(grupo.Key.EmisorId, grupo.Key.Emisor, grupo.Key.Nit, grupo.Key.Moneda,
                ventas.Count, notas.Count, SumaCompleta(ventas.Select(v => v.Base)), SumaCompleta(notas.Select(n => n.Base)),
                SumaCompleta(ventas.Select(v => v.Iva)), SumaCompleta(notas.Select(n => n.Iva)),
                montos.Sum(m => (m.Dte.ReteRenta ?? 0m) * (m.Dte.TipoDte == "05" ? -1 : 1)),
                ventas.Sum(v => v.Dte.Retenciones),
                ventas.Sum(v => v.Dte.TotalPagar),
                ventas.Sum(v => v.Dte.Cobros),
                ventas.Sum(v => v.Dte.NotasAplicadas),
                ventas.Sum(v => v.Saldo),
                DesglosarSaldo(ventas.Select(v => (v.Dte.TotalPagar, v.Saldo, v.Base, v.Iva))),
                clientes, montos.Count(m => m.Base is null), montos.Count(m => m.Iva is null), ventas.Sum(v => v.Dte.Ajustes));
        }).OrderBy(g => g.Emisor, StringComparer.Ordinal).ThenBy(g => g.EmisorId).ThenBy(g => g.Moneda, StringComparer.Ordinal).ToArray();

        var fechaCorte = DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, ZonaNegocio));
        var reporte = new ReporteGeneralVentasDto(filtros, fechaCorte, grupos, clienteSeleccionado);
        return reporte with { Version = Convert.ToHexString(SHA256.HashData(JsonSerializer.SerializeToUtf8Bytes(reporte, Json))) };
    }

    private static DesgloseSaldoReporte DesglosarSaldo(
        IEnumerable<(decimal Total, decimal Saldo, decimal? Base, decimal? Iva)> ventas)
    {
        decimal basePendiente = 0m, ivaPendiente = 0m, otros = 0m, sinDesglose = 0m;
        var tieneDetalle = false;
        var prorrateado = false;
        foreach (var (total, saldo, baseSinIva, iva) in ventas)
        {
            if (saldo == 0m) continue;
            if (saldo < 0m || total < saldo || baseSinIva is not >= 0m || iva is not >= 0m)
            {
                sinDesglose += saldo;
                continue;
            }

            // Se redondean los subtotales acumulados para cuadrar incluso cuando queda solo un centavo.
            var proporcion = saldo / total;
            var ivaPorDte = decimal.Round(iva.Value * proporcion, 2, MidpointRounding.AwayFromZero);
            var baseEIvaPorDte = decimal.Round((baseSinIva.Value + iva.Value) * proporcion, 2, MidpointRounding.AwayFromZero);
            basePendiente += baseEIvaPorDte - ivaPorDte;
            ivaPendiente += ivaPorDte;
            otros += saldo - baseEIvaPorDte;
            tieneDetalle = true;
            prorrateado |= saldo != total;
        }
        if (!tieneDetalle && sinDesglose != 0m) return new(null, null, 0m, sinDesglose, false);
        return new(basePendiente, ivaPendiente, otros, sinDesglose, prorrateado);
    }

    private static decimal? SumaCompleta(IEnumerable<decimal?> valores)
    {
        decimal total = 0m;
        foreach (var valor in valores)
        {
            if (valor is not { } importe) return null;
            total += importe;
        }
        return total;
    }

    private static string ClaveCliente(string? nit, string? tipo, string? documento, string nombre)
    {
        if (!string.IsNullOrWhiteSpace(nit)) return "36:" + nit.Replace("-", "").Trim();
        if (!string.IsNullOrWhiteSpace(documento)) return tipo + ":" + documento.Replace("-", "").Trim();
        return "nombre:" + nombre.Trim().ToUpperInvariant();
    }

    private static string? NormalizarFiltroReporte(string? valor)
    {
        var texto = valor?.Trim();
        if (texto?.Length > 150) throw ErrorReporte("filtros", "Los filtros de búsqueda admiten hasta 150 caracteres.");
        return string.IsNullOrEmpty(texto) ? null : texto;
    }

    private static ValidationException ErrorReporte(string campo, string mensaje)
        => new([new ValidationFailure(campo, mensaje)]);
}
