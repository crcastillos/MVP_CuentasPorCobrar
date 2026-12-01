namespace TributoSV.Domain.Enums;

/// <summary>Condición de pago administrativa asignada a un documento de venta.</summary>
/// <remarks>
/// Es un valor estructural del sistema: no se mantiene mediante un catálogo editable.
/// Se persiste como texto (CONTADO/CREDITO) y se protege con una restricción CHECK.
/// </remarks>
public enum CondicionPago
{
    Contado = 1,
    Credito = 2,
}

/// <summary>Códigos estables usados en la API y en la base de datos.</summary>
public static class CondicionPagoCodigos
{
    public const string Contado = "CONTADO";
    public const string Credito = "CREDITO";

    public static string ToCodigo(this CondicionPago condicion) => condicion switch
    {
        CondicionPago.Contado => Contado,
        CondicionPago.Credito => Credito,
        _ => throw new ArgumentOutOfRangeException(nameof(condicion), condicion, "Condición de pago no soportada."),
    };

    public static bool TryParse(string? value, out CondicionPago condicion)
    {
        switch (value?.Trim().ToUpperInvariant())
        {
            case Contado:
                condicion = CondicionPago.Contado;
                return true;
            case Credito:
                condicion = CondicionPago.Credito;
                return true;
            default:
                condicion = default;
                return false;
        }
    }
}
