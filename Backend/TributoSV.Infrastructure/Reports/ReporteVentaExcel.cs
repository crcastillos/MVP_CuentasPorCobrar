using ClosedXML.Excel;
using TributoSV.Application.Documents;

namespace TributoSV.Infrastructure.Reports;

public static class ReporteVentaExcel
{
    private const int Columnas = 8;
    private const string Fecha = "dd/mm/yyyy";
    private const string FechaHora = "dd/mm/yyyy hh:mm:ss";
    // Casi monocromo: se distingue por peso y líneas, también impreso en blanco y negro.
    private static readonly XLColor Tinta = XLColor.FromHtml("#111827");
    private static readonly XLColor Gris = XLColor.FromHtml("#565D66");
    private static readonly XLColor Linea = XLColor.FromHtml("#C9CED6");
    private static readonly double[] Anchos = [19, 12, 15, 17, 14, 10, 15, 30];

    public static byte[] Generar(ReporteVentaDto reporte)
    {
        using var libro = new XLWorkbook();
        var hoja = libro.Worksheets.Add("Resumen de venta");
        hoja.ShowGridLines = false;
        hoja.Style.Font.FontName = "Calibri";
        hoja.Style.Font.FontSize = 10;
        hoja.Style.Font.FontColor = Tinta;
        hoja.Style.Alignment.Vertical = XLAlignmentVerticalValues.Center;
        var r = reporte.Resumen;
        var importe = r.Moneda == "USD" ? "\"$\"#,##0.00;-\"$\"#,##0.00" : "#,##0.00;-#,##0.00";

        var titulo = Combinado(hoja, 1, 1, Columnas);
        titulo.Value = "Resumen de venta";
        titulo.Style.Font.FontSize = 16;
        titulo.Style.Font.Bold = true;
        hoja.Row(1).Height = 24;
        var marca = Combinado(hoja, 2, 1, Columnas);
        marca.Value = "INNOVASAL Finanzas";
        marca.Style.Font.FontColor = Gris;
        marca.Style.Font.FontSize = 9;

        Texto(hoja, 4, "Cliente", reporte.Cliente);
        hoja.Cell(4, 2).Style.Font.Bold = true;
        hoja.Cell(4, 2).Style.Font.FontSize = 12;
        Texto(hoja, 5, "DTE", reporte.NumeroControl);
        Texto(hoja, 6, "Emisor", reporte.Emisor);
        Etiqueta(hoja.Cell(7, 1), "Emisión");
        PonerFecha(Combinado(hoja, 7, 2, 3), reporte.FechaEmision);
        Etiqueta(hoja.Cell(7, 4), "Vencimiento");
        PonerFecha(hoja.Cell(7, 5), r.FechaVencimiento);
        Etiqueta(hoja.Cell(7, 6), "Corte");
        PonerFecha(hoja.Cell(7, 7), reporte.FechaCorte);
        Etiqueta(hoja.Cell(8, 1), "Condición de pago");
        Combinado(hoja, 8, 2, 3).Value = reporte.Condicion;
        Etiqueta(hoja.Cell(8, 4), "Estado");
        var estado = Combinado(hoja, 8, 5, Columnas);
        estado.Value = reporte.Estado;
        estado.Style.Font.Bold = true;
        for (var filaMeta = 5; filaMeta <= 8; filaMeta++) hoja.Row(filaMeta).Height = 15;
        hoja.Row(4).Height = 17 * Lineas(reporte.Cliente, 85);

        Seccion(hoja, 10, $"Importes ({r.Moneda})", 4);
        Monto(hoja, 11, "Total de la venta", r.TotalPagar, importe);
        Monto(hoja, 12, "Abonos y pagos vigentes", r.TotalCobrado, importe);
        Monto(hoja, 13, "Retenciones aplicadas", r.TotalRetenido, importe);
        Monto(hoja, 14, "Notas de crédito aplicadas", r.TotalNotas, importe);
        Monto(hoja, 15, "Saldo a la fecha", r.Saldo, importe);
        var saldo = hoja.Range(15, 1, 15, 4);
        saldo.Style.Font.Bold = true;
        saldo.Style.Font.FontSize = 13;
        saldo.Style.Font.FontColor = Tinta;
        saldo.Style.Border.TopBorder = XLBorderStyleValues.Medium;
        saldo.Style.Border.TopBorderColor = Tinta;
        hoja.Row(15).Height = 20;
        if (r.RetencionFiscal > 0)
        {
            Monto(hoja, 16, "Retención fiscal incluida en el DTE", r.RetencionFiscal, importe);
            hoja.Range(16, 1, 16, 4).Style.Font.FontColor = Gris;
            hoja.Range(16, 1, 16, 4).Style.Font.FontSize = 9;
        }

        Seccion(hoja, 18, "Abonos y pagos", Columnas);
        const int encabezado = 19;
        string[] columnas = ["Fecha y hora local", "Desfase UTC", "Forma de pago", "Institución", "Referencia", "Estado", $"Importe ({r.Moneda})", "Comentario"];
        for (var i = 0; i < columnas.Length; i++) hoja.Cell(encabezado, i + 1).Value = columnas[i];
        var cabecera = hoja.Range(encabezado, 1, encabezado, Columnas);
        cabecera.Style.Font.Bold = true;
        cabecera.Style.Font.FontColor = Gris;
        cabecera.Style.Alignment.WrapText = true;
        cabecera.Style.Border.BottomBorder = XLBorderStyleValues.Thin;
        cabecera.Style.Border.BottomBorderColor = Tinta;
        hoja.Cell(encabezado, 7).Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Right;
        hoja.Row(encabezado).Height = 20;
        hoja.Cell(encabezado, 8).Style.Alignment.Indent = 1;
        hoja.SheetView.FreezeRows(encabezado);

        var fila = encabezado + 1;
        foreach (var c in reporte.Cobros)
        {
            var fecha = new DateTimeOffset(c.FechaUtc, TimeSpan.Zero).ToOffset(TimeSpan.FromMinutes(c.DesfaseMinutos));
            hoja.Cell(fila, 1).Value = fecha.DateTime;
            hoja.Cell(fila, 1).Style.DateFormat.Format = FechaHora;
            hoja.Cell(fila, 2).Value = fecha.ToString("zzz", System.Globalization.CultureInfo.InvariantCulture);
            hoja.Cell(fila, 3).Value = c.OtroMedio ?? c.Forma;
            if (c.Banco is not null) hoja.Cell(fila, 4).Value = c.Banco;
            if (c.Referencia is not null) hoja.Cell(fila, 5).Value = c.Referencia;
            hoja.Cell(fila, 6).Value = c.Anulado ? "Anulado" : "Vigente";
            hoja.Cell(fila, 7).Value = c.Importe;
            hoja.Cell(fila, 7).Style.NumberFormat.Format = importe;
            if (c.Comentario is not null) hoja.Cell(fila, 8).Value = c.Comentario;
            var rango = hoja.Range(fila, 1, fila, Columnas);
            rango.Style.Alignment.WrapText = true;
            rango.Style.Alignment.Vertical = XLAlignmentVerticalValues.Top;
            hoja.Cell(fila, 8).Style.Alignment.Indent = 1;
            rango.Style.Border.BottomBorder = XLBorderStyleValues.Thin;
            rango.Style.Border.BottomBorderColor = Linea;
            hoja.Cell(fila, 1).Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Left;
            if (c.Anulado)
            {
                hoja.Cell(fila, 6).Style.Font.Bold = true;
                hoja.Cell(fila, 7).Style.Font.Strikethrough = true;
                hoja.Cell(fila, 7).Style.Font.FontColor = Gris;
            }
            var lineas = Math.Max(Lineas(c.Comentario, 32), Math.Max(Lineas(c.Referencia, 14),
                Math.Max(Lineas(c.OtroMedio ?? c.Forma, 16), Lineas(c.Banco, 18))));
            hoja.Row(fila).Height = Math.Min(390, 17 + 13 * (lineas - 1));
            fila++;
        }
        if (reporte.Cobros.Count == 0)
        {
            var vacio = Combinado(hoja, fila, 1, Columnas);
            vacio.Value = "Sin abonos registrados.";
            vacio.Style.Font.FontColor = Gris;
            hoja.Row(fila).Height = 18;
        }
        else hoja.Range(encabezado, 1, fila - 1, Columnas).SetAutoFilter();

        for (var i = 0; i < Anchos.Length; i++) hoja.Column(i + 1).Width = Anchos[i];
        hoja.PageSetup.PaperSize = XLPaperSize.LetterPaper;
        hoja.PageSetup.PageOrientation = XLPageOrientation.Portrait;
        hoja.PageSetup.FitToPages(1, 0);
        hoja.PageSetup.Margins.Left = 0.4;
        hoja.PageSetup.Margins.Right = 0.4;
        hoja.PageSetup.Margins.Top = 0.6;
        hoja.PageSetup.Margins.Bottom = 0.6;
        hoja.PageSetup.Margins.Footer = 0.25;
        hoja.PageSetup.SetRowsToRepeatAtTop(encabezado, encabezado);
        hoja.PageSetup.Footer.Right.AddText("Página ");
        hoja.PageSetup.Footer.Right.AddText(XLHFPredefinedText.PageNumber);
        hoja.PageSetup.Footer.Right.AddText(" de ");
        hoja.PageSetup.Footer.Right.AddText(XLHFPredefinedText.NumberOfPages);
        using var salida = new MemoryStream();
        libro.SaveAs(salida);
        return salida.ToArray();
    }

    private static IXLCell Combinado(IXLWorksheet hoja, int fila, int inicio, int fin)
        => hoja.Range(fila, inicio, fila, fin).Merge().FirstCell();

    private static void Etiqueta(IXLCell celda, string texto)
    {
        celda.Value = texto;
        celda.Style.Font.FontColor = Gris;
    }

    private static void Texto(IXLWorksheet hoja, int fila, string etiqueta, string? valor)
    {
        Etiqueta(hoja.Cell(fila, 1), etiqueta);
        var celda = Combinado(hoja, fila, 2, Columnas);
        if (valor is not null) celda.Value = valor;
        celda.Style.Alignment.WrapText = true;
    }

    private static void Seccion(IXLWorksheet hoja, int fila, string texto, int columnas)
    {
        var celda = Combinado(hoja, fila, 1, columnas);
        celda.Value = texto;
        celda.Style.Font.Bold = true;
        celda.Style.Font.FontSize = 12;
        var rango = hoja.Range(fila, 1, fila, columnas);
        rango.Style.Border.BottomBorder = XLBorderStyleValues.Thin;
        rango.Style.Border.BottomBorderColor = Linea;
        hoja.Row(fila).Height = 20;
    }

    private static void PonerFecha(IXLCell celda, DateOnly? valor)
    {
        if (valor is { } fecha) celda.Value = fecha.ToDateTime(TimeOnly.MinValue);
        else celda.Value = "No aplica";
        celda.Style.DateFormat.Format = Fecha;
        celda.Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Left;
    }

    private static void Monto(IXLWorksheet hoja, int fila, string etiqueta, decimal valor, string formato)
    {
        var texto = Combinado(hoja, fila, 1, 3);
        texto.Value = etiqueta;
        texto.Style.Font.FontColor = Gris;
        hoja.Cell(fila, 4).Value = valor;
        hoja.Cell(fila, 4).Style.NumberFormat.Format = formato;
        hoja.Row(fila).Height = 16;
    }

    private static int Lineas(string? texto, int ancho)
        => texto?.Split('\n').Sum(l => Math.Max(1, (l.Length + ancho - 1) / ancho)) ?? 1;
}
