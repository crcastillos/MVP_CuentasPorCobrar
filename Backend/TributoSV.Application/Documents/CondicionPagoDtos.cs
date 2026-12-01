using System.Text.Json;

namespace TributoSV.Application.Documents;

/// <summary>Modalidades para establecer la fecha de vencimiento.</summary>
public static class ModalidadesVencimiento
{
    public const string Dias = "DIAS";
    public const string Fecha = "FECHA";

    public static bool EsValida(string? modalidad)
        => string.Equals(modalidad, Dias, StringComparison.OrdinalIgnoreCase)
           || string.Equals(modalidad, Fecha, StringComparison.OrdinalIgnoreCase);
}

/// <summary>Contrato de entrada para crear un documento con su condición de pago.</summary>
public sealed record CrearDocumentoRequest(
    string? CondicionPago,
    string? Modalidad,
    int? DiasCredito,
    DateOnly? FechaVencimiento,
    JsonElement Documento) : ICondicionPagoRequest;

/// <summary>Contrato de entrada para asignar la condición inicial a un documento histórico.</summary>
public sealed record AsignarCondicionPagoRequest(
    string? CondicionPago,
    string? Modalidad,
    int? DiasCredito,
    DateOnly? FechaVencimiento) : ICondicionPagoRequest;

/// <summary>Contrato de entrada para modificar únicamente el vencimiento de un documento al crédito.</summary>
public sealed record ActualizarVencimientoRequest(DateOnly? FechaVencimiento);

/// <summary>Condición de pago registrada; los días se calculan y no se almacenan.</summary>
public sealed record CondicionPagoDto(
    long DocumentoId,
    string CondicionPago,
    DateOnly FechaEmision,
    DateOnly? FechaVencimiento,
    int? DiasCredito,
    DateTime CreatedAt,
    DateTime UpdatedAt);

/// <summary>Base común de las solicitudes que transportan una condición de pago.</summary>
public interface ICondicionPagoRequest
{
    string? CondicionPago { get; }
    string? Modalidad { get; }
    int? DiasCredito { get; }
    DateOnly? FechaVencimiento { get; }
}
