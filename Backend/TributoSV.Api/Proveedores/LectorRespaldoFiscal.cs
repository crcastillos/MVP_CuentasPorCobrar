using System.Text.Json;
using FluentValidation;
using FluentValidation.Results;
using Json.Schema;

namespace TributoSV.Api.Proveedores;

internal sealed record RespaldoFiscalLeido(string Tipo, int Version, string Ambiente, Guid CodigoGeneracion,
    string? NumeroControl, DateOnly Fecha, JsonElement Documento);

/// <summary>Valida la estructura oficial antes de revisar la evidencia y las relaciones comerciales.</summary>
internal static class LectorRespaldoFiscal
{
    private static readonly Lazy<JsonSchema> Nota = new(() => Cargar("fe-nc-v4.json"));
    private static readonly Lazy<JsonSchema> Retorno = new(() => Cargar("fe-eret-v1.json"));
    private static readonly Lazy<JsonSchema> Invalidacion = new(() => Cargar("invalidacion-schema-v3.json"));

    public static RespaldoFiscalLeido Leer(string contenido)
    {
        if (string.IsNullOrWhiteSpace(contenido) || contenido.Length > 6 * 1024 * 1024)
            throw Error("El respaldo debe contener un JSON de hasta 6 MB.");
        try
        {
            using var documento = JsonDocument.Parse(contenido);
            var raiz = documento.RootElement;
            if (raiz.ValueKind != JsonValueKind.Object) throw Error("El respaldo debe ser un objeto JSON.");
            ValidarClaves(raiz);
            if (!raiz.TryGetProperty("identificacion", out var id) || id.ValueKind != JsonValueKind.Object ||
                !id.TryGetProperty("version", out var versionJson) || !versionJson.TryGetInt32(out var version))
                throw Error("Falta la identificación o versión del respaldo.");
            var tipoDte = Texto(id, "tipoDte");
            var tipoEvento = Texto(id, "tipoEvento");
            var (tipo, esquema) = (tipoDte, tipoEvento, version) switch
            {
                ("05", null, 4) => ("nota_credito", Nota.Value),
                (null, "18", 1) => ("retorno", Retorno.Value),
                (null, null, 3) when raiz.TryGetProperty("motivo", out _) => ("invalidacion", Invalidacion.Value),
                _ => throw Error("El respaldo debe ser nota de crédito v4, retorno v1 o invalidación v3."),
            };
            if (!esquema.Evaluate(raiz, new EvaluationOptions { RequireFormatValidation = true }).IsValid)
                throw Error("El respaldo no cumple el esquema oficial de su tipo y versión.");
            var codigo = Guid.Parse(Texto(id, "codigoGeneracion")!);
            var fecha = DateOnly.ParseExact(Texto(id, "fecEmi")!, "yyyy-MM-dd",
                System.Globalization.CultureInfo.InvariantCulture);
            return new(tipo, version, Texto(id, "ambiente")!, codigo, Texto(id, "numeroControl"), fecha, raiz.Clone());
        }
        catch (Exception ex) when (ex is JsonException or FormatException or InvalidOperationException)
        {
            throw Error("El respaldo no contiene un JSON válido con identificadores y fecha compatibles.");
        }
    }

    private static JsonSchema Cargar(string nombre)
    {
        using var stream = typeof(LectorRespaldoFiscal).Assembly.GetManifestResourceStream(
            $"TributoSV.Api.Proveedores.Esquemas.{nombre}")
            ?? throw new InvalidOperationException("Falta un esquema oficial de respaldo fiscal.");
        using var documento = JsonDocument.Parse(stream);
        return JsonSchema.Build(documento.RootElement.Clone());
    }

    private static void ValidarClaves(JsonElement elemento)
    {
        if (elemento.ValueKind == JsonValueKind.Object)
        {
            var nombres = new HashSet<string>(StringComparer.Ordinal);
            foreach (var propiedad in elemento.EnumerateObject())
            {
                if (!nombres.Add(propiedad.Name)) throw Error("El respaldo contiene claves repetidas.");
                ValidarClaves(propiedad.Value);
            }
        }
        else if (elemento.ValueKind == JsonValueKind.Array)
            foreach (var item in elemento.EnumerateArray()) ValidarClaves(item);
    }

    private static string? Texto(JsonElement elemento, string nombre) =>
        elemento.TryGetProperty(nombre, out var valor) && valor.ValueKind == JsonValueKind.String ? valor.GetString() : null;

    private static ValidationException Error(string mensaje) => new([new ValidationFailure("contenidoJson", mensaje)]);
}
