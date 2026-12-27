using System.Globalization;
using System.Text.Json;
using FluentValidation;
using Microsoft.EntityFrameworkCore;
using TributoSV.Domain.Entities;
using TributoSV.Domain.Exceptions;

namespace TributoSV.Application.Documents;

public sealed partial class CuentasPorCobrarService
{
    private async Task<AnticipoResumenDto?> ResumenAnticipoAsync(long id, decimal saldo, CancellationToken ct)
    {
        if (_db.EmpresaCarteraId is not { } empresa) return null;
        var venta = await _db.Set<VentaPresupuesto>().AsNoTracking().SingleOrDefaultAsync(v => v.EmpresaId == empresa && v.DocumentoId == id, ct);
        if (venta is null) return null;
        var anticipo = await _db.Set<AnticipoPresupuesto>().AsNoTracking().SingleOrDefaultAsync(a => a.EmpresaId == empresa && a.GrupoVersion == venta.GrupoVersion, ct);
        if (anticipo is null) return null;
        var cobro = await _db.CobrosDocumentos.AsNoTracking().SingleOrDefaultAsync(c => c.AnticipoId == anticipo.Id, ct);
        var presupuesto = await _db.Presupuestos.AsNoTracking().SingleAsync(p => p.EmpresaId == empresa && p.Id == venta.PresupuestoId, ct);
        var posibles = await _db.CobrosDocumentos.AnyAsync(c => c.DocumentoId == id && c.AnuladoEn == null && c.AnticipoId == null &&
            (c.Importe == anticipo.Importe || (c.Referencia != null && c.Referencia == anticipo.Referencia)), ct);
        var corregido = cobro is null && await CorreccionPendienteAsync(id, anticipo.Id, ct);
        var estado = anticipo.PresupuestoId != venta.PresupuestoId || anticipo.ClienteId != presupuesto.ClienteId ? "por_conciliar"
            : cobro is not null && cobro.DocumentoId != id ? "por_conciliar"
            : cobro is not null && cobro.AnuladoEn is null ? "aplicado"
            : posibles || corregido ? "por_conciliar"
            : anticipo.Importe > saldo ? "saldo_insuficiente" : "disponible";
        return new(anticipo.Id, anticipo.Revision, estado, anticipo.Importe.ToString("0.00", CultureInfo.InvariantCulture),
            anticipo.FechaPago, anticipo.Referencia, estado is "por_conciliar" ? "Revisa el origen o vínculo del anticipo." : null, cobro?.Id);
    }

    private async Task<bool> CorreccionPendienteAsync(long documentoId, long anticipoId, CancellationToken ct)
    {
        var eventos = await _db.AuditoriasFinancieras.AsNoTracking()
            .Where(a => a.DocumentoId == documentoId && a.Operacion == "corregirAnticipoHistorico" && a.AntesJson != null)
            .Select(a => a.AntesJson!).ToListAsync(ct);
        foreach (var json in eventos)
        {
            using var registro = JsonDocument.Parse(json);
            if (registro.RootElement.TryGetProperty("anticipoId", out var valor) && valor.TryGetInt64(out var id) && id == anticipoId)
                return true;
        }
        return false;
    }

    private async Task<AnticipoPresupuesto> AnticipoElegibleAsync(Documento documento, long anticipoId, Guid revision, CancellationToken ct)
    {
        var empresa = _db.EmpresaCarteraId ?? throw new NotFoundException("Venta no encontrada.");
        var venta = await _db.Set<VentaPresupuesto>().AsNoTracking().SingleOrDefaultAsync(v => v.EmpresaId == empresa && v.DocumentoId == documento.Id, ct)
            ?? throw new NotFoundException("Venta no encontrada.");
        var presupuesto = await _db.Presupuestos.AsNoTracking().SingleAsync(p => p.EmpresaId == empresa && p.Id == venta.PresupuestoId, ct);
        var anticipo = await _db.Set<AnticipoPresupuesto>().SingleOrDefaultAsync(a => a.EmpresaId == empresa && a.Id == anticipoId, ct)
            ?? throw new NotFoundException("Anticipo no encontrado.");
        if (anticipo.Revision != revision) throw new ConflictException("El anticipo cambió. Vuelve a revisarlo.", "ANTICIPO_REVISION");
        if (anticipo.GrupoVersion != venta.GrupoVersion || anticipo.PresupuestoId != venta.PresupuestoId ||
            anticipo.ClienteId != presupuesto.ClienteId || anticipo.Moneda != (documento.TipoMoneda ?? "USD") ||
            anticipo.Importe <= 0 || decimal.Round(anticipo.Importe, 2) != anticipo.Importe)
            throw new ConflictException("El origen del anticipo requiere conciliación.", "ANTICIPO_NO_ELEGIBLE");
        return anticipo;
    }

    public Task<ResultadoFinancieroDto> AplicarAnticipoAsync(long id, string usuario, AplicarAnticipoRequest request, CancellationToken ct)
        => RegistrarAsync(id, usuario, request.Revision, request.Clave, "aplicarAnticipo", request, async documento =>
        {
            var a = await AnticipoElegibleAsync(documento, request.AnticipoId, request.RevisionAnticipo, ct);
            var cobro = await _db.CobrosDocumentos.SingleOrDefaultAsync(c => c.AnticipoId == a.Id, ct);
            if (cobro is null && await CorreccionPendienteAsync(id, a.Id, ct))
                throw new ConflictException("El vínculo histórico corregido requiere conciliación documental.", "ANTICIPO_POR_CONCILIAR");
            if (cobro is not null && (cobro.DocumentoId != id || cobro.AnuladoEn is null))
                throw new ConflictException("El anticipo ya está vinculado.", "ANTICIPO_NO_ELEGIBLE");
            var posibles = await _db.CobrosDocumentos.AnyAsync(c => c.DocumentoId == id && c.AnuladoEn == null && c.AnticipoId == null &&
                (c.Importe == a.Importe || (c.Referencia != null && c.Referencia == a.Referencia)), ct);
            var justificacion = Texto(request.Justificacion, 150, "justificación");
            if (posibles && justificacion is null)
                throw new ConflictException("Existe un cobro que podría corresponder al anticipo. Revisa su evidencia.", "ANTICIPO_POR_CONCILIAR");
            if (a.Importe > (await ResumenAsync(id, usuario, ct)).Saldo)
                throw new ConflictException("El anticipo supera el saldo disponible.", "ANTICIPO_SALDO_INSUFICIENTE");
            object? antes = cobro is null ? null : DatosCobro(cobro);
            if (cobro is null)
            {
                var civil = a.FechaPago.ToDateTime(TimeOnly.MinValue);
                cobro = new CobroDocumento { DocumentoId = id, AnticipoId = a.Id, FormaPagoId = a.FormaPagoId,
                    InstitucionBancariaId = a.InstitucionBancariaId, CuentaOrigen = a.CuentaOrigen, Importe = a.Importe,
                    FechaUtc = TimeZoneInfo.ConvertTimeToUtc(civil, ZonaNegocio), DesfaseMinutos = -360,
                    ZonaHoraria = "America/El_Salvador", Referencia = a.Referencia, OtroMedio = a.OtroMedio,
                    CreatedAt = DateTime.UtcNow, CreadoPor = usuario, ActualizadoPor = usuario, UpdatedAt = DateTime.UtcNow };
                _db.CobrosDocumentos.Add(cobro);
            }
            else { cobro.AnuladoEn = null; cobro.AnuladoPor = null; cobro.MotivoAnulacion = null; cobro.UpdatedAt = DateTime.UtcNow; cobro.ActualizadoPor = usuario; }
            return new Cambio(antes, () => DatosCobro(cobro), justificacion, cobro);
        }, ct, bloquearGrupo: true);

    public Task<ResultadoFinancieroDto> VincularAnticipoHistoricoAsync(long id, string usuario, VincularAnticipoHistoricoRequest request, CancellationToken ct)
        => RegistrarAsync(id, usuario, request.Revision, request.Clave, "vincularAnticipoHistorico", request, async documento =>
        {
            var a = await AnticipoElegibleAsync(documento, request.AnticipoId, request.RevisionAnticipo, ct);
            var evidencia = Texto(request.Evidencia, 500, "evidencia") ?? throw new ValidationException("Indica la evidencia documental.");
            var motivo = Motivo(request.Motivo);
            if (await _db.CobrosDocumentos.AnyAsync(c => c.AnticipoId == a.Id, ct))
                throw new ConflictException("El anticipo ya está vinculado.", "ANTICIPO_NO_ELEGIBLE");
            var cobro = await CobroVigenteAsync(id, request.CobroId, ct);
            if (cobro.AnticipoId is not null || cobro.Importe != a.Importe)
                throw new ConflictException("El cobro no corresponde al importe del anticipo.", "ANTICIPO_POR_CONCILIAR");
            var antes = DatosCobro(cobro);
            cobro.AnticipoId = a.Id;
            cobro.ActualizadoPor = usuario; cobro.UpdatedAt = DateTime.UtcNow;
            return new Cambio(antes, () => new { Cobro = DatosCobro(cobro), Evidencia = evidencia }, motivo, cobro);
        }, ct, bloquearGrupo: true);

    public Task<ResultadoFinancieroDto> RetirarAnticipoAsync(long id, string usuario, RetirarAnticipoRequest request, bool corregirHistorico, CancellationToken ct)
        => RegistrarAsync(id, usuario, request.Revision, request.Clave, corregirHistorico ? "corregirAnticipoHistorico" : "retirarAnticipo", request, async _ =>
        {
            var motivo = Motivo(request.Motivo);
            var cobro = await _db.CobrosDocumentos.SingleOrDefaultAsync(c => c.DocumentoId == id && c.AnticipoId == request.AnticipoId, ct)
                ?? throw new NotFoundException("Aplicación no encontrada.");
            if (cobro.AnuladoEn is not null) throw new ConflictException("La aplicación ya está retirada.", "COBRO_ANULADO");
            var historico = await _db.AuditoriasFinancieras.AnyAsync(a => a.CobroId == cobro.Id && a.Operacion == "vincularAnticipoHistorico", ct);
            if (historico != corregirHistorico) throw new ConflictException("Usa la corrección correspondiente al origen del vínculo.", "ANTICIPO_POR_CONCILIAR");
            var antes = DatosCobro(cobro);
            if (historico) cobro.AnticipoId = null;
            else { cobro.AnuladoEn = DateTime.UtcNow; cobro.AnuladoPor = usuario; cobro.MotivoAnulacion = motivo; }
            cobro.ActualizadoPor = usuario; cobro.UpdatedAt = DateTime.UtcNow;
            return new Cambio(antes, () => DatosCobro(cobro), motivo, cobro);
        }, ct, bloquearGrupo: true);
}
