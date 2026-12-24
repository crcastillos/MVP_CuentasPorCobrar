using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using FluentValidation;
using FluentValidation.Results;
using Json.Schema;
using TributoSV.Infrastructure.Proveedores;

namespace TributoSV.Api.Proveedores;

internal sealed record DatosDteCompra(Guid? CodigoGeneracion, string? Ambiente, string NumeroControl,
    DateOnly FechaEmision, string Moneda, decimal Total, string? CondicionDocumentada = null);

internal sealed record ItemDteCompra(int Numero, string Descripcion, decimal Cantidad, string Unidad, decimal Importe);

internal sealed record CompraLeida(string Tipo, int Version, string Huella, DatosDteCompra Datos, string? TipoReceptor, string? NumeroReceptor,
    string? NrcReceptor, string IdentificadorEmisor, string NrcEmisor, AltaProveedorRequest Ficha, ItemDteCompra[] Lineas);

internal static class LectorCompraJson
{
    public const int MaxBytes = 6 * 1024 * 1024;

    private static readonly Lazy<JsonSchema> Factura = new(() => Cargar("fe-f-v2.json"));
    private static readonly Lazy<JsonSchema> CreditoFiscal = new(() => Cargar("fe-ccf-v4.json"));
    private static readonly string[] Claves =
        ["identificacion", "documentoRelacionado", "emisor", "receptor", "otrosDocumentos", "ventaTercero", "cuerpoDocumento", "resumen", "apendice"];

    public static async Task<CompraLeida> LeerAsync(Stream stream, CancellationToken ct)
    {
        try
        {
            using var reader = new StreamReader(stream, new UTF8Encoding(false, true), detectEncodingFromByteOrderMarks: false, leaveOpen: true);
            using var documento = JsonDocument.Parse((await reader.ReadToEndAsync(ct)).TrimStart('\uFEFF'));
            var raiz = documento.RootElement;
            if (raiz.ValueKind != JsonValueKind.Object) throw Error("El JSON debe contener un único DTE.");
            if (!raiz.TryGetProperty("dteJson", out var envuelto)) return Interpretar(raiz);
            ValidarClaves(raiz, descendientes: false);
            if (Claves.Any(c => raiz.TryGetProperty(c, out _))) throw Error("El JSON contiene una envoltura ambigua.");
            if (envuelto.ValueKind != JsonValueKind.String) return Interpretar(envuelto);
            using var interno = JsonDocument.Parse(envuelto.GetString()!);
            return Interpretar(interno.RootElement);
        }
        catch (Exception ex) when (ex is JsonException or DecoderFallbackException)
        {
            throw Error("El archivo no contiene JSON UTF-8 válido.");
        }
        catch (BadHttpRequestException ex) when (ex.StatusCode == StatusCodes.Status413PayloadTooLarge)
        {
            throw Error("El archivo supera el tamaño máximo admitido de 6 MB.");
        }
    }

    private static CompraLeida Interpretar(JsonElement raiz)
    {
        if (raiz.ValueKind != JsonValueKind.Object)
            throw Error("El JSON debe contener un único DTE.");
        ValidarClaves(raiz, descendientes: false);
        if (raiz.TryGetProperty("dteJson", out _))
            throw Error("El JSON contiene una envoltura ambigua.");
        if (!raiz.TryGetProperty("identificacion", out var id) ||
            id.ValueKind != JsonValueKind.Object || !id.TryGetProperty("version", out var v) ||
            v.ValueKind != JsonValueKind.Number || !v.TryGetInt32(out var version))
            throw Error("Falta el tipo o la versión del DTE.");

        var tipo = Texto(id, "tipoDte");
        var esquema = (tipo, version) switch
        {
            ("01", 2) => Factura.Value,
            ("03", 4) => CreditoFiscal.Value,
            ("01", 1) or ("03", 3) => throw Error("Puedes cargar DTE-01 v2 y DTE-03 v4. Para DTE-01 v1 y DTE-03 v3, registra los datos en Nuevo proveedor."),
            _ => throw Error("Formatos admitidos: DTE-01 v2 y DTE-03 v4."),
        };
        var dte = new Dictionary<string, JsonElement>(StringComparer.Ordinal);
        foreach (var clave in Claves)
        {
            if (!raiz.TryGetProperty(clave, out var valor)) continue;
            ValidarClaves(valor);
            dte.Add(clave, valor);
        }
        var instancia = JsonSerializer.SerializeToElement(dte);
        if (!esquema.Evaluate(instancia, new EvaluationOptions { RequireFormatValidation = true }).IsValid)
            throw Error($"El DTE {tipo} v{version} tiene campos faltantes o valores incompatibles con su esquema.");

        var emisor = raiz.GetProperty("emisor");
        var direccion = emisor.GetProperty("direccion");
        var receptor = raiz.GetProperty("receptor");
        var tipoReceptor = tipo == "01" ? Texto(receptor, "tipoDocumento") : "36";
        var numeroReceptor = tipo == "01" ? Texto(receptor, "numDocumento") : Texto(receptor, "nit");
        var identificador = ProveedoresService.IdentificadorFiscal(Texto(emisor, "nit"), "emisor")
            ?? throw Error("El emisor debe aportar un identificador fiscal.");
        var nrc = ProveedoresService.NormalizarNrc(Texto(emisor, "nrc"), "emisor") ?? throw Error("El emisor debe aportar un NRC.");
        var ficha = new AltaProveedorRequest(null, Texto(emisor, "nombre"), Texto(emisor, "nombreComercial"),
            identificador.Length == 14 ? identificador : null, null, nrc, Texto(emisor, "codActividad"),
            Texto(direccion, "departamento"), Texto(direccion, "municipio"), Texto(direccion, "distrito"),
            Texto(direccion, "complemento"), Texto(emisor, "telefono"), Texto(emisor, "correo"));
        var huella = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(instancia.GetRawText())));
        var resumen = raiz.GetProperty("resumen");
        var operacion = resumen.GetProperty("condicionOperacion");
        var condicion = operacion.TryGetDecimal(out var codigo) && decimal.Truncate(codigo) == codigo
            ? codigo.ToString("0", System.Globalization.CultureInfo.InvariantCulture) : operacion.GetRawText();
        var datos = new DatosDteCompra(id.GetProperty("codigoGeneracion").GetGuid(),
            Texto(id, "ambiente")!, Texto(id, "numeroControl")!,
            DateOnly.ParseExact(Texto(id, "fecEmi")!, "yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture),
            Texto(id, "tipoMoneda")!, resumen.GetProperty("totalPagar").GetDecimal(), condicion.Length <= 20 ? condicion : null);
        return new(tipo!, version, huella, datos, tipoReceptor, numeroReceptor, Texto(receptor, "nrc"), identificador, nrc, ficha,
            raiz.GetProperty("cuerpoDocumento").EnumerateArray().Select(x => new ItemDteCompra(
                x.GetProperty("numItem").GetInt32(), Texto(x, "descripcion")!, x.GetProperty("cantidad").GetDecimal(),
                x.GetProperty("uniMedida").GetDecimal().ToString("0", System.Globalization.CultureInfo.InvariantCulture),
                x.GetProperty("ventaNoSuj").GetDecimal()
                    + x.GetProperty("ventaExenta").GetDecimal() + x.GetProperty("ventaGravada").GetDecimal())).ToArray());
    }

    private static JsonSchema Cargar(string archivo)
    {
        using var stream = typeof(LectorCompraJson).Assembly.GetManifestResourceStream($"TributoSV.Api.Proveedores.Esquemas.{archivo}")
            ?? throw new InvalidOperationException("Falta el esquema DTE incluido en la aplicación.");
        using var schema = JsonDocument.Parse(stream);
        return JsonSchema.Build(schema.RootElement.Clone());
    }

    private static void ValidarClaves(JsonElement valor, bool descendientes = true)
    {
        if (valor.ValueKind == JsonValueKind.Object)
        {
            var claves = new HashSet<string>(StringComparer.Ordinal);
            foreach (var propiedad in valor.EnumerateObject())
            {
                if (!claves.Add(propiedad.Name)) throw Error("El JSON contiene claves repetidas.");
                if (descendientes) ValidarClaves(propiedad.Value);
            }
        }
        else if (valor.ValueKind == JsonValueKind.Array)
            foreach (var elemento in valor.EnumerateArray()) ValidarClaves(elemento);
    }

    private static string? Texto(JsonElement valor, string nombre) =>
        valor.ValueKind == JsonValueKind.Object && valor.TryGetProperty(nombre, out var dato) && dato.ValueKind == JsonValueKind.String
            ? dato.GetString() : null;

    private static ValidationException Error(string detalle) => new([new ValidationFailure("archivo", detalle)]);
}
