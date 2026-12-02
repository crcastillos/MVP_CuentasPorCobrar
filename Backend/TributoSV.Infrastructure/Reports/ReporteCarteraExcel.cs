using ClosedXML.Excel;
using TributoSV.Application.Documents;

namespace TributoSV.Infrastructure.Reports;

public static class ReporteCarteraExcel
{
    private const int Columnas = 17;
    private const string FormatoImporte = "#,##0.00;(#,##0.00);0.00";
    private static readonly XLColor Azul = XLColor.FromHtml("#0F2F63");
    private static readonly XLColor Claro = XLColor.FromHtml("#EAF2FB");

    public static byte[] Generar(ReporteCarteraDto reporte)
    {
        using var libro = new XLWorkbook();
        var hoja = libro.AddWorksheet("Cuentas por cobrar");
        hoja.ShowGridLines = false;
        hoja.Style.Font.FontSize = 10;
        hoja.Style.Alignment.Vertical = XLAlignmentVerticalValues.Center;
        double[] anchos = [12, 12, 36, 30, 19, 26, 13, 13, 9, 9, 9, 14, 14, 14, 14, 14, 15];
        for (var i = 0; i < anchos.Length; i++) hoja.Column(i + 1).Width = anchos[i];
        hoja.PageSetup.PageOrientation = XLPageOrientation.Landscape;
        hoja.PageSetup.FitToPages(1, 0);

        var titulo = Texto(hoja, 1, 1, Columnas, "Cuentas por cobrar · INNOVASAL Finanzas");
        Cabecera(hoja.Range(1, 1, 1, Columnas));
        titulo.Style.Font.FontSize = 13;
        hoja.Row(1).Height = 21;
        Texto(hoja, 2, 1, Columnas, $"Emisión {reporte.Filtros.Desde:dd/MM/yyyy} a {reporte.Filtros.Hasta:dd/MM/yyyy} · Corte {reporte.FechaCorte:dd/MM/yyyy} · {reporte.ResumenFiltros}");
        Texto(hoja, 3, 1, Columnas, reporte.Alcance);
        hoja.Row(2).Height = 14 + 14 * (reporte.ResumenFiltros.Length + 60) / 180;
        hoja.Row(3).Height = 16;

        var fila = 4;
        foreach (var total in reporte.Totales)
        {
            var banda = hoja.Range(fila, 1, fila, Columnas);
            banda.Style.Font.Bold = true;
            banda.Style.Fill.BackgroundColor = Claro;
            Texto(hoja, fila, 1, 5, $"Total {total.Moneda} · {total.CantidadDocumentos} documentos");
            Texto(hoja, fila, 6, 7, "Saldo vencido");
            hoja.Cell(fila, 8).Value = total.SaldoVencido;
            hoja.Cell(fila, 8).Style.NumberFormat.Format = FormatoImporte;
            Importes(hoja, fila, total.Importes);
            fila++;
        }

        if (reporte.Documentos.Count == 0)
            Texto(hoja, fila, 1, Columnas, "No hay documentos que coincidan con los filtros.");

        var encabezado = fila + 1;
        string[] titulos = ["Emisión", "Vencimiento", "Número de control", "Cliente", "NIT o documento", "Emisor",
            "Condición", "Estado", "Días vencido", "Moneda", "N.º abonos", "Total DTE", "Abonos vigentes", "Retención aplicada",
            "Notas aplicadas", "Retención en DTE", "Saldo"];
        for (var i = 0; i < titulos.Length; i++) hoja.Cell(encabezado, i + 1).Value = titulos[i];
        Cabecera(hoja.Range(encabezado, 1, encabezado, Columnas));
        hoja.Row(encabezado).Height = 27;

        fila = encabezado + 1;
        foreach (var d in reporte.Documentos)
        {
            Fecha(hoja.Cell(fila, 1), d.FechaEmision);
            if (d.FechaVencimiento is { } vence) Fecha(hoja.Cell(fila, 2), vence);
            hoja.Cell(fila, 3).Value = d.NumeroControl;
            hoja.Cell(fila, 4).Value = d.Cliente;
            hoja.Cell(fila, 5).Value = d.IdentificacionCliente;
            hoja.Cell(fila, 6).Value = d.Emisor;
            hoja.Cell(fila, 7).Value = d.CondicionTexto;
            hoja.Cell(fila, 8).Value = d.EstadoTexto;
            hoja.Cell(fila, 9).Value = d.DiasVencido;
            hoja.Cell(fila, 10).Value = d.Moneda;
            hoja.Cell(fila, 11).Value = d.CantidadAbonos;
            Importes(hoja, fila, d.Importes);
            if (fila % 2 == 0) hoja.Range(fila, 1, fila, Columnas).Style.Fill.BackgroundColor = Claro;
            fila++;
        }

        if (reporte.Documentos.Count > 0)
        {
            hoja.Range(encabezado + 1, 3, fila - 1, 6).Style.Alignment.WrapText = true;
            hoja.Rows(encabezado + 1, fila - 1).AdjustToContents(3, 6);
            hoja.Range(encabezado, 1, fila - 1, Columnas).SetAutoFilter();
            hoja.SheetView.FreezeRows(encabezado);
            hoja.PageSetup.SetRowsToRepeatAtTop(encabezado, encabezado);
        }

        using var salida = new MemoryStream();
        libro.SaveAs(salida);
        return salida.ToArray();
    }

    private static IXLCell Texto(IXLWorksheet hoja, int fila, int desde, int hasta, string texto)
    {
        var rango = hoja.Range(fila, desde, fila, hasta).Merge();
        rango.Style.Alignment.WrapText = true;
        var celda = rango.FirstCell();
        celda.Value = texto;
        return celda;
    }

    private static void Cabecera(IXLRange rango)
    {
        rango.Style.Fill.BackgroundColor = Azul;
        rango.Style.Font.FontColor = XLColor.White;
        rango.Style.Font.Bold = true;
        rango.Style.Alignment.WrapText = true;
    }

    private static void Fecha(IXLCell celda, DateOnly fecha)
    {
        celda.Value = fecha.ToDateTime(TimeOnly.MinValue);
        celda.Style.DateFormat.Format = "dd/mm/yyyy";
    }

    private static void Importes(IXLWorksheet hoja, int fila, ImportesCarteraDto importes)
    {
        hoja.Cell(fila, 12).Value = importes.TotalDte;
        hoja.Cell(fila, 13).Value = importes.Abonos;
        hoja.Cell(fila, 14).Value = importes.RetencionAplicada;
        hoja.Cell(fila, 15).Value = importes.NotasAplicadas;
        hoja.Cell(fila, 16).Value = importes.RetencionDte;
        hoja.Cell(fila, 17).Value = importes.Saldo;
        hoja.Range(fila, 12, fila, Columnas).Style.NumberFormat.Format = FormatoImporte;
        hoja.Cell(fila, 17).Style.Font.Bold = true;
    }
}
