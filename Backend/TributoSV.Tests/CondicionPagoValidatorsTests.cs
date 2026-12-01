using System.Text.Json;
using TributoSV.Application.Documents;
using Xunit;

namespace TributoSV.Tests;

public class CondicionPagoValidatorsTests
{
    private const string DocumentoVacio = "{}";

    private static JsonElement Documento()
    {
        using var document = JsonDocument.Parse(DocumentoVacio);
        return document.RootElement.Clone();
    }

    [Fact]
    public void ContadoEsValidoSinFechas()
    {
        var request = new CrearDocumentoRequest("CONTADO", null, null, null, Documento());

        var result = new CrearDocumentoRequestValidator().Validate(request);

        Assert.True(result.IsValid);
    }

    [Fact]
    public void CreditoPorDiasEsValido()
    {
        var request = new CrearDocumentoRequest("CREDITO", "DIAS", 30, null, Documento());

        var result = new CrearDocumentoRequestValidator().Validate(request);

        Assert.True(result.IsValid);
    }

    [Fact]
    public void CreditoPorFechaEsValido()
    {
        var request = new CrearDocumentoRequest("CREDITO", "FECHA", null, new DateOnly(2026, 12, 15), Documento());

        var result = new CrearDocumentoRequestValidator().Validate(request);

        Assert.True(result.IsValid);
    }

    [Fact]
    public void CondicionEsObligatoria()
    {
        var request = new CrearDocumentoRequest(null, null, null, null, Documento());

        var result = new CrearDocumentoRequestValidator().Validate(request);

        Assert.False(result.IsValid);
        Assert.Contains(result.Errors, error => error.PropertyName == nameof(CrearDocumentoRequest.CondicionPago));
    }

    [Fact]
    public void CondicionDebeSerContadoOCredito()
    {
        var request = new CrearDocumentoRequest("OTRO", null, null, null, Documento());

        var result = new CrearDocumentoRequestValidator().Validate(request);

        Assert.False(result.IsValid);
    }

    [Fact]
    public void CreditoExigeModalidad()
    {
        var request = new AsignarCondicionPagoRequest("CREDITO", null, null, null);

        var result = new AsignarCondicionPagoRequestValidator().Validate(request);

        Assert.False(result.IsValid);
    }

    [Fact]
    public void CreditoPorDiasRechazaCeroYNegativos()
    {
        foreach (var dias in new[] { 0, -3 })
        {
            var request = new AsignarCondicionPagoRequest("CREDITO", "DIAS", dias, null);
            var result = new AsignarCondicionPagoRequestValidator().Validate(request);

            Assert.False(result.IsValid);
        }
    }

    [Fact]
    public void ContadoNoAdmiteDiasNiFecha()
    {
        var conDias = new AsignarCondicionPagoRequest("CONTADO", null, 30, null);
        var conFecha = new AsignarCondicionPagoRequest("CONTADO", "FECHA", null, new DateOnly(2026, 12, 1));

        Assert.False(new AsignarCondicionPagoRequestValidator().Validate(conDias).IsValid);
        Assert.False(new AsignarCondicionPagoRequestValidator().Validate(conFecha).IsValid);
    }

    [Fact]
    public void ActualizarVencimientoExigeFecha()
    {
        var result = new ActualizarVencimientoRequestValidator().Validate(new ActualizarVencimientoRequest(null));

        Assert.False(result.IsValid);
    }

    [Fact]
    public void DocumentoDebeSerObjetoJson()
    {
        using var array = JsonDocument.Parse("[]");
        var request = new CrearDocumentoRequest("CONTADO", null, null, null, array.RootElement.Clone());

        var result = new CrearDocumentoRequestValidator().Validate(request);

        Assert.False(result.IsValid);
    }
}
