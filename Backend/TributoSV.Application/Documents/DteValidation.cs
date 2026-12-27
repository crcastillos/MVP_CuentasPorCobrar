using System.Globalization;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace TributoSV.Application.Documents;

/// <summary>
/// Validación estructural del DTE (paridad con `src/lib/dteValidation.ts` de la SPA).
/// Devuelve hallazgos por campo; un documento es válido si la lista está vacía.
/// Añade una verificación estricta de formato de fechas (necesaria para persistir DateOnly/TimeOnly).
/// </summary>
public static class DteValidation
{
    public static readonly HashSet<string> PlantillasSoportadas = ["01-2", "03-3", "03-4", "05-4"];

    private static readonly (string Campo, string Etiqueta)[] CamposIdentificacion =
    [
        ("version", "versión del formato"),
        ("ambiente", "ambiente"),
        ("tipoDte", "tipo de DTE"),
        ("numeroControl", "número de control"),
        ("codigoGeneracion", "código de generación"),
        ("fecEmi", "fecha de emisión"),
        ("horEmi", "hora de emisión"),
    ];

    public static List<string> Validar(JsonElement root)
    {
        var hallazgos = new List<string>();

        if (root.ValueKind != JsonValueKind.Object)
        {
            hallazgos.Add("El contenido no es un objeto con la estructura de un DTE.");
            return hallazgos;
        }

        // identificacion
        if (Prop(root, "identificacion") is not { } identificacion)
        {
            hallazgos.Add("Falta el bloque \"identificacion\" del documento.");
        }
        else
        {
            foreach (var (campo, etiqueta) in CamposIdentificacion)
            {
                if (EsVacio(identificacion, campo))
                {
                    hallazgos.Add($"La identificación no contiene {etiqueta} (\"identificacion.{campo}\").");
                }
            }

            if (!EsVacio(identificacion, "fecEmi") &&
                !DateOnly.TryParseExact(Str(identificacion, "fecEmi"), "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out _))
            {
                hallazgos.Add("La fecha de emisión no tiene formato yyyy-MM-dd (\"identificacion.fecEmi\").");
            }
        }

        // emisor
        if (Prop(root, "emisor") is not { } emisor)
        {
            hallazgos.Add("Falta el bloque \"emisor\".");
        }
        else if (string.IsNullOrWhiteSpace(Str(emisor, "nombre")))
        {
            hallazgos.Add("El emisor no contiene el nombre o razón social (\"emisor.nombre\").");
        }

        // receptor
        if (Prop(root, "receptor") is not { } receptor)
        {
            hallazgos.Add("Falta el bloque \"receptor\".");
        }
        else if (string.IsNullOrWhiteSpace(Str(receptor, "nombre")))
        {
            hallazgos.Add("El receptor no contiene el nombre o razón social (\"receptor.nombre\").");
        }

        // cuerpoDocumento
        if (Prop(root, "cuerpoDocumento") is not { } cuerpo || cuerpo.ValueKind != JsonValueKind.Array || cuerpo.GetArrayLength() == 0)
        {
            hallazgos.Add("El documento no contiene ítems en \"cuerpoDocumento\".");
        }
        else
        {
            var index = 1;
            foreach (var item in cuerpo.EnumerateArray())
            {
                if (item.ValueKind != JsonValueKind.Object)
                {
                    hallazgos.Add($"El ítem {index} de \"cuerpoDocumento\" no es un objeto válido.");
                    index++;
                    continue;
                }

                if (string.IsNullOrWhiteSpace(Str(item, "descripcion")))
                    hallazgos.Add($"El ítem {index} no contiene descripción (\"cuerpoDocumento[{index - 1}].descripcion\").");
                if (!EsNumero(item, "cantidad"))
                    hallazgos.Add($"El ítem {index} no contiene una cantidad numérica.");
                if (!EsNumero(item, "precioUni"))
                    hallazgos.Add($"El ítem {index} no contiene un precio unitario numérico.");

                index++;
            }
        }

        // resumen
        if (Prop(root, "resumen") is not { } resumen)
        {
            hallazgos.Add("Falta el bloque \"resumen\" con los totales del documento.");
        }
        else
        {
            if (string.IsNullOrWhiteSpace(Str(resumen, "totalLetras")))
                hallazgos.Add("El resumen no contiene el monto en letras (\"resumen.totalLetras\").");
            if (!EsNumero(resumen, "totalPagar"))
                hallazgos.Add("El resumen no contiene el total a pagar (\"resumen.totalPagar\").");
            else if (!TotalPagarExacto(resumen.GetProperty("totalPagar").GetRawText()))
                hallazgos.Add("El total a pagar debe ser no negativo y conservarse exactamente con hasta dos decimales en numeric(18,2).");
            if (!EsNumero(resumen, "montoTotalOperacion"))
                hallazgos.Add("El resumen no contiene el monto total de la operación (\"resumen.montoTotalOperacion\").");
        }

        return hallazgos.Take(6).ToList();
    }

    public static bool PlantillaSoportada(string tipoDte, int version) =>
        PlantillasSoportadas.Contains($"{tipoDte}-{version}");

    // Inspeccionar el literal evita que decimal o PostgreSQL redondeen antes de validar.
    public static bool TotalPagarExacto(string literal)
    {
        var m = Regex.Match(literal, @"^(?<sign>-?)(?<whole>\d+)(?:\.(?<frac>\d+))?(?:[eE](?<exp>[+-]?\d+))?$");
        if (!m.Success) return false;
        var digits = (m.Groups["whole"].Value + m.Groups["frac"].Value).TrimStart('0');
        if (digits.Length == 0) return true;
        if (m.Groups["sign"].Value == "-") return false;
        if (m.Groups["exp"].Success && !int.TryParse(m.Groups["exp"].Value, out _)) return false;
        var exponent = m.Groups["exp"].Success ? int.Parse(m.Groups["exp"].Value, CultureInfo.InvariantCulture) : 0;
        long scale = (long)m.Groups["frac"].Length - exponent;
        var trailing = digits.Length - digits.TrimEnd('0').Length;
        if (scale > 2 && scale - 2 > trailing) return false;
        return (long)digits.Length - scale <= 16;
    }

    // ---- helpers ----
    private static JsonElement? Prop(JsonElement o, string name) =>
        o.TryGetProperty(name, out var v) && v.ValueKind is not JsonValueKind.Null ? v : null;

    private static string? Str(JsonElement o, string name) =>
        o.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.String ? v.GetString() : null;

    private static bool EsVacio(JsonElement o, string name) =>
        !o.TryGetProperty(name, out var v) ||
        v.ValueKind is JsonValueKind.Null or JsonValueKind.Undefined ||
        (v.ValueKind == JsonValueKind.String && string.IsNullOrWhiteSpace(v.GetString()));

    private static bool EsNumero(JsonElement o, string name) =>
        o.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.Number;
}
