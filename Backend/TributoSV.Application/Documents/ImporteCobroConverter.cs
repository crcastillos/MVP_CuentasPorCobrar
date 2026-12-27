using System.Globalization;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace TributoSV.Application.Documents;

public sealed class ImporteCobroConverter : JsonConverter<decimal>
{
    public override decimal Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options)
    {
        using var valor = JsonDocument.ParseValue(ref reader);
        var literal = valor.RootElement.ValueKind switch
        {
            JsonValueKind.Number => valor.RootElement.GetRawText(),
            JsonValueKind.String => valor.RootElement.GetString(),
            _ => null,
        };
        if (literal is null || !DteValidation.TotalPagarExacto(literal) ||
            !decimal.TryParse(literal, NumberStyles.Float, CultureInfo.InvariantCulture, out var importe))
            throw new JsonException("El importe debe ser exacto, no negativo y tener hasta dos decimales.");
        return importe;
    }

    public override void Write(Utf8JsonWriter writer, decimal value, JsonSerializerOptions options)
        => writer.WriteNumberValue(value);
}
