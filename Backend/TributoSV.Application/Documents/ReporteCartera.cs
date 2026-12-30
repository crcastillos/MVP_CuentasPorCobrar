using System.Security.Cryptography;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using TributoSV.Domain.Entities;
using TributoSV.Domain.Enums;

namespace TributoSV.Application.Documents;

public sealed class FiltrosReporteCartera : FiltrosReporteGeneral
{
    public string Estado { get; set; } = "CON_SALDO";
    public bool? ConRetencion { get; set; }
    public bool? ConAbonos { get; set; }
}

public sealed record ImportesCarteraDto(decimal TotalDte, decimal Abonos, decimal RetencionAplicada,
    decimal NotasAplicadas, decimal RetencionDte, decimal AjustesAplicados = 0m)
{
    public decimal Saldo => ReglasFinancieras.Saldo(TotalDte, Abonos, RetencionAplicada, NotasAplicadas, AjustesAplicados);
}

public sealed record DocumentoCarteraDto(long Id, string? NumeroControl, string? CodigoGeneracion, string? SelloRecibido, string Emisor, string Cliente,
    string? IdentificacionCliente, DateOnly FechaEmision, DateOnly? FechaVencimiento, string? CondicionPago,
    string Estado, int DiasVencido, string Moneda, int CantidadAbonos, ImportesCarteraDto Importes)
{
    public bool TieneRetencion => Importes.RetencionAplicada != 0m || Importes.RetencionDte != 0m;
    public string EstadoTexto => Estado switch
    {
        "LIQUIDADO" => "Liquidada",
        "PARCIAL" => "Parcial",
        _ => "Pendiente",
    };
    public string CondicionTexto => CondicionPago switch
    {
        "CREDITO" => "Crédito",
        "CONTADO" => "Contado",
        _ => "Sin asignar",
    };
}

public sealed record TotalCarteraDto(string Moneda, int CantidadDocumentos, decimal SaldoVencido, ImportesCarteraDto Importes);

public sealed record ReporteCarteraDto(FiltrosReporteCartera Filtros, DateOnly FechaCorte,
    IReadOnlyList<DocumentoCarteraDto> Documentos, IReadOnlyList<TotalCarteraDto> Totales, string Version = "")
{
    public string Ambiente => Filtros.Ambiente == "01" ? "Producción" : "Pruebas";
    public string EstadoConsultado => Filtros.Estado switch
    {
        "CON_SALDO" => "Con saldo",
        "PENDIENTE" => "Pendiente",
        "PARCIAL" => "Parcial",
        "VENCIDO" => "Vencida",
        "LIQUIDADO" => "Liquidada",
        _ => "Todos",
    };
    public string Alcance => "El rango filtra por emisión. Saldo = total DTE (con IVA cuando aplica) menos abonos, retenciones, notas de crédito y ajustes de retorno aplicados.";
    public string ResumenFiltros => string.Join(" · ", new[]
    {
        Ambiente, EstadoConsultado,
        Filtros.Cliente is { } cliente ? $"Cliente: {cliente}" : null,
        Filtros.Emisor is { } emisor ? $"Emisor: {emisor}" : null,
        Filtros.NumeroControl is { } control ? $"DTE: {control}" : null,
        Filtros.ConRetencion is { } retencion ? (retencion ? "Con retención" : "Sin retención") : null,
        Filtros.ConAbonos is { } abonos ? (abonos ? "Con abonos" : "Sin abonos") : null,
    }.OfType<string>());
}

public sealed partial class CuentasPorCobrarService
{
    public async Task<ReporteCarteraDto> ReporteCarteraAsync(FiltrosReporteCartera filtros, string usuario, CancellationToken ct)
    {
        if (filtros.Estado is not ("TODOS" or "CON_SALDO" or "PENDIENTE" or "PARCIAL" or "VENCIDO" or "LIQUIDADO"))
            throw ErrorReporte("estado", "Selecciona un estado válido.");

        var corte = DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, ZonaNegocio));
        var consulta = DocumentosDelPeriodo(filtros, usuario).Where(d => (d.TipoDte == "01" || d.TipoDte == "03")
            && !_db.Set<InvalidacionDocumento>().Any(i => i.EmpresaId == d.EmpresaId && i.DocumentoId == d.Id)
            && !_db.Set<CoberturaFiscalDevolucion>().Any(c => c.EmpresaId == d.EmpresaId && c.DocumentoOriginalId == d.Id && c.Activa && c.Respaldo.Tipo == "invalidacion"));
        if (filtros.Cliente is { } cliente)
        {
            var texto = cliente.ToLowerInvariant();
            consulta = consulta.Where(d => d.Receptor.Nombre.ToLower().Contains(texto));
        }

        var filas = await consulta.OrderByDescending(d => d.FechaEmision).ThenByDescending(d => d.Id).Select(d => new
        {
            d.Id, d.NumeroControl, d.CodigoGeneracion, d.SelloRecibido, d.FechaEmision, d.TotalPagar, d.ReteRenta,
            Emisor = d.Emisor.Nombre, Cliente = d.Receptor.Nombre,
            Identificacion = d.Receptor.Nit ?? d.Receptor.NumDocumento, Moneda = d.TipoMoneda ?? "USD",
            Condicion = d.CondicionPago == null ? (CondicionPago?)null : d.CondicionPago.Condicion,
            Vencimiento = d.CondicionPago == null ? null : d.CondicionPago.FechaVencimiento,
            CantidadAbonos = _db.CobrosDocumentos.Count(c => c.DocumentoId == d.Id && c.AnuladoEn == null),
            Abonos = _db.CobrosDocumentos.Where(c => c.DocumentoId == d.Id && c.AnuladoEn == null).Sum(c => c.Importe),
            Retencion = _db.RetencionesDocumentos.Where(r => r.DocumentoId == d.Id && r.Vigente)
                .SelectMany(r => r.Items).Sum(i => i.Importe),
            Notas = _db.AplicacionesNotasCredito.Where(n => n.DocumentoId == d.Id && n.RetiradaEn == null).Sum(n => n.Importe),
            Ajustes = _db.Set<AjusteRetorno>().Where(a => a.DocumentoId == d.Id && a.Estado == "aplicado").Sum(a => a.Importe),
        }).ToListAsync(ct);

        var documentos = filas.Select(d =>
        {
            var importes = new ImportesCarteraDto(d.TotalPagar, d.Abonos, d.Retencion, d.Notas, d.ReteRenta ?? 0m, d.Ajustes);
            var dias = d.Vencimiento is { } vencimiento &&
                ReglasFinancieras.EstaVencido(importes.Saldo, d.Condicion, vencimiento, corte)
                ? corte.DayNumber - vencimiento.DayNumber : 0;
            return new DocumentoCarteraDto(d.Id, d.NumeroControl, d.CodigoGeneracion, d.SelloRecibido, d.Emisor, d.Cliente, d.Identificacion,
                d.FechaEmision, d.Vencimiento, d.Condicion?.ToCodigo(), ReglasFinancieras.EstadoSaldo(importes.Saldo, d.Abonos),
                dias, d.Moneda, d.CantidadAbonos, importes);
        }).Where(d => CoincideEstado(d, filtros.Estado)
            && (filtros.ConRetencion is null || filtros.ConRetencion == d.TieneRetencion)
            && (filtros.ConAbonos is null || filtros.ConAbonos == (d.CantidadAbonos > 0))).ToArray();

        var totales = documentos.GroupBy(d => d.Moneda).OrderBy(g => g.Key, StringComparer.Ordinal)
            .Select(g => new TotalCarteraDto(g.Key, g.Count(), g.Where(d => d.DiasVencido > 0).Sum(d => d.Importes.Saldo),
                new ImportesCarteraDto(g.Sum(d => d.Importes.TotalDte), g.Sum(d => d.Importes.Abonos),
                    g.Sum(d => d.Importes.RetencionAplicada), g.Sum(d => d.Importes.NotasAplicadas),
                    g.Sum(d => d.Importes.RetencionDte), g.Sum(d => d.Importes.AjustesAplicados)))).ToArray();

        var reporte = new ReporteCarteraDto(filtros, corte, documentos, totales);
        return reporte with { Version = Convert.ToHexString(SHA256.HashData(JsonSerializer.SerializeToUtf8Bytes(reporte, Json))) };
    }

    private static bool CoincideEstado(DocumentoCarteraDto documento, string estado) => estado switch
    {
        "TODOS" => true,
        "CON_SALDO" => documento.Importes.Saldo > 0m,
        "VENCIDO" => documento.DiasVencido > 0,
        "PENDIENTE" or "PARCIAL" => documento.Importes.Saldo > 0m && documento.Estado == estado,
        _ => documento.Estado == estado,
    };
}
