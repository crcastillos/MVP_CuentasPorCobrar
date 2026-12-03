namespace TributoSV.Domain.Payments;

public sealed record ReglaFormaCobro(
    string Codigo, string Nombre, string Banco, bool ReferenciaObligatoria,
    bool OtroMedioObligatorio = false, bool CuentaOrigenObligatoria = false);

public static class FormasCobro
{
    public const string NoAplica = "noAplica";
    public const string Opcional = "opcional";
    public const string Obligatorio = "obligatorio";

    public static IReadOnlyDictionary<string, ReglaFormaCobro> Oficiales { get; } =
        new ReglaFormaCobro[]
        {
            new("01", "Billetes y monedas", NoAplica, false),
            new("02", "Tarjeta Débito", Opcional, true),
            new("03", "Tarjeta Crédito", Opcional, true),
            new("04", "Cheque", Obligatorio, true),
            new("05", "Transferencia-Depósito Bancario", Obligatorio, true, false, true),
            new("08", "Dinero electrónico", Opcional, true),
            new("09", "Monedero electrónico", Opcional, true),
            new("11", "Bitcoin", NoAplica, true),
            new("12", "Otras Criptomonedas", NoAplica, true),
            new("13", "Cuentas por pagar del receptor", NoAplica, true),
            new("14", "Giro bancario", Obligatorio, true),
            new("99", "Otros (se debe indicar el medio de pago)", Opcional, false, true),
        }.ToDictionary(x => x.Codigo, StringComparer.Ordinal);
}
