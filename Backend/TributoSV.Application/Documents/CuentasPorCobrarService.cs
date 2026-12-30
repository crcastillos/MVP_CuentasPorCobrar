using System.Security.Cryptography;
using System.Text.Json;
using FluentValidation;
using Microsoft.EntityFrameworkCore;
using TributoSV.Application.Common.Interfaces;
using TributoSV.Domain.Entities;
using TributoSV.Domain.Enums;
using TributoSV.Domain.Exceptions;
using TributoSV.Domain.Payments;

namespace TributoSV.Application.Documents;

public sealed partial class CuentasPorCobrarService(IAppDbContext db)
{
    private readonly IAppDbContext _db = db;
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);
    private static readonly TimeZoneInfo ZonaNegocio = TimeZoneInfo.FindSystemTimeZoneById("America/El_Salvador");

    public async Task<ResumenFinancieroDto> ResumenAsync(long id, string usuario, CancellationToken ct)
    {
        var fila = await _db.DocumentosDeCartera(usuario).AsNoTracking()
            .Where(d => d.Id == id && (d.TipoDte == "01" || d.TipoDte == "03"))
            .Select(d => new
            {
                d.Id, d.RevisionFinanciera, d.TotalPagar, d.TipoMoneda, d.ReteRenta,
                VentaId = d.EmpresaId != null && d.VentaPresupuesto != null && d.VentaPresupuesto.EmpresaId == d.EmpresaId
                    ? (long?)d.VentaPresupuesto.Id : null,
                Condicion = d.CondicionPago == null ? (CondicionPago?)null : d.CondicionPago.Condicion,
                Vencimiento = d.CondicionPago == null ? null : d.CondicionPago.FechaVencimiento,
                Cobros = _db.CobrosDocumentos.Where(c => c.DocumentoId == id && c.AnuladoEn == null).Sum(c => c.Importe),
                Retenido = _db.RetencionesDocumentos.Where(r => r.DocumentoId == id && r.Vigente)
                    .SelectMany(r => r.Items).Sum(i => i.Importe),
                TieneRetencion = _db.RetencionesDocumentos.Any(r => r.DocumentoId == id && r.Vigente),
                Notas = _db.AplicacionesNotasCredito.Where(n => n.DocumentoId == id && n.RetiradaEn == null).Sum(n => n.Importe),
                Ajustes = _db.Set<AjusteRetorno>().Where(a => a.DocumentoId == id && a.Estado == "aplicado").Sum(a => a.Importe),
                Conciliacion = _db.Set<AjusteRetorno>().Where(a => a.DocumentoId == id && a.Estado == "por_conciliar").Sum(a => a.Importe),
                Excedente = _db.Set<AjusteRetorno>().Where(a => a.DocumentoId == id && a.Estado == "por_conciliar").Sum(a => a.ExcedenteInicial),
                Ultimo = _db.CobrosDocumentos.Where(c => c.DocumentoId == id && c.AnuladoEn == null)
                    .OrderByDescending(c => c.FechaUtc).ThenByDescending(c => c.Id)
                    .Select(c => new { c.FechaUtc, c.DesfaseMinutos }).FirstOrDefault(),
            }).SingleOrDefaultAsync(ct) ?? throw new NotFoundException("Venta no encontrada.");

        var saldo = ReglasFinancieras.Saldo(fila.TotalPagar, fila.Cobros, fila.Retenido, fila.Notas) - fila.Ajustes;
        var hoy = DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, ZonaNegocio));
        var vencido = ReglasFinancieras.EstaVencido(saldo, fila.Condicion, fila.Vencimiento, hoy);
        var estado = ReglasFinancieras.EstadoSaldo(saldo, fila.Cobros);
        var invalidado = _db.EmpresaCarteraId is { } empresa &&
            (await _db.Set<InvalidacionDocumento>().AnyAsync(i => i.EmpresaId == empresa && i.DocumentoId == id, ct) ||
             await _db.Set<CoberturaFiscalDevolucion>().AnyAsync(c => c.EmpresaId == empresa && c.DocumentoOriginalId == id && c.Activa && c.Respaldo.Tipo == "invalidacion", ct));
        return new(fila.Id, fila.RevisionFinanciera, fila.TotalPagar, fila.TipoMoneda ?? "USD",
            fila.Cobros, fila.Retenido, fila.Notas, saldo, fila.ReteRenta ?? 0, fila.Ultimo?.FechaUtc,
            fila.Ultimo?.DesfaseMinutos, fila.Condicion?.ToCodigo(), fila.Vencimiento, estado, vencido, fila.TieneRetencion,
            await ResumenAnticipoAsync(id, saldo, ct), invalidado, invalidado ? saldo : null, fila.Ajustes, fila.Conciliacion, fila.Excedente, fila.VentaId);
    }

    public async Task<PagedResult<CobroDto>> CobrosAsync(long id, string usuario, int page, int size, CancellationToken ct, string? buscar = null, string? estado = null)
    {
        await ExigirVentaAsync(id, usuario, ct);
        var query = _db.CobrosDocumentos.AsNoTracking().Where(c => c.DocumentoId == id);
        if (estado == "vigente") query = query.Where(c => c.AnuladoEn == null);
        if (estado == "anulado") query = query.Where(c => c.AnuladoEn != null);
        if (TextoListado(buscar) is { } texto)
            query = query.Where(c => c.FormaPago.Nombre.ToUpper().Contains(texto)
                || (c.Referencia ?? "").ToUpper().Contains(texto)
                || (c.Comentario ?? "").ToUpper().Contains(texto)
                || (c.InstitucionBancaria != null && c.InstitucionBancaria.Nombre.ToUpper().Contains(texto)));
        var total = await query.CountAsync(ct);
        (page, size) = Pagina(page, size, total);
        var filas = await query.OrderByDescending(c => c.FechaUtc).ThenByDescending(c => c.Id)
            .Skip((page - 1) * size).Take(size)
            .Include(c => c.FormaPago).Include(c => c.InstitucionBancaria).ToListAsync(ct);
        var anticiposIds = filas.Where(c => c.AnticipoId.HasValue).Select(c => c.AnticipoId!.Value).ToArray();
        var fechasAnticipo = await _db.Set<AnticipoPresupuesto>().AsNoTracking().Where(a => anticiposIds.Contains(a.Id))
            .ToDictionaryAsync(a => a.Id, a => a.FechaPago, ct);
        var items = filas.Select(c =>
        {
            var regla = FormasCobro.Oficiales[c.FormaPago.Codigo];
            return new CobroDto(c.Id, c.FormaPagoId, c.FormaPago.Codigo, c.FormaPago.Nombre,
                c.InstitucionBancariaId, c.InstitucionBancaria?.Nombre, c.CuentaOrigen, c.Importe, c.FechaUtc,
                c.DesfaseMinutos, c.ZonaHoraria, c.Referencia, c.OtroMedio, c.Comentario,
                c.AnuladoEn, c.AnuladoPor, c.MotivoAnulacion, c.FormaPago.Activo,
                regla.Banco, regla.ReferenciaObligatoria, regla.OtroMedioObligatorio, regla.CuentaOrigenObligatoria,
                c.AnticipoId, c.AnticipoId is { } anticipoId ? fechasAnticipo.GetValueOrDefault(anticipoId) : null);
        }).ToList();
        return new(items, total, page, size);
    }

    public async Task<PagedResult<AuditoriaFinancieraDto>> HistorialAsync(long id, string usuario, int page, int size, CancellationToken ct, string? buscar = null, string? estado = null)
    {
        if (!await _db.DocumentosDeCartera(usuario).AnyAsync(d => d.Id == id, ct))
            throw new NotFoundException("Documento no encontrado.");
        var query = _db.AuditoriasFinancieras.AsNoTracking().Where(x => x.DocumentoId == id || x.NotaId == id);
        if (!string.IsNullOrEmpty(estado)) query = query.Where(x => x.Operacion == estado);
        if (TextoListado(buscar) is { } texto)
            query = query.Where(x => x.UsuarioId.ToUpper().Contains(texto) || (x.Motivo ?? "").ToUpper().Contains(texto));
        var total = await query.CountAsync(ct);
        (page, size) = Pagina(page, size, total);
        var filas = await query.OrderByDescending(x => x.Id).Skip((page - 1) * size).Take(size).ToListAsync(ct);
        return new(filas.Select(x => new AuditoriaFinancieraDto(x.Revision, x.Operacion, x.UsuarioId,
            x.FechaUtc, x.Motivo, LeerJson(x.AntesJson), LeerJson(x.DespuesJson))).ToList(), total, page, size);
    }

    private static string? TextoListado(string? valor)
        => string.IsNullOrWhiteSpace(valor) ? null : valor.Trim().ToUpperInvariant();

    public async Task<RetencionConsultaDto> RetencionAsync(long id, string usuario, IReadOnlyList<long>? seleccion, CancellationToken ct)
    {
        var documento = await _db.DocumentosDeCartera(usuario).AsNoTracking()
            .SingleOrDefaultAsync(d => d.Id == id, ct);
        if (documento is null || !EsVenta(documento)) throw new NotFoundException("Venta no encontrada.");
        var actual = await RetencionActualAsync(id, ct, tracking: false);
        var ids = seleccion ?? (actual?.Vigente == true ? actual.Items.Select(i => i.DocumentoItemId).ToArray() : []);
        var items = await LineasAsync(documento, ct);
        var total = Seleccionar(ids, items).Sum(i => i.Importe ?? 0);
        return new(documento.RevisionFinanciera, documento.ReteRenta ?? 0, total, ids, items);
    }

    public Task<ResultadoFinancieroDto> GuardarCobroAsync(long id, long? cobroId, string usuario,
        GuardarCobroRequest request, CancellationToken ct)
        => RegistrarAsync(id, usuario, request.Revision, request.Clave,
            cobroId.HasValue ? "editarCobro" : "crearCobro", new { cobroId, request }, async documento =>
        {
            if (documento.CondicionPago is null)
                throw new ConflictException("Asigna la condición de pago antes de registrar el cobro.", "CONDICION_PENDIENTE");
            if (request.Importe <= 0 || decimal.Round(request.Importe, 2) != request.Importe)
                throw new ValidationException("Indica un importe positivo con hasta dos decimales.");
            if (cobroId.HasValue && request.Retencion is not null)
                throw new ValidationException("Usa el flujo de corrección para cambiar la retención.");

            var cobro = cobroId.HasValue ? await CobroVigenteAsync(id, cobroId.Value, ct)
                : new CobroDocumento { DocumentoId = id, CreatedAt = DateTime.UtcNow, CreadoPor = usuario };
            if (cobro.AnticipoId.HasValue)
                throw new ConflictException("El anticipo aplicado debe corregirse desde su flujo de conciliación.", "COBRO_ORIGEN_ANTICIPO");
            var antes = cobroId.HasValue ? DatosCobro(cobro) : null;
            var disponible = (await ResumenAsync(id, usuario, ct)).Saldo + cobro.Importe;
            var fecha = ReglasFinancieras.FechaEfectiva(request.Fecha, request.ZonaHoraria);
            var referencia = Texto(request.Referencia, 150, "referencia");
            var motivoEdicion = cobroId.HasValue
                ? Texto(request.Motivo, 150, "motivo") ?? throw new ValidationException("Escribe el motivo de la corrección.") : null;
            var justificacionDuplicado = Texto(request.Justificacion, 150, "justificación");
            if (await _db.CobrosDocumentos.AnyAsync(c => c.DocumentoId == id && c.AnticipoId != null && c.AnuladoEn == null &&
                (c.Importe == request.Importe || (referencia != null && c.Referencia == referencia)), ct) && justificacionDuplicado is null)
                throw new ConflictException("Este cobro podría repetir un anticipo aplicado. Revisa y justifica si es otro pago.", "ANTICIPO_POR_CONCILIAR");
            var otro = Texto(request.OtroMedio, 150, "medio de pago");
            var cuentaOrigen = Texto(request.CuentaOrigen, 150, "cuenta de origen");
            var comentario = Texto(request.Comentario, 500, "comentario");

            await _db.BloquearCatalogoCobroAsync(request.FormaPagoId, request.InstitucionBancariaId, ct);
            var forma = await _db.FormasPago.AsNoTracking().SingleOrDefaultAsync(f => f.Id == request.FormaPagoId, ct);
            if (forma is null || !FormasCobro.Oficiales.TryGetValue(forma.Codigo, out var regla)
                || (!forma.Activo && cobro.FormaPagoId != forma.Id))
                throw new ValidationException("Selecciona una forma de pago disponible.");
            if (regla.Banco == FormasCobro.Obligatorio && request.InstitucionBancariaId is null)
                throw new ValidationException("Selecciona la institución bancaria.");
            if (regla.Banco == FormasCobro.NoAplica && request.InstitucionBancariaId is not null)
                throw new ValidationException("La forma de pago seleccionada no admite una institución bancaria.");
            if (regla.CuentaOrigenObligatoria && cuentaOrigen is null)
                throw new ValidationException("Escribe la cuenta de origen de la transferencia.");
            if (request.InstitucionBancariaId is { } bancoId
                && !await _db.InstitucionesBancarias.AnyAsync(b => b.Id == bancoId
                    && (b.Activo || b.Id == cobro.InstitucionBancariaId), ct))
                throw new ValidationException("Selecciona una institución bancaria disponible.");
            if (regla.ReferenciaObligatoria && referencia is null)
                throw new ValidationException("Escribe la referencia de la operación.");
            if (regla.OtroMedioObligatorio && otro is null)
                throw new ValidationException("Describe el medio de pago utilizado.");
            if (!regla.OtroMedioObligatorio && otro is not null)
                throw new ValidationException("La descripción del medio corresponde a la forma de pago Otros.");

            object? datosRetencion = null;
            string? justificacion = null;
            if (request.Retencion is { } seleccion)
            {
                var actual = await RetencionActualAsync(id, ct);
                if (actual?.Vigente == true)
                    throw new ConflictException("La venta ya tiene una retención vigente.", "RETENCION_VIGENTE");
                var lineas = Seleccionar(seleccion.ItemIds, await LineasAsync(documento, ct));
                var importe = lineas.Sum(l => l.Importe ?? 0);
                if (importe <= 0) throw new ValidationException("Selecciona ítems con un importe de retención positivo.");
                justificacion = ValidarRevisionFiscal(documento, seleccion);
                disponible -= importe;
                if (disponible <= 0)
                    throw new ConflictException("La retención agota el saldo. El registro conjunto requiere un cobro positivo.", "SALDO_INSUFICIENTE");
                GuardarRetencion(documento.Id, actual, lineas);
                datosRetencion = DatosRetencion(documento, lineas, justificacion);
            }
            if (request.Importe > disponible)
                throw new ConflictException("El importe supera el saldo disponible.", "SALDO_INSUFICIENTE");

            cobro.FormaPagoId = forma.Id;
            cobro.InstitucionBancariaId = request.InstitucionBancariaId;
            cobro.CuentaOrigen = cuentaOrigen;
            cobro.Importe = request.Importe;
            cobro.FechaUtc = fecha.UtcDateTime;
            cobro.DesfaseMinutos = (short)fecha.Offset.TotalMinutes;
            cobro.ZonaHoraria = request.ZonaHoraria;
            cobro.Referencia = referencia;
            cobro.OtroMedio = otro;
            cobro.Comentario = comentario;
            cobro.UpdatedAt = DateTime.UtcNow;
            cobro.ActualizadoPor = usuario;
            if (!cobroId.HasValue) _db.CobrosDocumentos.Add(cobro);
            return new Cambio(antes, () => new { Cobro = DatosCobro(cobro), Retencion = datosRetencion, JustificacionDuplicado = justificacionDuplicado },
                motivoEdicion ?? justificacion, cobro);
        }, ct);

    public Task<ResultadoFinancieroDto> AnularCobroAsync(long id, long cobroId, string usuario,
        AnularCobroRequest request, CancellationToken ct)
        => RegistrarAsync(id, usuario, request.Revision, request.Clave, "anularCobro", new { cobroId, request }, async _ =>
        {
            var motivo = Motivo(request.Motivo);
            var cobro = await CobroVigenteAsync(id, cobroId, ct);
            if (cobro.AnticipoId.HasValue)
                throw new ConflictException("Usa el retiro de la aplicación del anticipo.", "COBRO_ORIGEN_ANTICIPO");
            var antes = DatosCobro(cobro);
            cobro.AnuladoEn = DateTime.UtcNow;
            cobro.AnuladoPor = usuario;
            cobro.MotivoAnulacion = motivo;
            cobro.UpdatedAt = cobro.AnuladoEn.Value;
            cobro.ActualizadoPor = usuario;
            return new Cambio(antes, () => DatosCobro(cobro), motivo, cobro);
        }, ct);

    public Task<ResultadoFinancieroDto> RegistrarRetencionAsync(long id, string usuario,
        MutacionRetencionRequest request, CancellationToken ct)
        => MutarRetencionAsync(id, usuario, request, inicial: true, ct);

    public Task<ResultadoFinancieroDto> CorregirRetencionAsync(long id, string usuario,
        MutacionRetencionRequest request, CancellationToken ct)
        => MutarRetencionAsync(id, usuario, request, inicial: false, ct);

    private Task<ResultadoFinancieroDto> MutarRetencionAsync(long id, string usuario,
        MutacionRetencionRequest request, bool inicial, CancellationToken ct)
        => RegistrarAsync(id, usuario, request.Revision, request.Clave, inicial ? "registrarRetencion" : "corregirRetencion",
            request, async documento =>
        {
            var motivo = inicial ? Texto(request.Motivo, 500, "motivo") : Motivo(request.Motivo);
            var actual = await RetencionActualAsync(id, ct);
            if (inicial && actual?.Vigente == true)
                throw new ConflictException("La venta ya tiene una retención vigente.", "RETENCION_VIGENTE");
            if (!inicial && actual?.Vigente != true)
                throw new ConflictException("La venta no tiene una retención vigente para corregir.", "RETENCION_NO_VIGENTE");
            var antes = actual?.Vigente == true
                ? actual.Items.Select(i => new { i.DocumentoItemId, i.Base, i.Tasa, i.Importe }).ToArray()
                : null;
            var lineas = Seleccionar(request.Seleccion.ItemIds, await LineasAsync(documento, ct));
            var importe = lineas.Sum(l => l.Importe ?? 0);
            if ((inicial || lineas.Count > 0) && importe <= 0m)
                throw new ValidationException("Selecciona ítems con un importe de retención positivo.");
            var justificacion = lineas.Count > 0 ? ValidarRevisionFiscal(documento, request.Seleccion) : null;
            var resumen = await ResumenAsync(id, usuario, ct);
            if (importe > resumen.Saldo + resumen.TotalRetenido)
                throw new ConflictException("La retención supera el saldo disponible.", "SALDO_INSUFICIENTE");
            GuardarRetencion(id, actual, lineas);
            return new Cambio(antes, () => DatosRetencion(documento, lineas, justificacion), motivo ?? justificacion);
        }, ct);

    private async Task<ResultadoFinancieroDto> RegistrarAsync(long id, string usuario, long revision, Guid clave,
        string operacion, object request, Func<Documento, Task<Cambio>> aplicar, CancellationToken ct, long? notaId = null,
        bool bloquearGrupo = false, bool bloquearRespaldo = false)
    {
        if (clave == Guid.Empty || revision < 0) throw new ValidationException("Actualiza el saldo e identifica la operación.");
        var huella = Convert.ToHexString(SHA256.HashData(JsonSerializer.SerializeToUtf8Bytes(new { operacion, request }, Json)));
        await using var transaction = await _db.IniciarTransaccionAsync(ct);
        if (bloquearRespaldo)
        {
            var empresaRespaldo = _db.EmpresaCarteraId ?? throw new NotFoundException("Venta no encontrada.");
            await _db.BloquearRespaldosFiscalesAsync(empresaRespaldo, ct);
        }
        if (bloquearGrupo)
        {
            var empresa = _db.EmpresaCarteraId ?? throw new NotFoundException("Venta no encontrada.");
            var venta = await _db.Set<VentaPresupuesto>().AsNoTracking()
                .SingleOrDefaultAsync(v => v.EmpresaId == empresa && v.DocumentoId == id, ct)
                ?? throw new NotFoundException("Venta no encontrada.");
            await _db.BloquearGrupoPresupuestoAsync(empresa, venta.GrupoVersion, ct);
        }
        foreach (var documentoId in new[] { id, notaId ?? id }.Distinct().Order())
            if (!await _db.BloquearDocumentoAsync(documentoId, usuario, ct))
                throw new NotFoundException("Documento no encontrado.");
        var documento = await _db.DocumentosDeCartera(usuario).Include(d => d.CondicionPago).SingleAsync(d => d.Id == id, ct);
        if (!EsVenta(documento)) throw new NotFoundException("Venta no encontrada.");
        var auditoria = await _db.AuditoriasFinancieras.AsNoTracking()
            .SingleOrDefaultAsync(x => x.DocumentoId == id && x.Clave == clave, ct);
        if (auditoria is not null)
        {
            if (auditoria.Huella != huella)
                throw new ConflictException("La clave corresponde a una operación distinta.", "CLAVE_REUTILIZADA");
            return JsonSerializer.Deserialize<ResultadoFinancieroDto>(auditoria.ResultadoJson, Json)! with { Repetido = true };
        }
        if (operacion is "crearCobro" or "aplicarAnticipo" or "ajustarRetorno" && _db.EmpresaCarteraId is { } empresaFiscal &&
            (await _db.Set<InvalidacionDocumento>().AnyAsync(i => i.EmpresaId == empresaFiscal && i.DocumentoId == id, ct) ||
             await _db.Set<CoberturaFiscalDevolucion>().AnyAsync(c => c.EmpresaId == empresaFiscal && c.DocumentoOriginalId == id &&
                c.Activa && c.Respaldo.Tipo == "invalidacion", ct)))
            throw new ConflictException("El DTE está invalidado. No se permiten nuevos cobros.", "DTE_INVALIDADO");
        if (documento.RevisionFinanciera != revision)
            throw new ConflictException("El saldo cambió. Actualiza el resumen y vuelve a confirmar.", "REVISION_FINANCIERA");

        var cambio = await aplicar(documento);
        documento.RevisionFinanciera++;
        await _db.SaveChangesAsync(ct);
        var resultado = new ResultadoFinancieroDto(await ResumenAsync(id, usuario, ct), cambio.Cobro?.Id, AjusteId: cambio.Ajuste?.Id);
        _db.AuditoriasFinancieras.Add(new AuditoriaFinanciera
        {
            DocumentoId = id, NotaId = notaId, CobroId = cambio.Cobro?.Id, UsuarioId = usuario,
            Revision = documento.RevisionFinanciera, Operacion = operacion, Clave = clave, Huella = huella,
            FechaUtc = DateTime.UtcNow, Motivo = cambio.Motivo,
            AntesJson = cambio.Antes is null ? null : JsonSerializer.Serialize(cambio.Antes, Json),
            DespuesJson = JsonSerializer.Serialize(cambio.Despues(), Json),
            ResultadoJson = JsonSerializer.Serialize(resultado, Json),
        });
        await _db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return resultado;
    }

    private async Task<CobroDocumento> CobroVigenteAsync(long id, long cobroId, CancellationToken ct)
    {
        var cobro = await _db.CobrosDocumentos.SingleOrDefaultAsync(c => c.Id == cobroId && c.DocumentoId == id, ct)
            ?? throw new NotFoundException("Cobro no encontrado.");
        if (cobro.AnuladoEn.HasValue) throw new ConflictException("El cobro está anulado.", "COBRO_ANULADO");
        return cobro;
    }

    private async Task ExigirVentaAsync(long id, string usuario, CancellationToken ct)
    {
        if (!await _db.DocumentosDeCartera(usuario).AnyAsync(d => d.Id == id
                && (d.TipoDte == "01" || d.TipoDte == "03"), ct))
            throw new NotFoundException("Venta no encontrada.");
    }

    private static bool EsVenta(Documento documento) => documento.TipoDte is "01" or "03";

    private Task<RetencionDocumento?> RetencionActualAsync(long id, CancellationToken ct, bool tracking = true)
    {
        var query = tracking ? _db.RetencionesDocumentos : _db.RetencionesDocumentos.AsNoTracking();
        return query.Include(r => r.Items).SingleOrDefaultAsync(r => r.DocumentoId == id, ct);
    }

    private async Task<List<RetencionItemDto>> LineasAsync(Documento documento, CancellationToken ct)
    {
        using var original = documento.JsonOriginal is null ? null : JsonDocument.Parse(documento.JsonOriginal);
        JsonElement cuerpo = default;
        original?.RootElement.TryGetProperty("cuerpoDocumento", out cuerpo);
        var items = await _db.DocumentoItems.AsNoTracking().Where(i => i.DocumentoId == documento.Id)
            .OrderBy(i => i.Orden).ToListAsync(ct);
        return items.Select(item => ReglasFinancieras.Linea(documento.TipoDte, item,
            cuerpo.ValueKind == JsonValueKind.Array && item.Orden > 0 && item.Orden <= cuerpo.GetArrayLength()
                ? cuerpo[item.Orden - 1] : default)).ToList();
    }

    private static List<RetencionItemDto> Seleccionar(IReadOnlyList<long> seleccion, IReadOnlyList<RetencionItemDto> items)
    {
        var ids = seleccion.ToHashSet();
        var elegidas = items.Where(i => ids.Contains(i.Id)).ToList();
        if (ids.Count != seleccion.Count || elegidas.Count != ids.Count || elegidas.Any(i => i.Base is null))
            throw new ValidationException("Selecciona ítems elegibles y distintos de esta venta.");
        return elegidas;
    }

    private void GuardarRetencion(long id, RetencionDocumento? retencion, IReadOnlyList<RetencionItemDto> lineas)
    {
        if (retencion is null)
        {
            retencion = new RetencionDocumento { DocumentoId = id };
            _db.RetencionesDocumentos.Add(retencion);
        }
        retencion.Vigente = lineas.Count > 0;
        var porId = lineas.ToDictionary(l => l.Id);
        foreach (var item in retencion.Items.ToArray())
        {
            if (!porId.Remove(item.DocumentoItemId, out var linea))
            {
                _db.RetencionDocumentoItems.Remove(item);
                continue;
            }
            item.Base = linea.Base!.Value;
            item.Importe = linea.Importe!.Value;
        }
        foreach (var linea in porId.Values)
            retencion.Items.Add(new RetencionDocumentoItem
            {
                DocumentoId = id, DocumentoItemId = linea.Id, Base = linea.Base!.Value,
                Tasa = linea.Tasa, Importe = linea.Importe!.Value,
            });
    }

    private static string? ValidarRevisionFiscal(Documento documento, RetencionSeleccion seleccion)
    {
        if (documento.ReteRenta is not > 0) return null;
        var justificacion = Texto(seleccion.Justificacion, 500, "justificación");
        if (!seleccion.RevisionFiscalConfirmada || justificacion is null)
            throw new ValidationException("Confirma la revisión de la retención fiscal y escribe la justificación.");
        return justificacion;
    }

    private static object DatosCobro(CobroDocumento c) => new
    {
        c.Id, c.AnticipoId, c.FormaPagoId, c.InstitucionBancariaId, c.CuentaOrigen, c.Importe, c.FechaUtc, c.DesfaseMinutos,
        c.ZonaHoraria, c.Referencia, c.OtroMedio, c.Comentario, c.AnuladoEn, c.AnuladoPor, c.MotivoAnulacion,
    };

    private static object DatosRetencion(Documento d, IReadOnlyList<RetencionItemDto> items, string? justificacion) => new
    {
        RetencionFiscal = d.ReteRenta ?? 0, Justificacion = justificacion,
        Items = items.Select(l => new { l.Id, l.Base, l.Tasa, l.Importe }).ToArray(),
    };

    private static string? Texto(string? valor, int maximo, string campo)
    {
        var texto = valor?.Trim();
        if (texto?.Length > maximo) throw new ValidationException($"Revisa el máximo de {maximo} caracteres de {campo}.");
        return string.IsNullOrEmpty(texto) ? null : texto;
    }

    private static string Motivo(string? valor)
        => Texto(valor, 500, "motivo") ?? throw new ValidationException("Escribe el motivo del cambio.");

    private static (int Page, int Size) Pagina(int page, int size, int total)
    {
        size = Math.Clamp(size, 1, 50);
        var paginas = Math.Max(1, (int)Math.Ceiling((double)total / size));
        return (Math.Clamp(page, 1, paginas), size);
    }

    private static JsonElement? LeerJson(string? texto)
        => texto is null ? null : JsonSerializer.Deserialize<JsonElement>(texto, Json);

    private sealed record Cambio(object? Antes, Func<object> Despues, string? Motivo, CobroDocumento? Cobro = null, AjusteRetorno? Ajuste = null);
}
