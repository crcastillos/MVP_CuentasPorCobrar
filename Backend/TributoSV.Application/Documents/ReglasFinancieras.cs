using System.Globalization;
using System.Text.Json;
using System.Text.RegularExpressions;
using FluentValidation;
using TributoSV.Domain.Entities;
using TributoSV.Domain.Enums;

namespace TributoSV.Application.Documents;

public static partial class ReglasFinancieras
{
    public const decimal Tasa = 0.10m;

    public static decimal Saldo(decimal total, decimal cobros, decimal retencion, decimal notas, decimal ajustes = 0m)
        => total - cobros - retencion - notas - ajustes;

    public static string EstadoSaldo(decimal saldo, decimal cobros)
        => saldo == 0m ? "LIQUIDADO" : cobros > 0m ? "PARCIAL" : "PENDIENTE";

    public static bool EstaVencido(decimal saldo, CondicionPago? condicion, DateOnly? vencimiento, DateOnly corte)
        => saldo > 0m && condicion == CondicionPago.Credito && vencimiento < corte;

    public static decimal CalcularRetencion(decimal baseSinIva)
        => decimal.Round(baseSinIva * Tasa, 2, MidpointRounding.AwayFromZero);

    public static decimal? BaseRetencion(string tipoDte, JsonElement item)
    {
        var gravada = DecimalDe(item, "ventaGravada");
        if (gravada is null or <= 0 || gravada >= 100_000_000_000m || decimal.Round(gravada.Value, 8) != gravada)
            return null;
        if (tipoDte == "03") return gravada;

        var iva = DecimalDe(item, "ivaItem");
        return tipoDte == "01" && iva is > 0 && iva < gravada && decimal.Round(iva.Value, 8) == iva
            ? gravada - iva : null;
    }

    public static decimal? DecimalDe(JsonElement obj, string campo)
        => obj.ValueKind == JsonValueKind.Object && obj.TryGetProperty(campo, out var value)
            && value.ValueKind == JsonValueKind.Number && value.TryGetDecimal(out var number) ? number : null;

    public static RetencionItemDto Linea(string tipo, DocumentoItem item, JsonElement origen)
    {
        var baseSinIva = BaseRetencion(tipo, origen);
        var gravada = DecimalDe(origen, "ventaGravada") ?? item.VentaGravada;
        var motivo = baseSinIva.HasValue ? null : tipo == "01" && gravada > 0
            ? "El DTE no permite verificar el IVA de este ítem."
            : "El ítem no tiene una venta gravada válida.";
        return new(item.Id, item.NumItem ?? item.Orden, item.Descripcion, item.Cantidad, gravada,
            baseSinIva, Tasa, baseSinIva is { } b ? CalcularRetencion(b) : null, motivo);
    }

    public static DateTimeOffset FechaEfectiva(string? fecha, string? zona)
    {
        if (fecha is null || !FechaConDesfase().IsMatch(fecha)
            || !DateTimeOffset.TryParse(fecha, CultureInfo.InvariantCulture, DateTimeStyles.None, out var instante)
            || string.IsNullOrWhiteSpace(zona) || zona.Length > 100)
            throw new ValidationException("Indica una fecha, hora y zona horaria válidas.");
        if ((zona != "UTC" && !TimeZoneInfo.TryConvertIanaIdToWindowsId(zona, out _))
            || !TimeZoneInfo.TryFindSystemTimeZoneById(zona, out var tz)
            || tz.GetUtcOffset(instante) != instante.Offset)
            throw new ValidationException("El desfase no corresponde a esa hora en la zona indicada.");
        return instante;
    }

    [GeneratedRegex(@"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,7})?)?(?:Z|[+-]\d{2}:\d{2})$")]
    private static partial Regex FechaConDesfase();
}
