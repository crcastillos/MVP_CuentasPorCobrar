using System.Security.Cryptography;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using TributoSV.Domain.Entities;
using TributoSV.Domain.Enums;

namespace TributoSV.Application.Documents;

public sealed record ImportesLibroVentas(decimal? Exentas, decimal? Gravadas, decimal? DebitoFiscal,
    decimal? ExentasTerceros, decimal? GravadasTerceros, decimal? DebitoTerceros, decimal? IvaRetenido, decimal? Total);
public sealed record FilaLibroVentas(int Numero, DateOnly FechaEmision, string? Correlativo, string? NumeroControl,
    string? Cliente, string? NrcCliente, ImportesLibroVentas Importes);
public sealed record ResumenLibroVentas(decimal? Contribuyentes, decimal? Consumidores, decimal? TotalMes);
public sealed record LibroVentasDto(string Contribuyente, string? Nrc, int Mes, int Anio, string Ambiente,
    IReadOnlyList<FilaLibroVentas> Filas, ImportesLibroVentas Totales, ResumenLibroVentas Resumen, IReadOnlyList<string> Avisos,
    string Version = "");

public sealed partial class CuentasPorCobrarService
{
    public async Task<LibroVentasDto> LibroVentasAsync(int mes, int anio, string ambiente, string usuario, CancellationToken ct)
    {
        if (mes is < 1 or > 12 || anio is < 1 or > 9999)
            throw ErrorReporte("periodo", "Selecciona un mes y año válidos.");

        var empresa = await _db.Empresas.AsNoTracking().SingleAsync(e => e.Id == _db.EmpresaCarteraId, ct);
        var desde = new DateOnly(anio, mes, 1);
        var filtros = new FiltrosReporteGeneral { Desde = desde, Hasta = new DateOnly(anio, mes, DateTime.DaysInMonth(anio, mes)), Ambiente = ambiente };
        var documentos = await DocumentosDelPeriodo(filtros, usuario)
            .Where(d => d.TipoDte == "01" || d.TipoDte == "03" || d.TipoDte == "05")
            .Include(d => d.Emisor).Include(d => d.Receptor).Include(d => d.Relacionados)
            .OrderBy(d => d.FechaEmision).ThenBy(d => d.NumeroControl).ThenBy(d => d.Id)
            .Select(d => new
            {
                Documento = d,
                Debito = d.Tributos.Any(t => t.Codigo == "20")
                    ? d.Tributos.Where(t => t.Codigo == "20").Sum(t => (decimal?)t.Valor) : null,
                IvaItems = d.TipoDte == "01" && d.TotalIva == null && d.TotalGravada > 0m &&
                    d.Items.Sum(i => i.VentaGravada) == d.TotalGravada &&
                    !d.Items.Any(i => i.VentaGravada < 0m || (i.VentaGravada == 0m && (i.IvaItem ?? 0m) != 0m) ||
                        (i.VentaGravada > 0m && (i.IvaItem == null || i.IvaItem <= 0m || i.IvaItem >= i.VentaGravada)))
                    ? d.Items.Where(i => i.VentaGravada > 0m).Sum(i => i.IvaItem) : null,
            }).ToListAsync(ct);

        var notas = documentos.Select(x => x.Documento).Where(d => d.TipoDte == "05").ToArray();
        var referencias = notas.Select(ReferenciaCcf)
            .OfType<DocumentoRelacionado>().Select(r => r.NumeroDocumento.ToUpperInvariant()).Distinct().ToArray();
        var originales = referencias.Length == 0 ? [] : await _db.DocumentosDeCartera(usuario).AsNoTracking()
            .Where(d => d.TipoDte == "03" && d.Estado == EstadoDocumento.Validado && d.Ambiente == ambiente &&
                d.CodigoGeneracion != null && referencias.Contains(d.CodigoGeneracion.ToUpper()))
            .Include(d => d.Emisor).Include(d => d.Receptor).ToListAsync(ct);
        var porCodigo = originales.Where(d => d.CodigoGeneracion is not null).ToLookup(d => d.CodigoGeneracion ?? string.Empty, StringComparer.OrdinalIgnoreCase);
        var idsNotas = notas.Select(d => d.Id).ToArray();
        var items = await _db.DocumentoItems.AsNoTracking().Where(i => idsNotas.Contains(i.DocumentoId))
            .Select(i => new { i.DocumentoId, i.NumeroDocumento }).ToListAsync(ct);
        var referenciasItems = items.ToLookup(i => i.DocumentoId, i => i.NumeroDocumento);

        var avisos = new List<string>();
        if (string.IsNullOrWhiteSpace(empresa.NrcNormalizado))
            avisos.Add("El perfil fiscal de la empresa no tiene NRC registrado.");
        var identidadDisponible = empresa.NitNormalizado is not null ||
            empresa.TipoPersona == Empresa.Natural && empresa.DuiNormalizado is not null;
        if (!identidadDisponible)
            avisos.Add("El perfil fiscal no permite cotejar al emisor. La consulta muestra los DTE asignados a la empresa.");

        var registros = new List<(FilaLibroVentas Fila, bool? Terceros)>();
        var consumidores = new List<decimal?>();
        var notasOmitidas = 0;
        var emisoresOmitidos = 0;
        var monedasOmitidas = 0;
        foreach (var registro in documentos)
        {
            var d = registro.Documento;
            if (identidadDisponible && !MismaIdentidad(d.Emisor.Nit, empresa.NitNormalizado) &&
                !(empresa.TipoPersona == Empresa.Natural && MismaIdentidad(d.Emisor.Nit, empresa.DuiNormalizado)))
            {
                emisoresOmitidos++;
                if (d.TipoDte == "01" && string.IsNullOrWhiteSpace(d.Emisor.Nit) &&
                    (string.IsNullOrWhiteSpace(d.TipoMoneda) || string.Equals(d.TipoMoneda, "USD", StringComparison.OrdinalIgnoreCase)))
                    consumidores.Add(null);
                continue;
            }
            if (!string.Equals(d.TipoMoneda, "USD", StringComparison.OrdinalIgnoreCase))
            {
                monedasOmitidas++;
                if (d.TipoDte == "01" && string.IsNullOrWhiteSpace(d.TipoMoneda))
                    consumidores.Add(null);
                continue;
            }
            var nota = d.TipoDte == "05";
            if (nota && !NotaDelLibro(d, porCodigo, referenciasItems[d.Id]))
            {
                notasOmitidas++;
                continue;
            }

            if (d.JsonOriginal is null)
            {
                avisos.Add($"Documento {d.Id} excluido por falta de contenido fiscal verificable.");
                if (d.TipoDte == "01") consumidores.Add(null);
                continue;
            }
            using var original = JsonDocument.Parse(d.JsonOriginal);
            var raiz = original.RootElement;
            var terceros = raiz.ValueKind == JsonValueKind.Object && raiz.TryGetProperty("ventaTercero", out var vt) ? vt.ValueKind switch
            {
                JsonValueKind.Null => false,
                JsonValueKind.Object => true,
                _ => (bool?)null,
            } : null;
            var exentas = BaseConDescuento(d.TotalExenta, d.DescuExenta, d.TotalDescu);
            var gravadas = BaseConDescuento(d.TotalGravada, d.DescuGravada, d.TotalDescu);
            if (d.TipoDte == "01")
            {
                var iva = d.TotalIva ?? (d.TotalGravada == 0m ? 0m : gravadas == d.TotalGravada ? registro.IvaItems : null);
                consumidores.Add(terceros == false && gravadas - iva is >= 0m ? gravadas - iva : null);
                continue;
            }

            var debito = registro.Debito ?? d.TotalIva ?? (d.TotalGravada == 0m ? 0m : (decimal?)null);
            var retencion = d.IvaRete ?? d.IvaRete1;
            var total = raiz.ValueKind == JsonValueKind.Object && raiz.TryGetProperty("resumen", out var resumen) && resumen.ValueKind == JsonValueKind.Object
                ? ReglasFinancieras.DecimalDe(resumen, "montoTotalOperacion") : null;
            decimal? Signo(decimal? valor) => nota && valor.HasValue ? -Math.Abs(valor.Value) : valor;
            var montos = new ImportesLibroVentas(
                terceros == false ? Signo(exentas) : null, terceros == false ? Signo(gravadas) : null,
                terceros == false ? Signo(debito) : null, null, null, null, Signo(retencion), Signo(total));
            var receptor = raiz.ValueKind == JsonValueKind.Object && raiz.TryGetProperty("receptor", out var parte)
                ? parte : default;
            registros.Add((new(registros.Count + 1, d.FechaEmision, d.CodigoGeneracion, d.NumeroControl,
                DatoReceptorLibro(receptor, "nombre"), DatoReceptorLibro(receptor, "nrc"), montos), terceros));
        }

        var montosPropios = registros.Where(r => r.Terceros == false).Select(r => r.Fila.Importes).ToArray();
        var montosTodos = registros.Select(r => r.Fila.Importes).ToArray();
        var repartoPendiente = registros.Any(r => r.Terceros != false);
        decimal? TotalPropio(Func<ImportesLibroVentas, decimal?> obtener) => repartoPendiente ? null : SumaCompleta(montosPropios.Select(obtener));
        var totales = new ImportesLibroVentas(TotalPropio(m => m.Exentas), TotalPropio(m => m.Gravadas),
            TotalPropio(m => m.DebitoFiscal), null, null, null, SumaCompleta(montosTodos.Select(m => m.IvaRetenido)),
            SumaCompleta(montosTodos.Select(m => m.Total)));
        if (repartoPendiente)
            avisos.Add("Hay DTE con venta por cuenta de terceros o sin un indicador verificable. El JSON no acredita un reparto entre columnas propias y de terceros.");
        if (montosPropios.Any(m => m.Exentas is null || m.Gravadas is null || m.DebitoFiscal is null) ||
            montosTodos.Any(m => m.Total is null || m.IvaRetenido is null))
            avisos.Add("Hay importes ausentes o sin desglose verificable. Los campos y acumulados afectados quedan en blanco.");
        if (notasOmitidas > 0) avisos.Add($"Notas de crédito fuera del cálculo por falta de un vínculo verificable con un CCF: {notasOmitidas}.");
        if (emisoresOmitidos > 0) avisos.Add($"Documentos excluidos por emisor distinto o sin identificación cotejable: {emisoresOmitidos}.");
        if (monedasOmitidas > 0) avisos.Add($"Documentos excluidos por moneda distinta de USD o desconocida: {monedasOmitidas}.");

        var contrib = totales.Gravadas;
        var consumidor = SumaCompleta(consumidores);
        var libro = new LibroVentasDto(empresa.RazonSocial, empresa.NrcNormalizado, mes, anio, ambiente, registros.Select(r => r.Fila).ToList(),
            totales, new(contrib, consumidor, contrib + consumidor), avisos);
        return libro with { Version = Convert.ToHexString(SHA256.HashData(JsonSerializer.SerializeToUtf8Bytes(libro, Json))) };
    }

    private static decimal? BaseConDescuento(decimal? baseDte, decimal? descuento, decimal? descuentoTotal)
    {
        if (baseDte is not { } importe) return null;
        var deduccion = descuento ?? (descuentoTotal == 0m || importe == 0m ? 0m : (decimal?)null);
        if (deduccion is null || Math.Abs(deduccion.Value) > Math.Abs(importe)) return null;
        return importe < 0m ? importe + Math.Abs(deduccion.Value) : importe - Math.Abs(deduccion.Value);
    }

    private static string? DatoReceptorLibro(JsonElement receptor, string clave) =>
        receptor.ValueKind == JsonValueKind.Object && receptor.TryGetProperty(clave, out var dato) &&
        dato.ValueKind == JsonValueKind.String ? dato.GetString() : null;

    private static DocumentoRelacionado? ReferenciaCcf(Documento d) =>
        d.Relacionados.Count == 1 && d.Relacionados[0] is { TipoDocumento: "03", TipoGeneracion: 2, FechaEmision: not null } r &&
        Guid.TryParseExact(r.NumeroDocumento, "D", out _) ? r : null;

    private static bool NotaDelLibro(Documento nota, ILookup<string, Documento> originales, IEnumerable<string?> referenciasItems)
    {
        if (ReferenciaCcf(nota) is not { } referencia) return false;
        if (!referenciasItems.Any() || referenciasItems.Any(r => !string.Equals(r, referencia.NumeroDocumento, StringComparison.OrdinalIgnoreCase)))
            return false;
        var ccf = originales[referencia.NumeroDocumento].Take(2).ToArray();
        return ccf.Length == 1 && ccf[0].FechaEmision == referencia.FechaEmision && ccf[0].FechaEmision <= nota.FechaEmision &&
            string.Equals(nota.TipoMoneda, ccf[0].TipoMoneda, StringComparison.OrdinalIgnoreCase) &&
            MismaIdentidad(nota.Emisor.Nit, ccf[0].Emisor.Nit) && MismoReceptor(nota.Receptor, ccf[0].Receptor);
    }
}
