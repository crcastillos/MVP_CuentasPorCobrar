using ClosedXML.Excel;
using TributoSV.Application.Documents;

namespace TributoSV.Infrastructure.Reports;

public static class ReporteVentaExcel
{
    private const int Columnas = 8;
    private const string Fecha = "dd/mm/yyyy";
    private const string FechaHora = "dd/mm/yyyy hh:mm:ss";
    private const string Importe = "#,##0.00;(#,##0.00);0.00";
    private static readonly XLColor Azul = XLColor.FromHtml("#0F2F63");
    private static readonly XLColor Claro = XLColor.FromHtml("#EAF2FB");
    private static readonly XLColor Suave = XLColor.FromHtml("#F5F8FC");

    public static byte[] Generar(ReporteVentaDto reporte)
    {
        using var libro = new XLWorkbook();
        var hoja = libro.Worksheets.Add("Resumen de venta");
        hoja.ShowGridLines = false;
        hoja.Style.Font.FontName = "Calibri";
        hoja.Style.Font.FontSize = 10;
        hoja.Style.Alignment.Vertical = XLAlignmentVerticalValues.Center;

        var titulo = hoja.Range(2, 1, 2, Columnas).Merge();
        titulo.FirstCell().Value = "Resumen de venta";
        EstiloCabecera(titulo.Style);
        titulo.Style.Font.FontSize = 12;
        hoja.Row(2).Height = 20;
        Combinado(hoja, 3, 1, Columnas).Value = "INNOVASAL Finanzas";
        hoja.Row(3).Height = 14;
        hoja.Row(3).Style.Font.FontSize = 9;

        Texto(hoja, 5, "Cliente", reporte.Cliente);
        Texto(hoja, 6, "Emisor", reporte.Emisor);
        Texto(hoja, 7, "DTE", reporte.NumeroControl);
        hoja.Cell(8, 1).Value = "Emisión";
        PonerFecha(hoja.Cell(8, 2), reporte.FechaEmision);
        hoja.Cell(8, 3).Value = "Corte";
        PonerFecha(hoja.Cell(8, 4), reporte.FechaCorte);
        hoja.Cell(9, 1).Value = "Condición";
        hoja.Cell(9, 2).Value = reporte.Condicion;
        hoja.Cell(9, 3).Value = "Vencimiento";
        PonerFecha(hoja.Cell(9, 4), reporte.Resumen.FechaVencimiento);
        Texto(hoja, 10, "Estado", reporte.Estado);
        for (var filaMeta = 5; filaMeta <= 10; filaMeta++) hoja.Row(filaMeta).Height = 14;

        var cabeceraFinanciera = hoja.Range(12, 1, 12, Columnas).Merge();
        cabeceraFinanciera.FirstCell().Value = $"Situación financiera ({reporte.Resumen.Moneda})";
        EstiloCabecera(cabeceraFinanciera.Style);
        cabeceraFinanciera.Style.Font.FontSize = 10;
        hoja.Row(12).Height = 17;
        var r = reporte.Resumen;
        Monto(hoja, 13, "Total de la venta", r.TotalPagar);
        Monto(hoja, 14, "Abonos y pagos vigentes", r.TotalCobrado);
        Monto(hoja, 15, "Retenciones aplicadas", r.TotalRetenido);
        Monto(hoja, 16, "Notas de crédito aplicadas", r.TotalNotas);
        Monto(hoja, 17, "Saldo a la fecha", r.Saldo);
        for (var filaMonto = 13; filaMonto <= 17; filaMonto++) hoja.Row(filaMonto).Height = 14;
        var saldo = hoja.Range(17, 1, 17, 4);
        saldo.Style.Fill.BackgroundColor = Claro;
        saldo.Style.Font.Bold = true;
        hoja.Row(17).Height = 18;
        if (r.RetencionFiscal > 0) Monto(hoja, 18, "Retención fiscal incluida en el DTE", r.RetencionFiscal);

        Combinado(hoja, 20, 1, Columnas).Value = "Detalle de abonos y pagos";
        hoja.Row(20).Style.Font.Bold = true;
        hoja.Row(20).Height = 16;
        const int encabezado = 21;
        string[] columnas = ["Fecha y hora local", "Desfase UTC", "Forma de pago", "Institución", "Referencia", "Estado", $"Importe ({r.Moneda})", "Comentario"];
        for (var i = 0; i < columnas.Length; i++) hoja.Cell(encabezado, i + 1).Value = columnas[i];
        EstiloCabecera(hoja.Range(encabezado, 1, encabezado, Columnas).Style);
        hoja.Row(encabezado).Height = 18;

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
            hoja.Cell(fila, 7).Style.NumberFormat.Format = Importe;
            if (c.Comentario is not null) hoja.Cell(fila, 8).Value = c.Comentario;
            var rango = hoja.Range(fila, 1, fila, Columnas);
            if (fila % 2 == 0) rango.Style.Fill.BackgroundColor = Suave;
            rango.Style.Alignment.WrapText = true;
            if (c.Anulado) hoja.Cell(fila, 6).Style.Font.FontColor = XLColor.FromHtml("#B42318");
            var lineas = Math.Max(Lineas(c.Comentario, 34), Math.Max(Lineas(c.Referencia, 23),
                Math.Max(Lineas(c.OtroMedio ?? c.Forma, 25), Lineas(c.Banco, 23))));
            hoja.Row(fila).Height = Math.Min(390, 14 + 12 * (lineas - 1));
            fila++;
        }
        if (reporte.Cobros.Count == 0) Combinado(hoja, fila, 1, Columnas).Value = "Sin abonos ni pagos registrados.";
        else hoja.Range(encabezado, 1, fila - 1, Columnas).SetAutoFilter();

        double[] anchos = [24, 15, 28, 25, 25, 13, 18, 37];
        for (var i = 0; i < anchos.Length; i++) hoja.Column(i + 1).Width = anchos[i];
        hoja.PageSetup.PageOrientation = XLPageOrientation.Landscape;
        hoja.PageSetup.FitToPages(1, 0);
        hoja.PageSetup.SetRowsToRepeatAtTop(encabezado, encabezado);
        using var salida = new MemoryStream();
        libro.SaveAs(salida);
        return salida.ToArray();
    }

    private static IXLCell Combinado(IXLWorksheet hoja, int fila, int inicio, int fin)
        => hoja.Range(fila, inicio, fila, fin).Merge().FirstCell();

    private static void Texto(IXLWorksheet hoja, int fila, string etiqueta, string valor)
    {
        hoja.Cell(fila, 1).Value = etiqueta;
        Combinado(hoja, fila, 2, Columnas).Value = valor;
    }

    private static void PonerFecha(IXLCell celda, DateOnly? valor)
    {
        if (valor is { } fecha) celda.Value = fecha.ToDateTime(TimeOnly.MinValue);
        else celda.Value = "No aplica";
        celda.Style.DateFormat.Format = Fecha;
    }

    private static void Monto(IXLWorksheet hoja, int fila, string etiqueta, decimal importe)
    {
        Combinado(hoja, fila, 1, 3).Value = etiqueta;
        hoja.Cell(fila, 4).Value = importe;
        hoja.Cell(fila, 4).Style.NumberFormat.Format = Importe;
    }

    private static int Lineas(string? texto, int ancho)
        => texto?.Split('\n').Sum(l => Math.Max(1, (l.Length + ancho - 1) / ancho)) ?? 1;

    private static void EstiloCabecera(IXLStyle estilo)
    {
        estilo.Fill.BackgroundColor = Azul;
        estilo.Font.FontColor = XLColor.White;
        estilo.Font.Bold = true;
    }
}
