using System.Text.Json;
using FluentValidation;
using TributoSV.Application.Documents;
using TributoSV.Domain.Payments;
using Xunit;

namespace TributoSV.Tests;

public sealed class ReglasFinancierasTests
{
    [Theory]
    [InlineData("03", """{"ventaGravada":80}""", "80", "8")]
    [InlineData("01", """{"ventaGravada":90.40,"ivaItem":10.40}""", "80", "8")]
    [InlineData("03", """{"ventaGravada":79.94999999}""", "79.94999999", "7.99")]
    [InlineData("03", """{"ventaGravada":79.95}""", "79.95", "8")]
    public void ConservaLaBaseOriginalYSoloRedondeaLaRetencion(string tipo, string json, string esperado, string importe)
    {
        using var item = JsonDocument.Parse(json);
        var resultado = ReglasFinancieras.BaseRetencion(tipo, item.RootElement);
        Assert.Equal(decimal.Parse(esperado, System.Globalization.CultureInfo.InvariantCulture), resultado);
        Assert.Equal(decimal.Parse(importe, System.Globalization.CultureInfo.InvariantCulture),
            ReglasFinancieras.CalcularRetencion(resultado!.Value));
    }

    [Theory]
    [InlineData("""{"ventaGravada":90.40}""")]
    [InlineData("""{"ventaGravada":90.40,"ivaItem":"10.40"}""")]
    [InlineData("""{"ventaGravada":90.40,"ivaItem":95}""")]
    [InlineData("""{"ventaGravada":0,"ivaItem":0}""")]
    public void ExcluyeFacturasConIvaNoVerificable(string json)
    {
        using var item = JsonDocument.Parse(json);
        Assert.Null(ReglasFinancieras.BaseRetencion("01", item.RootElement));
    }

    [Fact]
    public void NoDescuentaLaRetencionFiscalDosVeces()
        => Assert.Equal(162.31m, ReglasFinancieras.Saldo(267.31m, 100m, 5m, 0));

    [Fact]
    public void ValidaElDesfaseDeUnaHoraAmbigua()
    {
        var temprano = ReglasFinancieras.FechaEfectiva("2026-11-01T01:30:00-04:00", "America/New_York");
        var tarde = ReglasFinancieras.FechaEfectiva("2026-11-01T01:30:00-05:00", "America/New_York");
        Assert.Equal(TimeSpan.FromHours(1), tarde - temprano);
        Assert.Throws<ValidationException>(() =>
            ReglasFinancieras.FechaEfectiva("2026-03-08T02:30:00-05:00", "America/New_York"));
        Assert.Throws<ValidationException>(() =>
            ReglasFinancieras.FechaEfectiva("2026-11-01T01:30:00", "America/New_York"));
        Assert.Throws<ValidationException>(() =>
            ReglasFinancieras.FechaEfectiva("2026-11-01T01:30:00-05:00", "Eastern Standard Time"));
    }

    [Fact]
    public void ConservaLaMatrizCat017()
    {
        Assert.Equal(12, FormasCobro.Oficiales.Count);
        Assert.Equal(FormasCobro.NoAplica, FormasCobro.Oficiales["01"].Banco);
        Assert.Equal(FormasCobro.Obligatorio, FormasCobro.Oficiales["05"].Banco);
        Assert.True(FormasCobro.Oficiales["05"].ReferenciaObligatoria);
        Assert.True(FormasCobro.Oficiales["99"].OtroMedioObligatorio);
    }
}
