namespace TributoSV.Domain.Payments;

/// <summary>
/// Reglas puras de la condición de pago: días de crédito, fecha de vencimiento y domingos.
/// No dependen de EF Core ni del frontend; el backend las usa como fuente de verdad.
/// </summary>
public static class CondicionPagoCalculator
{
    public const int MaxDiasCredito = 36500;

    public static string? ValidarDias(int dias)
    {
        if (dias <= 0) return "Los días de crédito deben ser un número entero positivo.";
        if (dias > MaxDiasCredito) return $"Los días de crédito no pueden superar {MaxDiasCredito}.";
        return null;
    }

    public static string? ValidarFechaVencimiento(DateOnly fechaEmision, DateOnly fechaVencimiento)
        => fechaVencimiento <= fechaEmision
            ? "La fecha de vencimiento debe ser posterior a la fecha de emisión."
            : null;

    public static DateOnly CalcularVencimientoPorDias(DateOnly fechaEmision, int dias)
    {
        if (ValidarDias(dias) is { } error)
        {
            throw new ArgumentOutOfRangeException(nameof(dias), error);
        }

        try
        {
            return fechaEmision.AddDays(dias);
        }
        catch (ArgumentOutOfRangeException)
        {
            throw new ArgumentOutOfRangeException(nameof(dias), "La cantidad de días de crédito produce una fecha fuera de rango.");
        }
    }

    public static int CalcularDias(DateOnly fechaEmision, DateOnly fechaVencimiento)
        => fechaVencimiento.DayNumber - fechaEmision.DayNumber;

    public static bool EsDomingo(DateOnly fecha) => fecha.DayOfWeek == DayOfWeek.Sunday;

    public static DateOnly ViernesAnterior(DateOnly domingo) => domingo.AddDays(-2);

    public static DateOnly LunesSiguiente(DateOnly domingo) => domingo.AddDays(1);
}
