using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using TributoSV.Domain.Entities;

namespace TributoSV.Api.Controllers;

public sealed partial class PresupuestosController
{
    private async Task<Dictionary<long, string>> UnidadesFacturacion(LineaPresupuesto[] lineas,
        UnidadFiscalVenta[]? unidades, CancellationToken ct)
    {
        var guardadas = lineas.ToDictionary(l => l.Id, l => l.UnidadCodigo!);
        var codigos = guardadas.Values.Distinct().ToArray();
        if (codigos.Any(c => !ProductosController.CodigoFiscalUnidad(c)) ||
            await db.UnidadesMedida.CountAsync(u => u.Activo && codigos.Contains(u.Codigo), ct) != codigos.Length)
            throw ErrorFacturacion("unidadCodigo", "Hay unidades por verificar en el presupuesto.");

        // Una versión anterior del cliente puede reenviar el campo. Nunca determina la unidad.
        if (unidades is not null && (unidades.Length != guardadas.Count ||
            unidades.Any(x => x is null || !guardadas.TryGetValue(x.LineaId, out var codigo) || codigo != x.Codigo) ||
            unidades.Select(x => x.LineaId).Distinct().Count() != unidades.Length))
            throw ErrorFacturacion("unidadCodigo", "La unidad se conserva desde el presupuesto.");
        return guardadas;
    }

    private static void ValidarImportesFacturacion(Presupuesto p, LineaPresupuesto[] lineas)
    {
        if (lineas.Sum(l => l.Subtotal) != p.Subtotal || lineas.Sum(l => l.Iva) != p.Iva ||
            lineas.Any(l => l.TipoItemCodigo is not ("1" or "2") || l.Cantidad is not { } cantidad
                || l.PrecioUnitario is not { } precio || Redondear(cantidad * precio) != l.Subtotal
                || Redondear(l.Subtotal * .13m) != l.Iva || (p.Tipo == "01" &&
                    (decimal.Round(precio * 1.13m, 8) != precio * 1.13m ||
                    Redondear(cantidad * precio * 1.13m) != l.Subtotal + l.Iva))))
            throw ErrorFacturacion("lineas", "Hay importes que no se pueden trasladar al documento sin cambiar el presupuesto aprobado.");
    }

    private static string? ObservacionesFacturacion(Presupuesto p)
    {
        var bloques = JsonSerializer.Deserialize<Bloque[]>(p.Comentarios, Json) ?? [];
        var textos = bloques.Select(b => string.Concat(b.Segmentos.Select(s => s.Texto)))
            .Concat(p.Lineas.OrderBy(l => l.Posicion).Where(l => !string.IsNullOrWhiteSpace(l.Comentario))
                .Select(l => l.ProductoId == null ? l.Comentario : $"{l.Nombre}: {l.Comentario}"));
        var resultado = string.Join("\n", textos.Where(x => !string.IsNullOrWhiteSpace(x)));
        if (resultado.Length > 3000)
            throw ErrorFacturacion("comentarios", "Los comentarios del presupuesto superan el espacio del documento. Revisa el presupuesto antes de facturar.");
        return resultado.Length == 0 ? null : resultado;
    }

    private static JsonElement ValidarContenidoFiscal(JsonObject fiscal, string tipo, bool pendiente)
    {
        var instancia = JsonSerializer.SerializeToElement(fiscal);
        var (valido, campo) = ContenidoFiscalVenta.Validar(instancia, tipo == "01", pendiente);
        if (!valido)
        {
            var seccion = campo?.Split('/', StringSplitOptions.RemoveEmptyEntries).FirstOrDefault();
            var mensaje = seccion switch
            {
                "emisor" => "Revisa los datos fiscales de la empresa.",
                "receptor" => "Revisa los datos fiscales del cliente.",
                "cuerpoDocumento" => "Revisa las unidades, descripciones e importes de los renglones.",
                "identificacion" => "Revisa los datos de identificación fiscal.",
                _ => "Hay datos que no cumplen el formato del documento. Revisa la ficha y sus importes.",
            };
            throw ErrorFacturacion(seccion ?? "documento", mensaje);
        }
        return instancia;
    }

    private async Task IdentificadoresFacturacion(JsonObject fiscal, string tipo, long empresa,
        DatosFiscalesVenta datos, CancellationToken ct)
    {
        var generacion = datos.CodigoGeneracion?.Trim().ToUpperInvariant();
        var control = datos.NumeroControl?.Trim().ToUpperInvariant();
        var sello = datos.SelloRecibido?.Trim();
        if (!Guid.TryParseExact(generacion, "D", out var codigo) || codigo == Guid.Empty)
            throw ErrorFacturacion("codigoGeneracion", "Ingresa el código de generación completo.");
        if (control is null || !Regex.IsMatch(control, $"^DTE-{tipo}-[MBSP][0-9]{{3}}P[0-9]{{3}}-[0-9]{{15}}$"))
            throw ErrorFacturacion("numeroControl", "Ingresa el número de control completo para este tipo de documento.");
        if (string.IsNullOrWhiteSpace(sello) || sello.Length > 100 || sello.Any(c => !char.IsAsciiLetterOrDigit(c)))
            throw ErrorFacturacion("selloRecibido", "Ingresa el sello de recepción original.");
        var identificacion = fiscal["identificacion"]!;
        var fecha = identificacion["fecEmi"]!.Deserialize<DateOnly>();
        var inicio = new DateOnly(fecha.Year, 1, 1);
        var final = new DateOnly(fecha.Year, 12, 31);
        if (await db.Documentos.AnyAsync(d => d.EmpresaId == empresa && (d.CodigoGeneracion!.ToUpper() == generacion ||
            d.SelloRecibido == sello || (d.Ambiente == "01" && d.NumeroControl!.ToUpper() == control
                && d.FechaEmision >= inicio && d.FechaEmision <= final)), ct))
            throw ConflictoFacturacion("Estos datos fiscales ya aparecen en otro documento. Revisa el registro existente.", "IDENTIFICADORES_FISCALES_DUPLICADOS");
        identificacion["codigoGeneracion"] = generacion;
        identificacion["numeroControl"] = control;
    }

    private async Task AsociarPartesFacturacion(Documento d, CancellationToken ct)
    {
        var emisor = await db.Emisores.FirstOrDefaultAsync(x => x.EmpresaId == d.EmpresaId && x.Nit == d.Emisor.Nit, ct);
        if (emisor is null) d.Emisor.EmpresaId = d.EmpresaId;
        else d.Emisor = emisor;
        var r = d.Receptor;
        var receptor = await db.Receptores.FirstOrDefaultAsync(x => x.EmpresaId == d.EmpresaId &&
            ((r.Nit != null && x.Nit == r.Nit) || (r.NumDocumento != null && x.NumDocumento == r.NumDocumento
                && x.TipoDocumento == r.TipoDocumento)), ct);
        if (receptor is null) r.EmpresaId = d.EmpresaId;
        else d.Receptor = receptor;
    }
}
