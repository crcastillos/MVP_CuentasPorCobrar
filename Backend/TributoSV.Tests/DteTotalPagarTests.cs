using System.Text.Json;
using TributoSV.Application.Documents;
using Xunit;

namespace TributoSV.Tests;

public class DteTotalPagarTests
{
    [Theory]
    [InlineData("0", true)]
    [InlineData("70368744177664.01", true)]
    [InlineData("9999999999999999.99", true)]
    [InlineData("10000000000000000", false)]
    [InlineData("-0.01", false)]
    [InlineData("1.001", false)]
    [InlineData("1.000", true)]
    [InlineData("1e-2", true)]
    [InlineData("1e-3", false)]
    [InlineData("1e1000", false)]
    public void ValidaLiteralSinRedondear(string total, bool valido)
    {
        using var json = JsonDocument.Parse($$$"""
        {"identificacion":{"version":2,"ambiente":"01","tipoDte":"01","numeroControl":"x","codigoGeneracion":"x","fecEmi":"2026-01-01","horEmi":"00:00:00"},
         "emisor":{"nombre":"E"},"receptor":{"nombre":"R"},
         "cuerpoDocumento":[{"descripcion":"X","cantidad":1,"precioUni":1}],
         "resumen":{"totalLetras":"X","totalPagar":{{{total}}},"montoTotalOperacion":1}}
        """);
        Assert.Equal(valido, DteValidation.Validar(json.RootElement).Count == 0);
    }
}
