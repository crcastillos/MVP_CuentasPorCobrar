using System.Text.Json;
using FluentValidation;
using TributoSV.Domain.Enums;
using TributoSV.Domain.Payments;

namespace TributoSV.Application.Documents;

/// <summary>Reglas de forma comunes a las solicitudes que transportan una condición de pago.</summary>
public abstract class CondicionPagoRequestValidatorBase<T> : AbstractValidator<T>
    where T : ICondicionPagoRequest
{
    protected CondicionPagoRequestValidatorBase()
    {
        RuleFor(x => x.CondicionPago)
            .NotEmpty().WithMessage("Debe seleccionar una condición de pago.")
            .Must(EsCondicionValida).WithMessage("La condición de pago debe ser CONTADO o CREDITO.");

        When(EsCredito, () =>
        {
            RuleFor(x => x.Modalidad)
                .NotEmpty().WithMessage("Para el crédito debe indicar la modalidad DIAS o FECHA.")
                .Must(ModalidadesVencimiento.EsValida)
                .WithMessage("La modalidad debe ser DIAS o FECHA.");

            When(x => string.Equals(x.Modalidad, ModalidadesVencimiento.Dias, StringComparison.OrdinalIgnoreCase), () =>
            {
                RuleFor(x => x.DiasCredito)
                    .NotNull().WithMessage("Ingrese la cantidad de días de crédito.")
                    .GreaterThan(0).WithMessage("Los días de crédito deben ser mayores que cero.")
                    .LessThanOrEqualTo(CondicionPagoCalculator.MaxDiasCredito)
                    .WithMessage($"Los días de crédito no pueden superar {CondicionPagoCalculator.MaxDiasCredito}.");

                RuleFor(x => x.FechaVencimiento)
                    .Null().WithMessage("No envíe una fecha de vencimiento cuando utilice días de crédito.");
            });

            When(x => string.Equals(x.Modalidad, ModalidadesVencimiento.Fecha, StringComparison.OrdinalIgnoreCase), () =>
            {
                RuleFor(x => x.FechaVencimiento)
                    .NotNull().WithMessage("Seleccione la fecha de vencimiento.");

                RuleFor(x => x.DiasCredito)
                    .Null().WithMessage("No envíe días de crédito cuando utilice una fecha de vencimiento.");
            });
        });

        When(EsContado, () =>
        {
            RuleFor(x => x.Modalidad)
                .Null().WithMessage("El pago de contado no admite modalidad de vencimiento.");
            RuleFor(x => x.DiasCredito)
                .Null().WithMessage("El pago de contado no admite días de crédito.");
            RuleFor(x => x.FechaVencimiento)
                .Null().WithMessage("El pago de contado no admite fecha de vencimiento.");
        });
    }

    private static bool EsCondicionValida(string? value) => CondicionPagoCodigos.TryParse(value, out _);

    private static bool EsCredito(T request)
        => CondicionPagoCodigos.TryParse(request.CondicionPago, out var condicion)
           && condicion == CondicionPago.Credito;

    private static bool EsContado(T request)
        => CondicionPagoCodigos.TryParse(request.CondicionPago, out var condicion)
           && condicion == CondicionPago.Contado;
}

public sealed class CrearDocumentoRequestValidator : CondicionPagoRequestValidatorBase<CrearDocumentoRequest>
{
    public CrearDocumentoRequestValidator()
    {
        RuleFor(x => x.Documento)
            .Must(documento => documento.ValueKind == JsonValueKind.Object)
            .WithMessage("El documento es obligatorio y debe ser un objeto JSON.");
    }
}

public sealed class AsignarCondicionPagoRequestValidator : CondicionPagoRequestValidatorBase<AsignarCondicionPagoRequest>;

public sealed class ActualizarVencimientoRequestValidator : AbstractValidator<ActualizarVencimientoRequest>
{
    public ActualizarVencimientoRequestValidator()
    {
        RuleFor(x => x.FechaVencimiento)
            .NotNull().WithMessage("Seleccione la nueva fecha de vencimiento.");
    }
}
