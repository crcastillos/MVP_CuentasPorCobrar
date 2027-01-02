using TributoSV.Domain.Entities;

namespace TributoSV.Infrastructure.Persistence;

/// <summary>Proyección traducible a SQL del saldo físico restante de una posición.</summary>
public sealed class SaldoOrigenInventario
{
    public LineaIngresoInventario Linea { get; init; } = null!;
    public decimal Fisico { get; init; }
}

public static class SaldosOrigenInventario
{
    public static IQueryable<SaldoOrigenInventario> ConSaldoCalculado(this IQueryable<LineaIngresoInventario> origenes) =>
        origenes.Select(x => new SaldoOrigenInventario { Linea = x, Fisico =
            x.Cantidad - x.SalidasInternas.Sum(s => s.Cantidad) - x.DescargosVenta.Sum(s => s.Cantidad)
            - x.OperacionesInventario.Where(l => l.Operacion.Tipo != "inverso").Sum(l => l.Cantidad)
            + x.OperacionesInventario.Where(l => l.Operacion.Tipo == "inverso" && !l.EsContrapartidaDerivada).Sum(l => l.Cantidad)
            - x.OperacionesInventario.Where(l => l.Operacion.Tipo == "inverso" && l.EsContrapartidaDerivada).Sum(l => l.Cantidad) });
}
