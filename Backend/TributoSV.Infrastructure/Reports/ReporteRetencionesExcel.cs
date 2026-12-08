using ClosedXML.Excel;
using TributoSV.Application.Documents;

namespace TributoSV.Infrastructure.Reports;

public static class ReporteRetencionesExcel
{
    private const int UltimaColumna = 7;
    private const string FormatoImporte = "#,##0.00;(#,##0.00);0.00";
    private static readonly XLColor Azul = XLColor.FromHtml("#0F2F63");
    private static readonly XLColor Claro = XLColor.FromHtml("#EAF2FB");

    public static byte[] Generar(ReporteRetencionesDto reporte)
    {
        using var libro = new XLWorkbook();
        var hoja = libro.AddWorksheet("Retenciones de renta");
        hoja.ShowGridLines = false;
        hoja.Style.Font.FontName = "Calibri";
        hoja.Style.Font.FontSize = 10;
        hoja.Style.Alignment.Vertical = XLAlignmentVerticalValues.Center;
        double[] anchos = [13, 39, 40, 18, 16, 10, 17];
        for (var i = 0; i < anchos.Length; i++) hoja.Column(i + 1).Width = anchos[i];
        hoja.PageSetup.PageOrientation = XLPageOrientation.Landscape;
        hoja.PageSetup.FitToPages(1, 0);

        Texto(hoja, 2, "DTE con retenciones de renta", 18);
        Cabecera(hoja.Range(2, 1, 2, UltimaColumna));
        hoja.Cell(2, 1).Style.Font.FontSize = 12;
        hoja.Row(2).Height = 20;
        Texto(hoja, 3, "INNOVASAL Finanzas", 14);
        hoja.Cell(3, 1).Style.Font.FontSize = 9;
        hoja.Cell(5, 1).Value = "Desde";
        Fecha(hoja.Cell(5, 2), reporte.Filtros.Desde);
        hoja.Cell(5, 3).Value = "Hasta";
        Fecha(hoja.Cell(5, 4), reporte.Filtros.Hasta);
        hoja.Cell(5, 5).Value = "Corte";
        Fecha(hoja.Cell(5, 6), reporte.FechaCorte);
        hoja.Cell(5, 7).Value = reporte.Ambiente;
        hoja.Row(5).Height = 16;
        Texto(hoja, 6, $"Emisor {reporte.Filtros.Emisor ?? "todos"} · Cliente {reporte.Filtros.Cliente ?? "todos"} · DTE {reporte.Filtros.NumeroControl ?? "todos"}", 18);
        Texto(hoja, 7, reporte.Alcance, 18);

        var fila = 9;
        Texto(hoja, fila, $"Retención total · {reporte.Documentos.Count} DTE", 18);
        Cabecera(hoja.Range(fila, 1, fila, UltimaColumna));
        fila++;
        foreach (var total in reporte.Totales)
        {
            hoja.Range(fila, 1, fila, 5).Merge().FirstCell().Value = "Retención total";
            hoja.Cell(fila, 6).Value = total.Moneda;
            hoja.Cell(fila, 7).Value = total.TotalRetenido;
            hoja.Cell(fila, 7).Style.NumberFormat.Format = FormatoImporte;
            var resumen = hoja.Range(fila, 1, fila, UltimaColumna);
            resumen.Style.Fill.BackgroundColor = Claro;
            resumen.Style.Font.Bold = true;
            hoja.Row(fila++).Height = 18;
        }

        if (reporte.Documentos.Count == 0)
        {
            Texto(hoja, fila + 1, "No hay DTE con retención para los filtros consultados.");
        }
        else
        {
            var encabezado = fila + 1;
            string[] titulos = ["Emisión", "Número de control", "Cliente", "NIT del cliente", "NRC del cliente", "Moneda", "Retención"];
            for (var i = 0; i < titulos.Length; i++) hoja.Cell(encabezado, i + 1).Value = titulos[i];
            Cabecera(hoja.Range(encabezado, 1, encabezado, UltimaColumna));
            hoja.Row(encabezado).Height = 18;
            fila = encabezado + 1;
            foreach (var d in reporte.Documentos)
            {
                Fecha(hoja.Cell(fila, 1), d.FechaEmision);
                hoja.Cell(fila, 2).Value = d.NumeroControl;
                hoja.Cell(fila, 3).Value = d.Cliente;
                hoja.Cell(fila, 4).Value = d.Nit ?? "No consta";
                hoja.Cell(fila, 5).Value = d.Nrc ?? "No consta";
                hoja.Cell(fila, 6).Value = d.Moneda;
                hoja.Cell(fila, 7).Value = d.Retencion;
                hoja.Cell(fila, 7).Style.NumberFormat.Format = FormatoImporte;
                var registro = hoja.Range(fila, 1, fila, UltimaColumna);
                registro.Style.Alignment.WrapText = true;
                if (fila % 2 == 0) registro.Style.Fill.BackgroundColor = Claro;
                var lineas = Math.Max((d.NumeroControl.Length + 33) / 34, (d.Cliente.Length + 33) / 34);
                hoja.Row(fila++).Height = Math.Max(16, lineas * 12 + 2);
            }
            hoja.Range(encabezado, 1, fila - 1, UltimaColumna).SetAutoFilter();
            hoja.SheetView.FreezeRows(encabezado);
            hoja.PageSetup.SetRowsToRepeatAtTop(encabezado, encabezado);
        }

        using var salida = new MemoryStream();
        libro.SaveAs(salida);
        return salida.ToArray();
    }

    private static void Texto(IXLWorksheet hoja, int fila, string texto, double altura = 16)
    {
        var rango = hoja.Range(fila, 1, fila, UltimaColumna).Merge();
        rango.FirstCell().Value = texto;
        rango.Style.Alignment.WrapText = true;
        hoja.Row(fila).Height = altura;
    }

    private static void Fecha(IXLCell celda, DateOnly fecha)
    {
        celda.Value = fecha.ToDateTime(TimeOnly.MinValue);
        celda.Style.DateFormat.Format = "dd/mm/yyyy";
    }

    private static void Cabecera(IXLRange rango)
    {
        rango.Style.Fill.BackgroundColor = Azul;
        rango.Style.Font.FontColor = XLColor.White;
        rango.Style.Font.Bold = true;
        rango.Style.Alignment.WrapText = true;
    }

}
