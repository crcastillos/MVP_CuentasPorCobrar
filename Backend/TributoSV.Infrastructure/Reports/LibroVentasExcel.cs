using System.Globalization;
using ClosedXML.Excel;
using TributoSV.Application.Documents;

namespace TributoSV.Infrastructure.Reports;

public static class LibroVentasExcel
{
    private const int Columnas = 14;
    private const int Encabezado = 5;
    private const string FormatoImporte = "#,##0.00";
    private const string FormatoDolares = "$#,##0.00";

    private static readonly string[] Titulos =
    [
        "N.º", "Fecha de emisión del documento", "Número de correlativo preimpreso",
        "Número de control interno sistema formulario único", "Nombre del cliente mandante o mandatario", "NRC del cliente",
        "Ventas exentas", "Ventas internas gravadas", "Débito fiscal", "Ventas exentas a cuenta de terceros",
        "Ventas internas gravadas a cuenta de terceros", "Débito fiscal por cuenta de terceros", "IVA retenido", "Total",
    ];

    public static byte[] Generar(LibroVentasDto reporte)
    {
        using var libro = new XLWorkbook();
        var hoja = libro.AddWorksheet("Ventas");
        hoja.ShowGridLines = false;
        hoja.Style.Font.FontName = "Calibri";
        hoja.Style.Font.FontSize = 10;
        double[] anchos = [6, 15, 39, 36, 36, 14, 15, 16, 15, 17, 18, 17, 15, 17];
        for (var i = 0; i < anchos.Length; i++) hoja.Column(i + 1).Width = anchos[i];

        var titulo = hoja.Range(1, 1, 1, Columnas).Merge();
        titulo.FirstCell().Value = "LIBRO DE VENTAS A CONTRIBUYENTES";
        titulo.Style.Font.Bold = true;
        titulo.Style.Font.FontSize = 14;
        titulo.Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Center;
        hoja.Row(1).Height = 23;
        var nombre = hoja.Range(2, 1, 2, Columnas).Merge();
        Literal(nombre.FirstCell(), reporte.Contribuyente);
        nombre.Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Center;
        hoja.Cell("A3").Value = "NRC";
        Literal(hoja.Cell("B3"), reporte.Nrc);
        var mes = CultureInfo.GetCultureInfo("es-SV").DateTimeFormat.GetMonthName(reporte.Mes);
        hoja.Cell("C3").Value = "Mes " + CultureInfo.GetCultureInfo("es-SV").TextInfo.ToTitleCase(mes);
        hoja.Cell("D3").Value = "Año";
        hoja.Cell("E3").Value = reporte.Anio;
        hoja.Cell("L3").Value = "Folio N.º ______";

        for (var i = 0; i < Titulos.Length; i++) hoja.Cell(Encabezado, i + 1).Value = Titulos[i];
        var cabecera = hoja.Range(Encabezado, 1, Encabezado, Columnas);
        cabecera.Style.Font.Bold = true;
        cabecera.Style.Fill.BackgroundColor = XLColor.FromHtml("#F4F4F4");
        cabecera.Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Center;
        cabecera.Style.Alignment.Vertical = XLAlignmentVerticalValues.Center;
        cabecera.Style.Alignment.WrapText = true;
        hoja.Row(Encabezado).Height = 54;
        var fila = Encabezado + 1;
        foreach (var dato in reporte.Filas)
        {
            hoja.Cell(fila, 1).Value = dato.Numero;
            hoja.Cell(fila, 2).Value = dato.FechaEmision.ToDateTime(TimeOnly.MinValue);
            hoja.Cell(fila, 2).Style.DateFormat.Format = "dd/mm/yyyy";
            Literal(hoja.Cell(fila, 3), dato.Correlativo);
            Literal(hoja.Cell(fila, 4), dato.NumeroControl);
            Literal(hoja.Cell(fila, 5), dato.Cliente);
            Literal(hoja.Cell(fila, 6), dato.NrcCliente);
            Montos(hoja, fila, dato.Importes);
            var lineas = Math.Max(((dato.NumeroControl?.Length ?? 0) + 33) / 34, ((dato.Cliente?.Length ?? 0) + 33) / 34);
            hoja.Row(fila++).Height = Math.Max(17, lineas * 13 + 4);
        }
        if (reporte.Filas.Count == 0)
        {
            hoja.Range(fila, 1, fila, Columnas).Merge().FirstCell().Value = "Sin documentos para el detalle de contribuyentes del período.";
            fila++;
        }

        hoja.Range(fila, 1, fila, 6).Merge().FirstCell().Value = "Totales";
        hoja.Row(fila).Style.Font.Bold = true;
        Montos(hoja, fila, reporte.Totales);
        var tabla = hoja.Range(Encabezado, 1, fila, Columnas);
        tabla.Style.Border.InsideBorder = XLBorderStyleValues.Thin;
        tabla.Style.Border.OutsideBorder = XLBorderStyleValues.Thin;
        tabla.Style.Alignment.WrapText = true;

        fila += 2;
        hoja.Cell(fila++, 1).Value = "Resumen ventas";
        Resumen(hoja, fila++, "Ventas al contribuyente", reporte.Resumen.Contribuyentes);
        Resumen(hoja, fila++, "Ventas al consumidor", reporte.Resumen.Consumidores);
        Resumen(hoja, fila++, "Total ventas del mes", reporte.Resumen.TotalMes);
        foreach (var aviso in reporte.Avisos)
        {
            Literal(hoja.Range(fila, 1, fila, Columnas).Merge().FirstCell(), aviso);
            fila++;
        }

        hoja.SheetView.FreezeRows(Encabezado);
        hoja.PageSetup.PageOrientation = XLPageOrientation.Landscape;
        hoja.PageSetup.FitToPages(1, 0);
        hoja.PageSetup.SetRowsToRepeatAtTop(Encabezado, Encabezado);
        using var salida = new MemoryStream();
        libro.SaveAs(salida);
        return salida.ToArray();
    }

    private static void Literal(IXLCell celda, string? texto)
    {
        // ClosedXML consume una comilla inicial como prefijo de texto. La comilla agregada conserva intacto el original.
        if (texto is not null) celda.Value = "'" + texto;
    }

    private static void Montos(IXLWorksheet hoja, int fila, ImportesLibroVentas montos)
    {
        decimal?[] valores = [montos.Exentas, montos.Gravadas, montos.DebitoFiscal, montos.ExentasTerceros,
            montos.GravadasTerceros, montos.DebitoTerceros, montos.IvaRetenido, montos.Total];
        for (var i = 0; i < valores.Length; i++)
            if (valores[i] is { } valor)
                Importe(hoja.Cell(fila, 7 + i), valor, FormatoImporte);
    }

    private static void Resumen(IXLWorksheet hoja, int fila, string etiqueta, decimal? importe)
    {
        hoja.Range(fila, 1, fila, 3).Merge().FirstCell().Value = etiqueta;
        if (importe is { } valor) Importe(hoja.Cell(fila, 4), valor, FormatoDolares);
        else hoja.Cell(fila, 4).Value = "No disponible";
    }

    private static void Importe(IXLCell celda, decimal valor, string formato)
    {
        celda.Value = valor;
        celda.Style.NumberFormat.Format = formato;
        celda.Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Right;
    }
}
