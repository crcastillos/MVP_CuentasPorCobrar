using System.Data;
using System.Security.Cryptography;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using TributoSV.Domain.Exceptions;

namespace TributoSV.Application.Documents;

public sealed record ReporteCobroDto(long Id, DateTime FechaUtc, short DesfaseMinutos, string Forma, string? Banco,
    string? Referencia, string? OtroMedio, string? Comentario, decimal Importe, bool Anulado);

public sealed record ReporteVentaDto(string NumeroControl, string TipoDte, string Emisor, string Cliente,
    DateOnly FechaEmision, DateOnly FechaCorte, ResumenFinancieroDto Resumen, IReadOnlyList<ReporteCobroDto> Cobros,
    string Version = "")
{
    public string Condicion => Resumen.CondicionPago switch
    {
        "CONTADO" => "Contado",
        "CREDITO" => "Crédito",
        _ => "Sin asignar",
    };

    public string Estado => (Resumen.Estado switch
    {
        "LIQUIDADO" => "Liquidada",
        "PARCIAL" => "Parcialmente pagada",
        _ => "Pendiente",
    }) + (Resumen.Vencido ? " · Vencida" : "");
}

public sealed partial class CuentasPorCobrarService
{
    public async Task<ReporteVentaDto> ReporteVentaAsync(long id, string usuario, CancellationToken ct)
    {
        // La identidad, los importes y los cobros se leen en la misma instantánea.
        await using var transaccion = await _db.IniciarTransaccionAsync(ct, IsolationLevel.RepeatableRead);
        var venta = await _db.Documentos.AsNoTracking()
            .Where(d => d.Id == id && d.UsuarioId == usuario && (d.TipoDte == "01" || d.TipoDte == "03"))
            .Select(d => new { d.NumeroControl, d.TipoDte, d.FechaEmision, Emisor = d.Emisor.Nombre, Cliente = d.Receptor.Nombre })
            .SingleOrDefaultAsync(ct) ?? throw new NotFoundException("Venta no encontrada.");
        var resumen = await ResumenAsync(id, usuario, ct);
        var cobros = await _db.CobrosDocumentos.AsNoTracking().Where(c => c.DocumentoId == id)
            .OrderByDescending(c => c.FechaUtc).ThenByDescending(c => c.Id)
            .Select(c => new ReporteCobroDto(c.Id, c.FechaUtc, c.DesfaseMinutos, c.FormaPago.Nombre,
                c.InstitucionBancaria == null ? null : c.InstitucionBancaria.Nombre, c.Referencia,
                c.OtroMedio, c.Comentario, c.Importe, c.AnuladoEn != null))
            .ToListAsync(ct);
        var fechaCorte = DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, ZonaNegocio));
        await transaccion.CommitAsync(ct);
        var reporte = new ReporteVentaDto(venta.NumeroControl, venta.TipoDte, venta.Emisor, venta.Cliente,
            venta.FechaEmision, fechaCorte, resumen, cobros);
        return reporte with { Version = Convert.ToHexString(SHA256.HashData(JsonSerializer.SerializeToUtf8Bytes(reporte, Json))) };
    }
}
