using System.Text.RegularExpressions;
using FluentValidation;
using FluentValidation.Results;

namespace TributoSV.Application.Catalogos;

internal static partial class CatalogoMarkdown
{
    internal const int MaximoBytes = 512 * 1024;
    internal const int MaximoFilas = 5000;

    internal static (List<FilaMarkdown> Filas, int Omitidas) Leer(string catalogo, string contenido)
    {
        if (catalogo is "CAT014" or "CAT015")
            return LeerTablasMultiples(catalogo, contenido);

        var filas = new List<FilaMarkdown>();
        var omitidas = 0;
        var numero = 0;
        var estado = 0;
        using var lector = new StringReader(contenido.TrimStart('\uFEFF'));

        while (lector.ReadLine() is { } linea)
        {
            numero++;
            linea = linea.Trim();
            if (linea.Length == 0)
                continue;

            if (estado == 0)
            {
                var encabezado = Encabezado().Match(linea);
                if (!encabezado.Success || $"CAT{encabezado.Groups[1].Value}" != catalogo)
                    throw Error(numero, $"El encabezado debe identificar el catálogo {catalogo}.");
                estado++;
                continue;
            }

            var celdas = SeparadorCeldas().Split(linea.Trim('|')).Select(c => c.Trim()).ToArray();
            if (celdas.Length != 2)
                throw Error(numero, "La tabla debe tener dos columnas.");

            if (estado == 1)
            {
                var valores = catalogo == "CAT019" ? "ACTIVIDADES ECONÓMICAS" : "Valores";
                if (!celdas[0].Equals("Código", StringComparison.OrdinalIgnoreCase) ||
                    !celdas[1].Equals(valores, StringComparison.OrdinalIgnoreCase))
                    throw Error(numero, $"Se esperaban las columnas Código y {valores}.");
                estado++;
                continue;
            }

            if (estado == 2)
            {
                if (!celdas.All(c => Delimitador().IsMatch(c)))
                    throw Error(numero, "Se esperaba la línea separadora de la tabla Markdown.");
                estado++;
                continue;
            }

            var codigo = celdas[0];
            var nombre = celdas[1].Replace(@"\|", "|");
            if (nombre.Length == 0 || nombre.Length > 250 || nombre.Any(char.IsControl))
                throw Error(numero, "El valor debe contener de 1 a 250 caracteres válidos.");

            if (catalogo == "CAT019" && codigo.Length == 0)
                omitidas++;
            else
            {
                if (!CodigoValido(codigo))
                    throw Error(numero, "El código debe contener de 1 a 20 letras o números.");
                filas.Add(new FilaMarkdown(numero, codigo, nombre));
            }

            if (filas.Count + omitidas > MaximoFilas)
                throw Error(numero, $"La tabla admite hasta {MaximoFilas} filas.");
        }

        if (filas.Count == 0)
            throw Error(numero, "El archivo debe incluir al menos un registro con código.");

        return (filas, omitidas);
    }

    private static (List<FilaMarkdown> Filas, int Omitidas) LeerTablasMultiples(string catalogo, string contenido)
    {
        var filas = new List<FilaMarkdown>();
        var codigos = new Dictionary<string, string>(StringComparer.Ordinal);
        var numero = 0;
        var encabezadoEncontrado = false;
        var enTabla = false;
        var esperandoSeparador = false;
        using var lector = new StringReader(contenido.TrimStart('\uFEFF'));

        while (lector.ReadLine() is { } linea)
        {
            numero++;
            linea = linea.Trim();
            if (linea.Length == 0) { enTabla = false; esperandoSeparador = false; continue; }
            if (!encabezadoEncontrado)
            {
                var encabezado = Encabezado().Match(linea);
                if (!encabezado.Success || $"CAT{encabezado.Groups[1].Value}" != catalogo)
                    throw Error(numero, $"El encabezado debe identificar el catálogo {catalogo}.");
                encabezadoEncontrado = true;
                continue;
            }

            var celdas = SeparadorCeldas().Split(linea.Trim('|')).Select(c => c.Trim()).ToArray();
            if (!linea.Contains('|') || celdas.Length != 2)
            {
                enTabla = false;
                esperandoSeparador = false;
                continue; // Títulos de sección y notas al pie del documento.
            }

            if (celdas[0].Equals("Código", StringComparison.OrdinalIgnoreCase) &&
                celdas[1].Equals("Valores", StringComparison.OrdinalIgnoreCase))
            {
                enTabla = true;
                esperandoSeparador = true;
                continue;
            }

            if (!enTabla) continue;
            if (esperandoSeparador)
            {
                if (!celdas.All(c => Delimitador().IsMatch(c)))
                    throw Error(numero, "Se esperaba la línea separadora de la tabla Markdown.");
                esperandoSeparador = false;
                continue;
            }

            var codigo = celdas[0];
            var nombre = celdas[1].Replace(@"\|", "|").Trim();
            if (!CodigoValido(codigo)) throw Error(numero, "El código debe contener de 1 a 20 letras o números.");
            if (nombre.Length == 0 || nombre.Length > 250 || nombre.Any(char.IsControl))
                throw Error(numero, "El valor debe contener de 1 a 250 caracteres válidos.");

            if (codigos.TryGetValue(codigo, out var nombreExistente))
            {
                if (!nombreExistente.Equals(nombre, StringComparison.Ordinal))
                    throw Error(numero, $"El código {codigo} aparece con descripciones distintas en el archivo.");
                continue; // CAT015 repite D4 y D5 entre secciones; se administran una sola vez.
            }

            codigos.Add(codigo, nombre);
            filas.Add(new FilaMarkdown(numero, codigo, nombre));
            if (filas.Count > MaximoFilas) throw Error(numero, $"La tabla admite hasta {MaximoFilas} filas.");
        }

        if (filas.Count == 0) throw Error(numero, "El archivo debe incluir al menos un registro con código.");
        return (filas, 0);
    }

    internal static bool CodigoValido(string codigo) => Codigo().IsMatch(codigo);

    internal static ValidationException Error(int linea, string detalle)
        => new([new ValidationFailure("markdown", $"Línea {linea}. {detalle}")]);

    internal sealed record FilaMarkdown(int Linea, string Codigo, string Nombre);

    [GeneratedRegex(@"^#{1,6}\s+CAT-?([0-9]{3})(?:\s|$)", RegexOptions.IgnoreCase)]
    private static partial Regex Encabezado();

    [GeneratedRegex(@"(?<!\\)\|")]
    private static partial Regex SeparadorCeldas();

    [GeneratedRegex(@"^:?-{3,}:?$")]
    private static partial Regex Delimitador();

    [GeneratedRegex(@"^[A-Za-z0-9]{1,20}$")]
    private static partial Regex Codigo();
}
