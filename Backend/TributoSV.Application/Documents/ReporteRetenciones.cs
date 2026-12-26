using System.Security.Cryptography;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;

namespace TributoSV.Application.Documents;

public sealed record RetencionReporteDto(long DocumentoId, string NumeroControl, string TipoDte, DateOnly FechaEmision,
    string CodigoGeneracion, string? SelloRecibido, string Cliente, string? Nit, string? Nrc, string Moneda, decimal Retencion);

public sealed record TotalRetencionReporteDto(string Moneda, decimal TotalRetenido);

public sealed record ReporteRetencionesDto(FiltrosReporteGeneral Filtros, DateOnly FechaCorte,
    IReadOnlyList<RetencionReporteDto> Documentos, IReadOnlyList<TotalRetencionReporteDto> Totales, string Version = "")
{
    public string Ambiente => Filtros.Ambiente == "01" ? "Producción" : "Pruebas";
    public string Alcance => "El período corresponde a la fecha de emisión del DTE. El reporte suma la retención registrada por ítems vigente al corte.";
}

public sealed partial class CuentasPorCobrarService
{
    public async Task<ReporteRetencionesDto> ReporteRetencionesAsync(FiltrosReporteGeneral filtros, string usuario, CancellationToken ct)
    {
        var consulta = DocumentosDelPeriodo(filtros, usuario)
            .Where(d => (d.TipoDte == "01" || d.TipoDte == "03") && d.JsonOriginal != null)
            .Select(d => new
            {
                d.Id, d.NumeroControl, d.TipoDte, d.FechaEmision, d.CodigoGeneracion, d.SelloRecibido,
                Moneda = d.TipoMoneda ?? "USD", d.JsonOriginal,
                Cliente = d.Receptor.Nombre,
                Retencion = _db.RetencionesDocumentos.Where(r => r.DocumentoId == d.Id && r.Vigente)
                    .SelectMany(r => r.Items).Sum(i => i.Importe),
            })
            .Where(d => d.Retencion > 0m)
            .OrderBy(d => d.Moneda).ThenBy(d => d.FechaEmision).ThenBy(d => d.Id);

        var documentos = new List<RetencionReporteDto>();
        var filtroIdentificacion = filtros.Cliente?.Replace("-", "");
        await foreach (var d in consulta.AsAsyncEnumerable().WithCancellation(ct))
        {
            // El registro y NIT deben corresponder al receptor tal como figura en cada DTE.
            using var original = JsonDocument.Parse(d.JsonOriginal!);
            var raiz = original.RootElement;
            var receptor = raiz.TryGetProperty("receptor", out var valor) ? valor : default;
            var identificacion = raiz.TryGetProperty("identificacion", out var identificacionDte) ? identificacionDte : default;
            var codigoGeneracion = TextoReceptor(identificacion, "codigoGeneracion") ?? d.CodigoGeneracion;
            var selloRecibido = d.SelloRecibido ?? TextoReceptor(raiz, "selloRecibido");
            var cliente = TextoReceptor(receptor, "nombre") ?? d.Cliente;
            var documentoCliente = TextoReceptor(receptor, "numDocumento");
            var nit = TextoReceptor(receptor, "nit");
            if (nit is null && TextoReceptor(receptor, "tipoDocumento") == "36")
                nit = documentoCliente;
            var nrc = TextoReceptor(receptor, "nrc");
            if (filtros.Cliente is { } nombre && !cliente.Contains(nombre, StringComparison.OrdinalIgnoreCase)
                && !CoincideDocumento(filtroIdentificacion, nit) && !CoincideDocumento(filtroIdentificacion, nrc)
                && !CoincideDocumento(filtroIdentificacion, documentoCliente))
                continue;
            documentos.Add(new(d.Id, d.NumeroControl!, d.TipoDte, d.FechaEmision,
                codigoGeneracion!, selloRecibido, cliente, nit, nrc, d.Moneda, d.Retencion));
        }

        var totales = documentos.GroupBy(d => d.Moneda).Select(g => new TotalRetencionReporteDto(
            g.Key, g.Sum(d => d.Retencion))).ToList();
        if (totales.Count == 0) totales.Add(new("USD", 0m));
        var fechaCorte = DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, ZonaNegocio));
        var reporte = new ReporteRetencionesDto(filtros, fechaCorte, documentos, totales);
        return reporte with { Version = Convert.ToHexString(SHA256.HashData(JsonSerializer.SerializeToUtf8Bytes(reporte, Json))) };
    }

    private static string? TextoReceptor(JsonElement receptor, string nombre)
        => receptor.ValueKind == JsonValueKind.Object && receptor.TryGetProperty(nombre, out var valor)
            && valor.ValueKind == JsonValueKind.String && valor.GetString()?.Trim() is { Length: > 0 } texto ? texto : null;

    private static bool CoincideDocumento(string? filtro, string? documento)
        => filtro is { Length: > 0 } && documento?.Replace("-", "").Contains(filtro, StringComparison.OrdinalIgnoreCase) == true;
}
