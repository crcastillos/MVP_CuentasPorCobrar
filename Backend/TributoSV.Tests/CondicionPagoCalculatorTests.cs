using TributoSV.Domain.Payments;
using Xunit;

namespace TributoSV.Tests;

public class CondicionPagoCalculatorTests
{
    [Fact]
    public void CalculaVencimientoSumandoDiasALaEmision()
    {
        var emision = new DateOnly(2026, 11, 1);

        var vencimiento = CondicionPagoCalculator.CalcularVencimientoPorDias(emision, 30);

        Assert.Equal(new DateOnly(2026, 12, 1), vencimiento);
        Assert.Equal(30, CondicionPagoCalculator.CalcularDias(emision, vencimiento));
    }

    [Fact]
    public void CalculaDiasEntreFechas()
    {
        Assert.Equal(34, CondicionPagoCalculator.CalcularDias(
            new DateOnly(2026, 11, 2),
            new DateOnly(2026, 12, 6)));
    }

    [Fact]
    public void CalculaBisiestoYCambioDeAnio()
    {
        Assert.Equal(
            new DateOnly(2028, 2, 29),
            CondicionPagoCalculator.CalcularVencimientoPorDias(new DateOnly(2028, 2, 28), 1));

        Assert.Equal(
            new DateOnly(2027, 1, 1),
            CondicionPagoCalculator.CalcularVencimientoPorDias(new DateOnly(2026, 12, 31), 1));
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    [InlineData(36501)]
    public void RechazaDiasFueraDeRango(int dias)
    {
        Assert.NotNull(CondicionPagoCalculator.ValidarDias(dias));
        Assert.Throws<ArgumentOutOfRangeException>(() =>
            CondicionPagoCalculator.CalcularVencimientoPorDias(new DateOnly(2026, 11, 1), dias));
    }

    [Fact]
    public void AceptaDiasPositivosHastaElMaximo()
    {
        Assert.Null(CondicionPagoCalculator.ValidarDias(1));
        Assert.Null(CondicionPagoCalculator.ValidarDias(CondicionPagoCalculator.MaxDiasCredito));
    }

    [Fact]
    public void ExigeVencimientoPosteriorALaEmision()
    {
        var emision = new DateOnly(2026, 11, 1);

        Assert.NotNull(CondicionPagoCalculator.ValidarFechaVencimiento(emision, emision));
        Assert.NotNull(CondicionPagoCalculator.ValidarFechaVencimiento(emision, new DateOnly(2026, 10, 31)));
        Assert.Null(CondicionPagoCalculator.ValidarFechaVencimiento(emision, new DateOnly(2026, 11, 2)));
    }

    [Fact]
    public void PermiteFechasHistoricasPosterioresALaEmision()
    {
        Assert.Null(CondicionPagoCalculator.ValidarFechaVencimiento(
            new DateOnly(2020, 1, 1),
            new DateOnly(2020, 1, 31)));
    }

    [Fact]
    public void DetectaDomingoYCalculaAlternativas()
    {
        var domingo = new DateOnly(2026, 12, 6);

        Assert.True(CondicionPagoCalculator.EsDomingo(domingo));
        Assert.False(CondicionPagoCalculator.EsDomingo(domingo.AddDays(1)));
        Assert.Equal(new DateOnly(2026, 12, 4), CondicionPagoCalculator.ViernesAnterior(domingo));
        Assert.Equal(new DateOnly(2026, 12, 7), CondicionPagoCalculator.LunesSiguiente(domingo));
    }
}
