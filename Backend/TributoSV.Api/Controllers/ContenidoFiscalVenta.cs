using System.Globalization;
using System.Text.Json;
using System.Text.Json.Nodes;
using Json.Schema;
using TributoSV.Domain.Entities;

namespace TributoSV.Api.Controllers;

internal static class ContenidoFiscalVenta
{
    private static readonly Lazy<JsonSchema> Factura = new(() => Cargar("fe-f-v2.json", false));
    private static readonly Lazy<JsonSchema> Credito = new(() => Cargar("fe-ccf-v4.json", false));
    private static readonly Lazy<JsonSchema> FacturaPendiente = new(() => Cargar("fe-f-v2.json", true));
    private static readonly Lazy<JsonSchema> CreditoPendiente = new(() => Cargar("fe-ccf-v4.json", true));

    private static JsonSchema Cargar(string archivo, bool pendiente)
    {
        using var stream = typeof(ContenidoFiscalVenta).Assembly.GetManifestResourceStream($"TributoSV.Api.Proveedores.Esquemas.{archivo}")
            ?? throw new InvalidOperationException("Falta el esquema fiscal.");
        var esquema = JsonNode.Parse(stream)!;
        if (pendiente)
        {
            var identificacion = esquema["properties"]!["identificacion"]!["properties"]!;
            identificacion["numeroControl"] = new JsonObject();
            identificacion["codigoGeneracion"] = new JsonObject();
        }
        return JsonSchema.Build(JsonSerializer.SerializeToElement(esquema));
    }

    public static (bool Valido, string? Campo) Validar(JsonElement instancia, bool factura, bool pendiente)
    {
        var esquema = (factura, pendiente) switch
        {
            (true, true) => FacturaPendiente.Value,
            (true, false) => Factura.Value,
            (false, true) => CreditoPendiente.Value,
            _ => Credito.Value,
        };
        var resultado = esquema.Evaluate(instancia, new EvaluationOptions
            { RequireFormatValidation = true, OutputFormat = OutputFormat.List });
        return (resultado.IsValid, resultado.Details?.FirstOrDefault(x => !x.IsValid && x.InstanceLocation.ToString().Length > 0)?.InstanceLocation.ToString());
    }

    private static object Direccion(string? departamento, string? municipio, string? distrito, string? complemento) =>
        new { departamento, municipio, distrito, complemento };

    public static JsonObject Crear(Presupuesto p, Empresa empresa, string? actividadEmisor, string? actividadCliente,
        DateOnly fecha, TimeOnly hora, int condicion, IReadOnlyDictionary<long, int> unidades, string? observaciones)
    {
        var factura = p.Tipo == "01";
        var cliente = p.Cliente;
        var emisor = new
        {
            nit = empresa.IdentificadorFiscal switch { "DUI" => empresa.DuiNormalizado, "NIT" => empresa.NitNormalizado, _ => null },
            nrc = empresa.NrcNormalizado, nombre = empresa.RazonSocial, codActividad = empresa.Actividad,
            descActividad = actividadEmisor, nombreComercial = empresa.NombreComercial,
            direccion = Direccion(empresa.Departamento, empresa.Municipio, empresa.Distrito, empresa.Complemento),
            telefono = empresa.Telefono, correo = empresa.CorreoFiscal, codEstable = empresa.CodEstable, codPuntoVenta = empresa.CodPuntoVenta,
        };
        var receptor = new Dictionary<string, object?>
        {
            ["nrc"] = cliente.NrcNormalizado, ["nombre"] = p.NombreClienteRevisado ?? cliente.Nombre,
            ["codActividad"] = cliente.Actividad, ["descActividad"] = actividadCliente,
            ["direccion"] = cliente.Departamento is null ? null :
                Direccion(cliente.Departamento, cliente.Municipio, cliente.Distrito, cliente.Complemento),
            ["telefono"] = cliente.Telefono, ["correo"] = cliente.Correo,
        };
        if (factura)
        {
            receptor["tipoDocumento"] = cliente.TipoDocumento;
            receptor["numDocumento"] = cliente.IdentificacionNormalizada;
        }
        else
        {
            receptor["nit"] = cliente.TipoDocumento == "36" ? cliente.IdentificacionNormalizada : null;
            receptor["nombreComercial"] = cliente.NombreComercial;
        }

        var cuerpo = p.Lineas.Where(l => l.ProductoId != null).OrderBy(l => l.Posicion).Select((l, i) =>
        {
            var precio = l.PrecioUnitario!.Value * (factura ? 1.13m : 1m);
            var gravada = l.Subtotal + (factura ? l.Iva : 0m);
            var item = new Dictionary<string, object?>
            {
                ["numItem"] = i + 1, ["tipoItem"] = int.Parse(l.TipoItemCodigo!, CultureInfo.InvariantCulture),
                ["numeroDocumento"] = null, ["codigo"] = l.Codigo, ["codTributo"] = null,
                ["descripcion"] = l.Nombre, ["cantidad"] = l.Cantidad, ["uniMedida"] = unidades[l.Id],
                ["precioUni"] = precio, ["montoDescu"] = 0, ["ventaNoSuj"] = 0, ["ventaExenta"] = 0,
                ["ventaGravada"] = gravada, ["tributos"] = factura ? null : new[] { "20" }, ["psv"] = 0, ["noGravado"] = 0,
            };
            if (factura) item["ivaItem"] = l.Iva;
            return item;
        }).ToArray();
        var subtotal = p.Subtotal + (factura ? p.Iva : 0m);
        var total = p.Subtotal + p.Iva;
        var resumen = new Dictionary<string, object?>
        {
            ["totalNoSuj"] = 0, ["totalExenta"] = 0, ["totalGravada"] = subtotal, ["subTotalVentas"] = subtotal,
            ["descuNoSuj"] = 0, ["descuExenta"] = 0, ["descuGravada"] = 0, ["porcentajeDescuento"] = 0,
            ["totalDescu"] = 0, ["tributos"] = factura ? null : new[] { new { codigo = "20", descripcion = "IVA", valor = p.Iva } },
            ["subTotal"] = subtotal, ["ivaRete"] = 0, ["montoTotalOperacion"] = total,
            ["totalNoGravado"] = 0, ["totalPagar"] = total, ["saldoFavor"] = 0,
            ["totalLetras"] = EnLetras(total), ["condicionOperacion"] = condicion,
            ["pagos"] = null, ["numPagoElectronico"] = null, ["observaciones"] = observaciones,
        };
        resumen[factura ? "totalIva" : "ivaPerci"] = factura ? p.Iva : 0;
        return JsonSerializer.SerializeToNode(new
        {
            identificacion = new { version = factura ? 2 : 4, ambiente = "01", tipoDte = p.Tipo,
                numeroControl = (string?)null, codigoGeneracion = (string?)null, tipoModelo = 1, tipoOperacion = 1,
                tipoContingencia = (int?)null, motivoContin = (string?)null, fecEmi = fecha, horEmi = hora.ToString("HH:mm:ss"), tipoMoneda = "USD" },
            documentoRelacionado = (object?)null, emisor, receptor, otrosDocumentos = (object?)null,
            ventaTercero = (object?)null, cuerpoDocumento = cuerpo, resumen, apendice = (object?)null,
        })!.AsObject();
    }

    private static readonly string[] Unidades = ["cero", "un", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve",
        "diez", "once", "doce", "trece", "catorce", "quince", "dieciséis", "diecisiete", "dieciocho", "diecinueve",
        "veinte", "veintiún", "veintidós", "veintitrés", "veinticuatro", "veinticinco", "veintiséis", "veintisiete", "veintiocho", "veintinueve"];
    private static readonly string[] Decenas = ["", "", "", "treinta", "cuarenta", "cincuenta", "sesenta", "setenta", "ochenta", "noventa"];
    private static readonly string[] Centenas = ["", "ciento", "doscientos", "trescientos", "cuatrocientos", "quinientos",
        "seiscientos", "setecientos", "ochocientos", "novecientos"];

    private static string EnLetras(decimal total)
    {
        var entero = (long)total;
        var centavos = (int)((total - entero) * 100);
        var moneda = entero == 1 ? "dólar" : entero > 0 && entero % 1000000 == 0 ? "de dólares" : "dólares";
        return $"{Entero(entero)} {moneda} con {centavos:00}/100".ToUpperInvariant();
    }

    private static string Entero(long n)
    {
        if (n < 30) return Unidades[n];
        if (n < 100) return Decenas[n / 10] + (n % 10 == 0 ? "" : $" y {Entero(n % 10)}");
        if (n == 100) return "cien";
        if (n < 1000) return Centenas[n / 100] + Resto(n, 100);
        if (n < 1000000) return (n / 1000 == 1 ? "mil" : $"{Entero(n / 1000)} mil") + Resto(n, 1000);
        return (n / 1000000 == 1 ? "un millón" : $"{Entero(n / 1000000)} millones") + Resto(n, 1000000);
    }

    private static string Resto(long n, long divisor) => n % divisor == 0 ? "" : $" {Entero(n % divisor)}";
}
