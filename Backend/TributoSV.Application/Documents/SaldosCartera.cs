using System.Linq.Expressions;
using Microsoft.EntityFrameworkCore;
using TributoSV.Application.Common.Interfaces;
using TributoSV.Domain.Entities;
using TributoSV.Domain.Enums;
using TributoSV.Domain.Payments;

namespace TributoSV.Application.Documents;

/// <summary>Importes abiertos de una moneda y un ambiente; nunca se suman entre sí.</summary>
public sealed record TotalSaldoDto(string Moneda, string Ambiente, int Documentos, decimal SaldoPendiente,
    int DocumentosVencidos, decimal SaldoVencido);

/// <summary>Cantidad por estado de cobro. Vencido también cuenta como Pendiente o Parcial.</summary>
public sealed record ConteosCobroDto(int Todos, int Pendiente, int Parcial, int Vencido, int Pagado);

public sealed record ResumenCarteraDto(DateOnly FechaCorte, IReadOnlyList<TotalSaldoDto> Totales, ConteosCobroDto Conteos);

public sealed record CarteraClienteDto(DateOnly FechaCorte, IReadOnlyList<TotalSaldoDto> Totales);

/// <summary>Saldo de una venta, calculado en la base de datos.</summary>
public sealed class FilaSaldo
{
    public long Id { get; init; }
    public string Moneda { get; init; } = "USD";
    public string Ambiente { get; init; } = "00";
    public decimal Saldo { get; init; }
    public decimal Cobrado { get; init; }
    public bool Credito { get; init; }
    public DateOnly? Vencimiento { get; init; }
}

public sealed record GrupoSaldo(string Moneda, string Ambiente, bool ConSaldo, bool ConCobros, bool Vencido,
    int Cantidad, decimal Saldo);

/// <summary>
/// Única definición de saldo pendiente y estado de cobro para listado, resumen y ficha de cliente.
/// Saldo = total menos cobros vigentes, retención vigente y notas de crédito vigentes (ventas 01 y 03).
/// </summary>
public static class SaldosCartera
{
    public const string Pendiente = "PENDIENTE";
    public const string Parcial = "PARCIAL";
    public const string Vencido = "VENCIDO";
    public const string Pagado = "PAGADO";

    private static readonly TimeZoneInfo ZonaNegocio = TimeZoneInfo.FindSystemTimeZoneById("America/El_Salvador");

    public static DateOnly FechaCorte() => DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, ZonaNegocio));

    /// <summary>Devuelve el estado normalizado, null si no se filtra, o cadena vacía si no es válido.</summary>
    public static string? NormalizarEstado(string? valor)
    {
        if (string.IsNullOrWhiteSpace(valor)) return null;
        var estado = valor.Trim().ToUpperInvariant();
        return estado is Pendiente or Parcial or Vencido or Pagado ? estado : "";
    }

    public static IQueryable<FilaSaldo> Filas(IQueryable<Documento> documentos, IAppDbContext db) => documentos
        .Where(d => (d.TipoDte == "01" || d.TipoDte == "03") && (d.Estado == EstadoDocumento.Validado || d.Estado == EstadoDocumento.PendienteFiscal)
            && !db.Set<InvalidacionDocumento>().Any(i => i.EmpresaId == d.EmpresaId && i.DocumentoId == d.Id)
            && !db.Set<CoberturaFiscalDevolucion>().Any(c => c.EmpresaId == d.EmpresaId && c.DocumentoOriginalId == d.Id && c.Activa && c.Respaldo.Tipo == "invalidacion"))
        .Select(d => new FilaSaldo
        {
            Id = d.Id,
            Moneda = d.TipoMoneda ?? "USD",
            Ambiente = d.Ambiente,
            Cobrado = db.CobrosDocumentos.Where(c => c.DocumentoId == d.Id && c.AnuladoEn == null).Sum(c => c.Importe),
            Saldo = d.TotalPagar
                - db.CobrosDocumentos.Where(c => c.DocumentoId == d.Id && c.AnuladoEn == null).Sum(c => c.Importe)
                - db.RetencionesDocumentos.Where(r => r.DocumentoId == d.Id && r.Vigente).SelectMany(r => r.Items).Sum(i => i.Importe)
                - db.AplicacionesNotasCredito.Where(n => n.DocumentoId == d.Id && n.RetiradaEn == null).Sum(n => n.Importe)
                - db.Set<AjusteRetorno>().Where(a => a.DocumentoId == d.Id && a.Estado == "aplicado").Sum(a => a.Importe),
            Credito = d.CondicionPago != null && d.CondicionPago.Condicion == CondicionPago.Credito,
            Vencimiento = d.CondicionPago == null ? null : d.CondicionPago.FechaVencimiento,
        });

    public static Expression<Func<FilaSaldo, bool>> EnEstado(string estado, DateOnly corte) => estado switch
    {
        Pendiente => f => f.Saldo > 0m && f.Cobrado == 0m,
        Parcial => f => f.Saldo > 0m && f.Cobrado > 0m,
        Vencido => f => f.Saldo > 0m && f.Credito && f.Vencimiento < corte,
        Pagado => f => f.Saldo <= 0m,
        _ => throw new ArgumentOutOfRangeException(nameof(estado)),
    };

    public static IQueryable<Documento> Filtrar(IQueryable<Documento> documentos, IAppDbContext db, string estado, DateOnly corte)
    {
        var ids = Filas(documentos, db).Where(EnEstado(estado, corte)).Select(f => f.Id);
        return documentos.Where(d => ids.Contains(d.Id));
    }

    /// <summary>Una sola consulta agrupada de la que salen totales y conteos.</summary>
    public static async Task<List<GrupoSaldo>> AgruparAsync(IQueryable<FilaSaldo> filas, DateOnly corte, CancellationToken ct)
    {
        var grupos = await filas
            .Select(f => new
            {
                f.Moneda,
                f.Ambiente,
                ConSaldo = f.Saldo > 0m,
                ConCobros = f.Cobrado > 0m,
                Vencido = f.Saldo > 0m && f.Credito && f.Vencimiento != null && f.Vencimiento < corte,
                f.Saldo,
            })
            .GroupBy(f => new { f.Moneda, f.Ambiente, f.ConSaldo, f.ConCobros, f.Vencido })
            .Select(g => new { g.Key, Cantidad = g.Count(), Saldo = g.Sum(f => f.Saldo) })
            .ToListAsync(ct);
        return grupos.Select(g => new GrupoSaldo(g.Key.Moneda, g.Key.Ambiente, g.Key.ConSaldo, g.Key.ConCobros,
            g.Key.Vencido, g.Cantidad, g.Saldo)).ToList();
    }

    public static bool Coincide(GrupoSaldo grupo, string? estado) => estado switch
    {
        null => true,
        Pendiente => grupo.ConSaldo && !grupo.ConCobros,
        Parcial => grupo.ConSaldo && grupo.ConCobros,
        Vencido => grupo.Vencido,
        Pagado => !grupo.ConSaldo,
        _ => false,
    };

    /// <summary>Totales abiertos (saldo mayor que cero) de los grupos que cumplen el estado elegido.</summary>
    public static IReadOnlyList<TotalSaldoDto> Totales(IEnumerable<GrupoSaldo> grupos, string? estado = null) => grupos
        .Where(g => g.ConSaldo && Coincide(g, estado))
        .GroupBy(g => (g.Moneda, g.Ambiente))
        .OrderByDescending(g => g.Key.Ambiente, StringComparer.Ordinal).ThenBy(g => g.Key.Moneda, StringComparer.Ordinal)
        .Select(g => new TotalSaldoDto(g.Key.Moneda, g.Key.Ambiente, g.Sum(x => x.Cantidad), g.Sum(x => x.Saldo),
            g.Where(x => x.Vencido).Sum(x => x.Cantidad), g.Where(x => x.Vencido).Sum(x => x.Saldo)))
        .ToList();

    /// <summary>Los conteos ignoran el estado elegido para que cada filtro muestre cuántos tendría.</summary>
    public static ConteosCobroDto Contar(IReadOnlyCollection<GrupoSaldo> grupos, int todos)
    {
        int Cuantos(string estado) => grupos.Where(g => Coincide(g, estado)).Sum(g => g.Cantidad);
        return new(todos, Cuantos(Pendiente), Cuantos(Parcial), Cuantos(Vencido), Cuantos(Pagado));
    }
}
