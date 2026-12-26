using System.Globalization;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TributoSV.Domain.Entities;
using TributoSV.Domain.Exceptions;

namespace TributoSV.Api.Controllers;

public sealed partial class ComprasController
{
    private IQueryable<PagoProveedor> PagosProveedor(long empresa) => db.Set<PagoProveedor>()
        .Where(p => p.EmpresaId == empresa).Include(p => p.Proveedor).Include(p => p.FormaPago)
        .Include(p => p.InstitucionBancaria).Include(p => p.Aplicaciones).ThenInclude(a => a.Cuenta).ThenInclude(c => c.Compra);

    private static decimal LeerImporteProveedor(string? valor, string campo)
    {
        if (valor is null || valor.Length > 20 || !decimal.TryParse(valor, NumberStyles.AllowDecimalPoint,
            CultureInfo.InvariantCulture, out var importe) || importe <= 0 || importe >= 10000000000000000m ||
            importe.Scale > 2 || valor.Any(c => !char.IsAsciiDigit(c) && c != '.'))
            throw Error(campo, "Ingresa un importe positivo con hasta dos decimales.");
        return importe;
    }

    private static ConflictException PagoDesactualizado() => new(
        "Cambió el pago o una factura. Revisa los datos actuales antes de guardar.", "CXP_PAGO_REVISION_CAMBIO");

    private static object CapturaPago(PagoProveedor p) => new
    {
        p.Id, p.ProveedorId, proveedorNombre = p.Proveedor?.Nombre, p.Moneda,
        importe = ImporteCxP(p.Importe),
        aplicado = ImporteCxP(p.AnuladoEnUtc.HasValue ? 0 : p.Aplicaciones.Sum(a => a.Importe)),
        porAplicar = ImporteCxP(p.AnuladoEnUtc.HasValue ? 0 : p.Importe - p.Aplicaciones.Sum(a => a.Importe)),
        estado = p.AnuladoEnUtc.HasValue ? "anulado" : "vigente",
        p.Revision, p.FechaPago, fechaHora = p.FechaHoraUtc is DateTime utc && p.ZonaHoraria is string zona
            ? TimeZoneInfo.ConvertTime(new DateTimeOffset(utc), TimeZoneInfo.FindSystemTimeZoneById(zona))
                .ToString("yyyy-MM-dd'T'HH:mm:sszzz", CultureInfo.InvariantCulture) : null,
        p.ZonaHoraria, p.FormaPagoId,
        formaPago = p.FormaPago?.Nombre, p.InstitucionBancariaId, banco = p.InstitucionBancaria?.Nombre,
        p.CuentaOrigen, p.Referencia, p.Evidencia, p.IdentificadorMovimiento, p.ComentarioReferenciaCompartida,
        p.OtroMedio, p.Comentario, p.AnuladoEnUtc,
        aplicaciones = p.Aplicaciones.OrderBy(a => a.CompraId).Select(a => new
        {
            a.CompraId, importe = ImporteCxP(a.Importe), numeroDocumento = a.Cuenta.Compra.NumeroControl,
            a.Cuenta.Revision, revisionCompra = a.Cuenta.Compra.RevisionEdicion,
        }),
    };

    private static string SerializarPago(PagoProveedor pago) => JsonSerializer.Serialize(CapturaPago(pago), JsonSerializerOptions.Web);

    private sealed record EventoPagoVisible(long PagoId, long Id, string Accion, string Autor,
        DateTime FechaUtc, string? Motivo, JsonElement? Antes, JsonElement Despues);

    private async Task<ILookup<long, EventoPagoVisible>> HistorialPagos(long empresa, long[] pagos, CancellationToken ct)
    {
        var filas = await (from e in db.Set<EventoPagoProveedor>().AsNoTracking()
            join u in db.Users on e.ActorId equals u.Id
            where e.EmpresaId == empresa && pagos.Contains(e.PagoId)
            orderby e.Id descending
            select new { e.PagoId, e.Id, e.Accion, Autor = u.NombreCompleto ?? u.Email ?? e.ActorId,
                e.FechaUtc, e.Motivo, e.Antes, e.Despues }).ToArrayAsync(ct);
        return filas.Select(e => new EventoPagoVisible(e.PagoId, e.Id, e.Accion, e.Autor, e.FechaUtc, e.Motivo,
            e.Antes is null ? null : JsonSerializer.Deserialize<JsonElement>(e.Antes), JsonSerializer.Deserialize<JsonElement>(e.Despues)))
            .ToLookup(e => e.PagoId);
    }

    private static object DetallePago(PagoProveedor p, IEnumerable<EventoPagoVisible> historial) =>
        ConHistorialPago(SerializarPago(p), historial);

    private static object ConHistorialPago(string captura, IEnumerable<EventoPagoVisible> historial)
    {
        var detalle = JsonSerializer.Deserialize<Dictionary<string, JsonElement>>(captura)!;
        detalle["historial"] = JsonSerializer.SerializeToElement(historial, JsonSerializerOptions.Web);
        return detalle;
    }

    private async Task<object> DetallePagoAsync(PagoProveedor pago, CancellationToken ct) =>
        DetallePago(pago, (await HistorialPagos(pago.EmpresaId, [pago.Id], ct))[pago.Id]);

    private async Task<IActionResult?> ReintentoPago(long empresa, Guid clave, string actor, string huella, CancellationToken ct)
    {
        var evento = await db.Set<EventoPagoProveedor>().AsNoTracking()
            .SingleOrDefaultAsync(e => e.EmpresaId == empresa && e.Clave == clave, ct);
        if (evento is null) return null;
        if (evento.ActorId != actor || evento.Huella != huella) throw PagoDesactualizado();
        var historial = await HistorialPagos(empresa, [evento.PagoId], ct);
        return Ok(ConHistorialPago(evento.Despues, historial[evento.PagoId].Where(e => e.Id <= evento.Id)));
    }

    private void RegistrarEventoPago(PagoProveedor pago, Guid clave, string huella, string actor, string accion, string? motivo, string? antes) =>
        db.Add(new EventoPagoProveedor { EmpresaId = pago.EmpresaId, PagoId = pago.Id, Clave = clave, Huella = huella,
            ActorId = actor, Accion = accion, FechaUtc = DateTime.UtcNow, Motivo = motivo, Antes = antes, Despues = SerializarPago(pago) });
}
