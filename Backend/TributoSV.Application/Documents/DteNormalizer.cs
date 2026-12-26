using System.Globalization;
using System.Text.Json;
using TributoSV.Domain.Entities;
using TributoSV.Domain.Enums;

namespace TributoSV.Application.Documents;

/// <summary>Convierte el JSON de un DTE en el grafo de entidades del modelo (núcleo normalizado + JSONB).</summary>
public static class DteNormalizer
{
    public static Documento Normalizar(JsonElement root, string usuarioId, string? jsonOriginal, string? hashSha256)
    {
        var id = root.GetProperty("identificacion");
        var emisor = root.GetProperty("emisor");
        var receptor = root.GetProperty("receptor");
        var resumen = root.GetProperty("resumen");

        var documento = new Documento
        {
            UsuarioId = usuarioId,
            TipoDte = StrReq(id, "tipoDte"),
            Version = Int(id, "version") ?? 0,
            Ambiente = StrReq(id, "ambiente"),
            NumeroControl = Str(id, "numeroControl"),
            CodigoGeneracion = Str(id, "codigoGeneracion"),
            TipoModelo = Int(id, "tipoModelo"),
            TipoOperacion = Int(id, "tipoOperacion"),
            TipoContingencia = Int(id, "tipoContingencia"),
            MotivoContin = Str(id, "motivoContin"),
            FechaEmision = Fecha(id, "fecEmi") ?? DateOnly.FromDateTime(DateTime.UtcNow),
            HoraEmision = Hora(id, "horEmi"),
            TipoMoneda = Str(id, "tipoMoneda"),

            Emisor = NormalizarEmisor(emisor),
            Receptor = NormalizarReceptor(receptor),

            TotalNoSuj = Dec(resumen, "totalNoSuj"),
            TotalExenta = Dec(resumen, "totalExenta"),
            TotalGravada = Dec(resumen, "totalGravada"),
            SubTotalVentas = Dec(resumen, "subTotalVentas"),
            DescuNoSuj = Dec(resumen, "descuNoSuj"),
            DescuExenta = Dec(resumen, "descuExenta"),
            DescuGravada = Dec(resumen, "descuGravada"),
            PorcentajeDescuento = Dec(resumen, "porcentajeDescuento"),
            TotalDescu = Dec(resumen, "totalDescu"),
            SubTotal = Dec(resumen, "subTotal"),
            IvaPerci = Dec(resumen, "ivaPerci"),
            IvaRete = Dec(resumen, "ivaRete"),
            IvaPerci1 = Dec(resumen, "ivaPerci1"),
            IvaRete1 = Dec(resumen, "ivaRete1"),
            ReteRenta = Dec(resumen, "reteRenta"),
            TotalIva = Dec(resumen, "totalIva"),
            MontoTotalOperacion = Dec(resumen, "montoTotalOperacion") ?? 0,
            TotalNoGravado = Dec(resumen, "totalNoGravado"),
            TotalPagar = Dec(resumen, "totalPagar") ?? 0,
            SaldoFavor = Dec(resumen, "saldoFavor"),
            TotalLetras = StrReq(resumen, "totalLetras"),
            CondicionOperacion = Int(resumen, "condicionOperacion"),
            NumPagoElectronico = Str(resumen, "numPagoElectronico"),
            CodigoRetencionMH = Str(resumen, "codigoRetencionMH"),
            Observaciones = Str(resumen, "observaciones"),
            SelloRecibido = Str(root, "selloRecibido"),

            ExtensionJson = Raw(root, "extension"),
            ApendiceJson = Raw(root, "apendice"),
            OtrosDocumentosJson = Raw(root, "otrosDocumentos"),
            VentaTerceroJson = Raw(root, "ventaTercero"),

            JsonOriginal = jsonOriginal,
            HashSha256 = hashSha256,
            Estado = EstadoDocumento.Validado,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow,
        };

        if (root.TryGetProperty("cuerpoDocumento", out var items) && items.ValueKind == JsonValueKind.Array)
        {
            var orden = 1;
            foreach (var item in items.EnumerateArray())
            {
                documento.Items.Add(NormalizarItem(item, orden++));
            }
        }

        if (resumen.TryGetProperty("tributos", out var tributos) && tributos.ValueKind == JsonValueKind.Array)
        {
            var orden = 1;
            foreach (var tributo in tributos.EnumerateArray())
            {
                documento.Tributos.Add(new DocumentoTributo
                {
                    Orden = orden++,
                    Codigo = StrReq(tributo, "codigo"),
                    Descripcion = Str(tributo, "descripcion"),
                    Valor = Dec(tributo, "valor") ?? 0,
                });
            }
        }

        if (resumen.TryGetProperty("pagos", out var pagos) && pagos.ValueKind == JsonValueKind.Array)
        {
            var orden = 1;
            foreach (var pago in pagos.EnumerateArray())
            {
                documento.Pagos.Add(new DocumentoPago
                {
                    Orden = orden++,
                    Codigo = StrReq(pago, "codigo"),
                    MontoPago = Dec(pago, "montoPago") ?? 0,
                    Plazo = Str(pago, "plazo"),
                    Referencia = Str(pago, "referencia"),
                    Periodo = Int(pago, "periodo"),
                });
            }
        }

        if (root.TryGetProperty("documentoRelacionado", out var relacionados) && relacionados.ValueKind == JsonValueKind.Array)
        {
            var orden = 1;
            foreach (var rel in relacionados.EnumerateArray())
            {
                documento.Relacionados.Add(new DocumentoRelacionado
                {
                    Orden = orden++,
                    TipoDocumento = StrReq(rel, "tipoDocumento"),
                    TipoGeneracion = Int(rel, "tipoGeneracion"),
                    NumeroDocumento = StrReq(rel, "numeroDocumento"),
                    FechaEmision = Fecha(rel, "fechaEmision"),
                });
            }
        }

        return documento;
    }

    private static Emisor NormalizarEmisor(JsonElement e)
    {
        var dir = Prop(e, "direccion");
        return new Emisor
        {
            Nit = Str(e, "nit"),
            Nrc = Str(e, "nrc"),
            Nombre = StrReq(e, "nombre"),
            CodActividad = Str(e, "codActividad"),
            DescActividad = Str(e, "descActividad"),
            NombreComercial = Str(e, "nombreComercial"),
            TipoEstablecimiento = Str(e, "tipoEstablecimiento"),
            Telefono = Str(e, "telefono"),
            Correo = Str(e, "correo"),
            CodEstable = Str(e, "codEstable"),
            CodPuntoVenta = Str(e, "codPuntoVenta"),
            CodEstableMH = Str(e, "codEstableMH"),
            CodPuntoVentaMH = Str(e, "codPuntoVentaMH"),
            DireccionDepartamento = dir is null ? null : Str(dir.Value, "departamento"),
            DireccionMunicipio = dir is null ? null : Str(dir.Value, "municipio"),
            DireccionDistrito = dir is null ? null : Str(dir.Value, "distrito"),
            DireccionComplemento = dir is null ? null : Str(dir.Value, "complemento"),
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow,
        };
    }

    private static Receptor NormalizarReceptor(JsonElement r)
    {
        var dir = Prop(r, "direccion");
        return new Receptor
        {
            TipoDocumento = Str(r, "tipoDocumento"),
            NumDocumento = Str(r, "numDocumento"),
            Nit = Str(r, "nit"),
            Nrc = Str(r, "nrc"),
            Nombre = StrReq(r, "nombre"),
            CodActividad = Str(r, "codActividad"),
            DescActividad = Str(r, "descActividad"),
            NombreComercial = Str(r, "nombreComercial"),
            Telefono = Str(r, "telefono"),
            Correo = Str(r, "correo"),
            DireccionDepartamento = dir is null ? null : Str(dir.Value, "departamento"),
            DireccionMunicipio = dir is null ? null : Str(dir.Value, "municipio"),
            DireccionDistrito = dir is null ? null : Str(dir.Value, "distrito"),
            DireccionComplemento = dir is null ? null : Str(dir.Value, "complemento"),
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow,
        };
    }

    private static DocumentoItem NormalizarItem(JsonElement item, int orden)
    {
        return new DocumentoItem
        {
            Orden = orden,
            NumItem = Int(item, "numItem"),
            TipoItem = Int(item, "tipoItem"),
            NumeroDocumento = Str(item, "numeroDocumento"),
            Codigo = Str(item, "codigo"),
            CodTributo = Str(item, "codTributo"),
            Descripcion = StrReq(item, "descripcion"),
            Cantidad = Dec(item, "cantidad") ?? 0,
            UniMedida = Int(item, "uniMedida")?.ToString(CultureInfo.InvariantCulture) ?? Str(item, "uniMedida"),
            PrecioUni = Dec(item, "precioUni") ?? 0,
            MontoDescu = Dec(item, "montoDescu") ?? 0,
            VentaNoSuj = Dec(item, "ventaNoSuj") ?? 0,
            VentaExenta = Dec(item, "ventaExenta") ?? 0,
            VentaGravada = Dec(item, "ventaGravada") ?? 0,
            Psv = Dec(item, "psv"),
            NoGravado = Dec(item, "noGravado"),
            IvaItem = Dec(item, "ivaItem"),
            IvaPerci = Dec(item, "ivaPerci"),
            IvaRete = Dec(item, "ivaRete"),
            TotalIva = Dec(item, "totalIva"),
            TributosJson = Raw(item, "tributos"),
        };
    }

    // ---- helpers ----
    private static JsonElement? Prop(JsonElement o, string name) =>
        o.TryGetProperty(name, out var v) && v.ValueKind is not JsonValueKind.Null ? v : null;

    private static string? Str(JsonElement o, string name) =>
        o.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.String
            ? v.GetString()
            : null;

    private static string StrReq(JsonElement o, string name) => Str(o, name) ?? string.Empty;

    private static string? Raw(JsonElement o, string name) =>
        o.TryGetProperty(name, out var v) &&
        v.ValueKind is not JsonValueKind.Null and not JsonValueKind.Undefined
            ? v.GetRawText()
            : null;

    private static decimal? Dec(JsonElement o, string name) =>
        o.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.Number && v.TryGetDecimal(out var d)
            ? d
            : null;

    private static int? Int(JsonElement o, string name) =>
        o.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.Number && v.TryGetInt32(out var i)
            ? i
            : null;

    private static DateOnly? Fecha(JsonElement o, string name)
    {
        var s = Str(o, name);
        if (string.IsNullOrWhiteSpace(s) || s.Length < 10) return null;
        return DateOnly.TryParseExact(s[..10], "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var d)
            ? d
            : null;
    }

    private static TimeOnly? Hora(JsonElement o, string name)
    {
        var s = Str(o, name);
        return TimeOnly.TryParse(s, CultureInfo.InvariantCulture, out var t) ? t : null;
    }
}
