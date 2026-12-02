using ClosedXML.Excel;
using TributoSV.Application.Documents;

namespace TributoSV.Infrastructure.Reports;

public static class ReporteGeneralVentasExcel
{
    private const int Columnas = 4;
    private const string FormatoImporte = "#,##0.00;(#,##0.00);0.00";
    private static readonly XLColor Azul = XLColor.FromHtml("#0F2F63");
    private static readonly XLColor Claro = XLColor.FromHtml("#EAF2FB");
    private static readonly XLColor VerdeClaro = XLColor.FromHtml("#E1F2EF");
    private static readonly XLColor GrisClaro = XLColor.FromHtml("#EFF1F5");

    public static byte[] Generar(ReporteGeneralVentasDto reporte)
    {
        using var libro = new XLWorkbook();
        var hoja = libro.AddWorksheet("Resumen general");
        hoja.ShowGridLines = false;
        hoja.Style.Font.FontName = "Calibri";
        hoja.Style.Font.FontSize = 10;
        hoja.Style.Alignment.Vertical = XLAlignmentVerticalValues.Center;
        hoja.Column(1).Width = 12;
        hoja.Column(2).Width = 57;
        hoja.Column(3).Width = 16;
        hoja.Column(4).Width = 19;
        hoja.PageSetup.PageOrientation = XLPageOrientation.Portrait;
        hoja.PageSetup.FitToPages(1, 0);

        Banda(hoja, 2, "Resumen general de ventas");
        hoja.Row(2).Height = 20;
        hoja.Cell(2, 1).Style.Font.FontSize = 12;
        Texto(hoja, 3, "INNOVASAL Finanzas", 14);
        hoja.Cell(3, 1).Style.Font.FontSize = 9;
        hoja.Range(5, 1, 5, 2).Merge().FirstCell().Value = "Período de emisión";
        Fecha(hoja.Cell(5, 3), reporte.Filtros.Desde);
        Fecha(hoja.Cell(5, 4), reporte.Filtros.Hasta);
        hoja.Range(6, 1, 6, 2).Merge().FirstCell().Value = "Corte de cobros y saldos";
        Fecha(hoja.Cell(6, 4), reporte.FechaCorte);
        Texto(hoja, 7, $"Ambiente · {reporte.Ambiente}");
        Texto(hoja, 8, $"Cliente · {reporte.ClienteSeleccionado ?? reporte.Filtros.Cliente ?? (reporte.Filtros.ClienteId.HasValue ? "No disponible" : "Todos")}");
        Texto(hoja, 9, $"NIT del cliente · {reporte.Filtros.NitCliente ?? "Todos"}");
        Texto(hoja, 10, $"N.º de control · {reporte.Filtros.NumeroControl ?? "Todos"}");
        if (reporte.Filtros.Emisor is { } emisor) Texto(hoja, 11, $"Emisor · {emisor}");
        Texto(hoja, 12, reporte.Alcance);
        for (var filaMeta = 5; filaMeta <= 12; filaMeta++) hoja.Row(filaMeta).Height = 14;

        var fila = 14;
        if (reporte.Grupos.Count == 0) Texto(hoja, fila, "No hay DTE que coincidan con los filtros.");
        foreach (var grupo in reporte.Grupos)
        {
            Banda(hoja, fila++, $"{grupo.Emisor} · {grupo.Moneda}");
            hoja.Row(fila - 1).Height = 20;
            if (!string.IsNullOrEmpty(grupo.Nit)) Texto(hoja, fila++, $"NIT {grupo.Nit}");
            Indicador(hoja, fila++, "Facturas y comprobantes de crédito fiscal", grupo.Ventas, entero: true);
            Indicador(hoja, fila++, "Notas de crédito del período", grupo.Notas, entero: true);
            Subtitulo(hoja, fila++, "Ventas del período · Sin IVA", Claro);
            Indicador(hoja, fila++, "Ventas antes de notas de crédito", grupo.IngresosAntesDeNotas);
            Indicador(hoja, fila++, "Notas de crédito emitidas", grupo.Devoluciones);
            Indicador(hoja, fila++, "Ventas netas", grupo.IngresosNetos, fondo: Claro);
            fila++;
            Subtitulo(hoja, fila++, "Cobros y saldo al corte", VerdeClaro);
            Texto(hoja, fila++, reporte.AlcanceCobros, 32);
            Indicador(hoja, fila++, "Venta total consultada", grupo.TotalPagarDte);
            Indicador(hoja, fila++, "Menos cobros registrados", grupo.CobradoAlCorte);
            Indicador(hoja, fila++, "Menos retenciones aplicadas", grupo.RentaRetenidaItems);
            Indicador(hoja, fila++, "Menos notas de crédito aplicadas", grupo.NotasAplicadasAlSaldo);
            Indicador(hoja, fila++, "Saldo pendiente", grupo.SaldoAlCorte, fondo: VerdeClaro);
            Subtitulo(hoja, fila++, "Composición del saldo pendiente", VerdeClaro);
            var desglose = grupo.DesgloseSaldo;
            Indicador(hoja, fila++, "Base sin IVA", desglose.BaseSinIva);
            Indicador(hoja, fila++, "IVA del saldo", desglose.Iva);
            if (desglose.OtrosImportes != 0m) Indicador(hoja, fila++, "Otros importes y ajustes", desglose.OtrosImportes);
            if (desglose.SinDesglose != 0m) Indicador(hoja, fila++, "Saldo sin desglose", desglose.SinDesglose);
            if (desglose.Nota is { } nota) Texto(hoja, fila++, nota);
            fila++;
            Subtitulo(hoja, fila++, "Impuestos y retenciones", GrisClaro);
            Texto(hoja, fila++, reporte.AlcanceFiscal, 32);
            Indicador(hoja, fila++, "IVA de ventas", grupo.IvaVentas);
            Indicador(hoja, fila++, "IVA de notas de crédito", grupo.IvaNotas);
            Indicador(hoja, fila++, "IVA por pagar estimado", grupo.IvaPorPagar, fondo: GrisClaro);
            Indicador(hoja, fila++, "Renta retenida en ítems", grupo.RentaRetenidaItems);
            Indicador(hoja, fila++, "Renta retenida según los DTE", grupo.RentaRetenidaDte);
            if (grupo.DteSinBase > 0 || grupo.DteSinIva > 0)
                Texto(hoja, fila++, $"Datos incompletos en DTE · Sin base de venta {grupo.DteSinBase} · Sin IVA verificable {grupo.DteSinIva}.", 30);
            fila++;
            Banda(hoja, fila++, "Clientes con más compras netas sin IVA");
            if (grupo.Clientes.Count == 0)
            {
                Texto(hoja, fila++, "Sin clientes con compras netas positivas y base verificable.");
            }
            else
            {
                hoja.Cell(fila, 1).Value = "Posición";
                hoja.Cell(fila, 2).Value = "Cliente";
                hoja.Cell(fila, 3).Value = "Ventas";
                hoja.Cell(fila, 4).Value = $"Compras sin IVA ({grupo.Moneda})";
                hoja.Cell(fila, 4).Style.Alignment.WrapText = true;
                hoja.Row(fila).Height = 18;
                hoja.Row(fila++).Style.Font.Bold = true;
                for (var i = 0; i < grupo.Clientes.Count; i++)
                {
                    var cliente = grupo.Clientes[i];
                    hoja.Cell(fila, 1).Value = i + 1;
                    hoja.Cell(fila, 2).Value = cliente.Nombre;
                    hoja.Cell(fila, 2).Style.Alignment.WrapText = true;
                    hoja.Cell(fila, 3).Value = cliente.Ventas;
                    Numerico(hoja.Cell(fila, 4), cliente.ComprasNetas);
                    if (i % 2 == 0) hoja.Range(fila, 1, fila, Columnas).Style.Fill.BackgroundColor = Claro;
                    hoja.Row(fila++).Height = Math.Max(16, 12 * ((cliente.Nombre.Length + 48) / 49));
                }
            }
            fila += 2;
        }

        using var archivo = new MemoryStream();
        libro.SaveAs(archivo);
        return archivo.ToArray();
    }

    private static void Fecha(IXLCell celda, DateOnly fecha)
    {
        celda.Value = fecha.ToDateTime(TimeOnly.MinValue);
        celda.Style.DateFormat.Format = "dd/mm/yyyy";
    }

    private static void Banda(IXLWorksheet hoja, int fila, string texto)
    {
        Texto(hoja, fila, texto, 18);
        var estilo = hoja.Range(fila, 1, fila, Columnas).Style;
        estilo.Fill.BackgroundColor = Azul;
        estilo.Font.FontColor = XLColor.White;
        estilo.Font.Bold = true;
        estilo.Font.FontSize = 10;
    }

    private static void Subtitulo(IXLWorksheet hoja, int fila, string texto, XLColor fondo)
    {
        Texto(hoja, fila, texto, 18);
        var estilo = hoja.Range(fila, 1, fila, Columnas).Style;
        estilo.Fill.BackgroundColor = fondo;
        estilo.Font.FontColor = Azul;
        estilo.Font.Bold = true;
        estilo.Font.FontSize = 10;
    }

    private static void Texto(IXLWorksheet hoja, int fila, string texto, double altura = 16)
    {
        var rango = hoja.Range(fila, 1, fila, Columnas).Merge();
        rango.FirstCell().Value = texto;
        rango.Style.Alignment.WrapText = true;
        hoja.Row(fila).Height = altura;
    }

    private static void Indicador(IXLWorksheet hoja, int fila, string etiqueta, decimal? valor, XLColor? fondo = null, bool entero = false)
    {
        hoja.Range(fila, 1, fila, 3).Merge().FirstCell().Value = etiqueta;
        var celda = hoja.Cell(fila, 4);
        if (valor is { } importe) Numerico(celda, importe, entero);
        else celda.Value = "No disponible";
        celda.Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Right;
        hoja.Row(fila).Height = 15;
        if (fondo is null) return;
        var estilo = hoja.Range(fila, 1, fila, Columnas).Style;
        estilo.Fill.BackgroundColor = fondo;
        estilo.Font.Bold = true;
    }

    private static void Numerico(IXLCell celda, decimal importe, bool entero = false)
    {
        celda.Value = importe;
        celda.Style.NumberFormat.Format = entero ? "#,##0" : FormatoImporte;
    }
}
