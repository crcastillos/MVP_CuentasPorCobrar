using TributoSV.Application.Documents;
using Xunit;

namespace TributoSV.Tests;

public sealed class SaldosCarteraTests
{
    private static readonly DateOnly Corte = new(2026, 6, 15);

    private static FilaSaldo Fila(decimal saldo, decimal cobrado = 0m, bool credito = true, int dias = 10) => new()
    {
        Saldo = saldo, Cobrado = cobrado, Credito = credito, Vencimiento = credito ? Corte.AddDays(dias) : null,
    };

    private static string[] Estados(FilaSaldo fila) => new[] { "PENDIENTE", "PARCIAL", "VENCIDO", "PAGADO" }
        .Where(estado => SaldosCartera.EnEstado(estado, Corte).Compile()(fila)).ToArray();

    [Fact]
    public void ClasificaPendienteParcialVencidoYPagado()
    {
        Assert.Equal(["PENDIENTE"], Estados(Fila(100m)));
        Assert.Equal(["PARCIAL"], Estados(Fila(60m, 40m)));
        Assert.Equal(["PENDIENTE", "VENCIDO"], Estados(Fila(100m, dias: -1)));
        Assert.Equal(["PARCIAL", "VENCIDO"], Estados(Fila(60m, 40m, dias: -1)));
        Assert.Equal(["PAGADO"], Estados(Fila(0m, 100m, dias: -1)));
        Assert.Equal(["PAGADO"], Estados(Fila(-5m)));
    }

    [Fact]
    public void NoVenceElMismoDiaNiSinCredito()
    {
        Assert.Equal(["PENDIENTE"], Estados(Fila(100m, dias: 0)));
        Assert.Equal(["PENDIENTE"], Estados(Fila(100m, credito: false)));
    }

    [Theory]
    [InlineData(null, null)]
    [InlineData(" ", null)]
    [InlineData("vencido", "VENCIDO")]
    [InlineData(" Pagado ", "PAGADO")]
    [InlineData("LIQUIDADO", "")]
    [InlineData("otro", "")]
    public void NormalizaElParametroDeEstado(string? entrada, string? esperado)
        => Assert.Equal(esperado, SaldosCartera.NormalizarEstado(entrada));

    private static readonly GrupoSaldo[] Grupos =
    [
        new("USD", "01", true, false, false, 2, 200m),
        new("USD", "01", true, true, true, 1, 50m),
        new("USD", "01", false, true, false, 4, 0m),
        new("USD", "00", true, false, true, 1, 10m),
    ];

    [Fact]
    public void TotalizaSoloLoAbiertoSinMezclarAmbientes()
    {
        var totales = SaldosCartera.Totales(Grupos);
        Assert.Equal(new TotalSaldoDto("USD", "01", 3, 250m, 1, 50m), totales[0]);
        Assert.Equal(new TotalSaldoDto("USD", "00", 1, 10m, 1, 10m), totales[1]);
    }

    [Fact]
    public void ElResumenSigueElEstadoElegidoYLosConteosNo()
    {
        var parciales = Assert.Single(SaldosCartera.Totales(Grupos, "PARCIAL"));
        Assert.Equal(50m, parciales.SaldoPendiente);
        Assert.Empty(SaldosCartera.Totales(Grupos, "PAGADO"));
        Assert.Equal(new ConteosCobroDto(9, 3, 1, 2, 4), SaldosCartera.Contar(Grupos, 9));
    }
}
