using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using FluentValidation;
using FluentValidation.Results;
using Microsoft.EntityFrameworkCore;
using TributoSV.Application.Common.Interfaces;
using TributoSV.Domain.Entities;
using TributoSV.Domain.Enums;
using TributoSV.Domain.Payments;
using TributoSV.Domain.Exceptions;

namespace TributoSV.Application.Documents;

public class DocumentService : IDocumentService
{
    private const int MaxBytes = 6 * 1024 * 1024;
    private const int MaxPageSize = 100;

    private readonly IAppDbContext _db;

    public DocumentService(IAppDbContext db) => _db = db;

    public async Task<DocumentoDetalleDto> IngestAsync(
        CrearDocumentoRequest request,
        string usuarioId,
        CancellationToken cancellationToken)
    {
        if (request.Documento.ValueKind != JsonValueKind.Object)
        {
            throw Validacion("documento", "El documento es obligatorio y debe ser un objeto JSON.");
        }

        if (!CondicionPagoCodigos.TryParse(request.CondicionPago, out var condicion))
        {
            throw Validacion("condicionPago", "Debe seleccionar una condición de pago (CONTADO o CREDITO).");
        }

        // El JSON original se conserva tal como llega dentro del sobre: no se agregan campos administrativos.
        var rawJson = request.Documento.GetRawText();
        if (rawJson.Length > MaxBytes)
        {
            throw Validacion("documento", "El documento supera el tamaño máximo admitido (6 MB).");
        }

        var hash = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(rawJson)));

        var hallazgos = DteValidation.Validar(request.Documento);
        if (hallazgos.Count > 0)
        {
            throw new ValidationException(hallazgos.Select(h => new ValidationFailure("dte", h)));
        }

        var identificacion = request.Documento.GetProperty("identificacion");
        var tipoDte = identificacion.GetProperty("tipoDte").GetString() ?? string.Empty;
        var version = identificacion.GetProperty("version").GetInt32();

        if (!DteValidation.PlantillaSoportada(tipoDte, version))
        {
            throw Validacion("dte", $"El documento es un DTE tipo {tipoDte}, pero no existe una plantilla de representación gráfica disponible para ese tipo.");
        }

        var codigoGeneracion = (identificacion.GetProperty("codigoGeneracion").GetString() ?? string.Empty).Trim().ToUpperInvariant();
        var documento = DteNormalizer.Normalizar(request.Documento, usuarioId, rawJson, hash);
        documento.CodigoGeneracion = codigoGeneracion;

        var duplicado = await _db.Documentos
            .AnyAsync(d => d.EmpresaId == _db.EmpresaCarteraId &&
                (d.CodigoGeneracion != null && d.CodigoGeneracion.Trim().ToUpper() == codigoGeneracion || d.HashSha256 == hash), cancellationToken);
        if (_db.EmpresaCarteraId is { } empresa)
        {
            if (tipoDte is "01" or "03")
            {
                var perfil = await _db.Empresas.AsNoTracking().SingleAsync(e => e.Id == empresa, cancellationToken);
                var esperado = perfil.IdentificadorFiscal == "DUI" ? perfil.DuiNormalizado : perfil.NitNormalizado;
                var recibido = documento.Emisor.Nit?.Replace("-", "").Trim();
                if (string.IsNullOrWhiteSpace(esperado) || recibido != esperado)
                    throw Validacion("emisor", "El identificador fiscal del emisor no corresponde al perfil de la empresa.");
            }
            // Antes de que se conozca el código fiscal, una coincidencia posible se revisa sobre la venta existente.
            var receptor = documento.Receptor.Nit ?? documento.Receptor.NumDocumento;
            var emisor = documento.Emisor.Nit;
            var control = documento.NumeroControl?.ToUpperInvariant();
            var codigo = codigoGeneracion.ToUpperInvariant();
            var anio = documento.FechaEmision.Year;
            if (await _db.Documentos.AnyAsync(d => d.EmpresaId == empresa &&
                (d.CodigoGeneracion != null && d.CodigoGeneracion.Trim().ToUpper() == codigo ||
                 (d.Emisor.Nit == emisor && d.Ambiente == documento.Ambiente && d.FechaEmision.Year == anio && d.NumeroControl != null && d.NumeroControl.Trim().ToUpper() == control)),
                cancellationToken))
                throw new DuplicateDteException("Estos datos fiscales ya están registrados. Consulta el documento existente.");
            if (await _db.Documentos.AnyAsync(d => d.EmpresaId == empresa
                && d.Estado == EstadoDocumento.PendienteFiscal && d.TipoDte == tipoDte
                && d.Ambiente == documento.Ambiente && d.TotalPagar == documento.TotalPagar
                && d.Emisor.Nit == emisor && d.FechaEmision == documento.FechaEmision
                && (receptor == null ||
                    d.Receptor.Nit == receptor || d.Receptor.NumDocumento == receptor), cancellationToken))
                throw new ConflictException("Puede corresponder a una venta pendiente. Revisa Facturación antes de importar.",
                    "POSIBLE_VENTA_PENDIENTE");
        }
        if (duplicado)
        {
            throw new DuplicateDteException("Ya existe un documento con el mismo código de generación o contenido.");
        }

        documento.EmpresaId = _db.EmpresaCarteraId;
        documento.CondicionPago = CrearCondicionPago(
            condicion,
            request.Modalidad,
            request.DiasCredito,
            request.FechaVencimiento,
            documento.FechaEmision);

        documento.Emisor = await ResolverEmisorAsync(documento.Emisor, cancellationToken);
        documento.Receptor = await ResolverReceptorAsync(documento.Receptor, cancellationToken);

        _db.Documentos.Add(documento);

        // Documento y condición se insertan en la misma transacción implícita de SaveChanges.
        await _db.SaveChangesAsync(cancellationToken);

        return ToDetalle(documento);
    }

    public async Task<ListadoDocumentosDto> ListAsync(
        string usuarioId,
        DocumentQuery q,
        CancellationToken cancellationToken)
    {
        var query = _db.DocumentosDeCartera(usuarioId).AsNoTracking();
        if (q.SoloVentas) query = query.Where(d => d.TipoDte == "01" || d.TipoDte == "03");

        var filtroCondicion = NormalizarFiltroCondicion(q.CondicionPago);

        if (!string.IsNullOrWhiteSpace(q.TipoDte)) query = query.Where(d => d.TipoDte == q.TipoDte);
        if (q.Version.HasValue) query = query.Where(d => d.Version == q.Version.Value);
        if (q.FechaDesde.HasValue) query = query.Where(d => d.FechaEmision >= q.FechaDesde.Value);
        if (q.FechaHasta.HasValue) query = query.Where(d => d.FechaEmision <= q.FechaHasta.Value);
        if (!string.IsNullOrWhiteSpace(q.NumeroControl)) query = query.Where(d => d.NumeroControl != null && d.NumeroControl.Contains(q.NumeroControl));
        if (!string.IsNullOrWhiteSpace(q.CodigoGeneracion)) query = query.Where(d => d.CodigoGeneracion != null && d.CodigoGeneracion.Contains(q.CodigoGeneracion));
        if (!string.IsNullOrWhiteSpace(q.Cliente))
        {
            var cliente = q.Cliente.Trim().ToLower();
            query = query.Where(d =>
                d.Receptor.Nombre.ToLower().Contains(cliente) ||
                (d.Receptor.Nit != null && d.Receptor.Nit.ToLower().Contains(cliente)) ||
                (d.Receptor.NumDocumento != null && d.Receptor.NumDocumento.ToLower().Contains(cliente)));
        }

        if (filtroCondicion == "PENDIENTE")
        {
            query = query.Where(d => d.CondicionPago == null);
        }
        else if (filtroCondicion is not null && CondicionPagoCodigos.TryParse(filtroCondicion, out var condicion))
        {
            query = query.Where(d => d.CondicionPago != null && d.CondicionPago.Condicion == condicion);
        }

        if (q.VencimientoDesde.HasValue && q.VencimientoHasta.HasValue && q.VencimientoDesde > q.VencimientoHasta)
        {
            throw Validacion("vencimientoDesde", "El rango de fechas de vencimiento no es válido: la fecha inicial no puede ser posterior a la final.");
        }

        if (q.VencimientoDesde.HasValue)
        {
            query = query.Where(d =>
                d.CondicionPago != null &&
                d.CondicionPago.FechaVencimiento != null &&
                d.CondicionPago.FechaVencimiento >= q.VencimientoDesde.Value);
        }

        if (q.VencimientoHasta.HasValue)
        {
            query = query.Where(d =>
                d.CondicionPago != null &&
                d.CondicionPago.FechaVencimiento != null &&
                d.CondicionPago.FechaVencimiento <= q.VencimientoHasta.Value);
        }

        var estado = SaldosCartera.NormalizarEstado(q.EstadoCobro);
        if (estado == "")
            throw Validacion("estadoCobro", "El estado de cobro debe ser PENDIENTE, PARCIAL, VENCIDO o PAGADO.");
        var corte = SaldosCartera.FechaCorte();
        var sinEstado = query;
        if (estado is not null) query = SaldosCartera.Filtrar(query, _db, estado, corte);

        var total = await query.CountAsync(cancellationToken);
        ResumenCarteraDto? resumen = null;
        if (q.IncluirResumen)
        {
            var grupos = await SaldosCartera.AgruparAsync(SaldosCartera.Filas(sinEstado, _db), corte, cancellationToken);
            var todos = estado is null ? total : await sinEstado.CountAsync(cancellationToken);
            resumen = new(corte, SaldosCartera.Totales(grupos, estado), SaldosCartera.Contar(grupos, todos));
        }
        var page = Math.Max(1, q.Page);
        var pageSize = Math.Clamp(q.PageSize, 1, MaxPageSize);

        var pageItems = await query
            .OrderByDescending(d => d.FechaEmision).ThenByDescending(d => d.Id)
            .Skip((page - 1) * pageSize).Take(pageSize)
            .Select(d => new
            {
                d.Id,
                d.TipoDte,
                d.Version,
                d.Ambiente,
                d.NumeroControl,
                d.CodigoGeneracion,
                d.FechaEmision,
                EmisorNombre = d.Emisor.Nombre,
                EmisorNit = d.Emisor.Nit,
                ReceptorNombre = d.Receptor.Nombre,
                ReceptorNit = d.Receptor.Nit,
                d.TotalPagar,
                d.TipoMoneda,
                Cobrado = _db.CobrosDocumentos.Where(c => c.DocumentoId == d.Id && c.AnuladoEn == null).Sum(c => c.Importe),
                Retenido = _db.RetencionesDocumentos.Where(r => r.DocumentoId == d.Id && r.Vigente)
                    .Select(r => (decimal?)r.Items.Sum(i => i.Importe)).FirstOrDefault(),
                Notas = _db.AplicacionesNotasCredito.Where(n => n.DocumentoId == d.Id && n.RetiradaEn == null).Sum(n => n.Importe),
                Ajustes = _db.Set<AjusteRetorno>().Where(a => a.DocumentoId == d.Id && a.Estado == "aplicado").Sum(a => a.Importe),
                d.MontoTotalOperacion,
                d.Estado,
                d.CreatedAt,
                VentaId = d.EmpresaId != null && d.VentaPresupuesto != null && d.VentaPresupuesto.EmpresaId == d.EmpresaId
                    ? (long?)d.VentaPresupuesto.Id : null,
                Condicion = d.CondicionPago == null ? (CondicionPago?)null : d.CondicionPago.Condicion,
                FechaVencimiento = d.CondicionPago == null ? (DateOnly?)null : d.CondicionPago.FechaVencimiento,
            })
            .ToListAsync(cancellationToken);

        var items = pageItems
            .Select(x => new DocumentoResumenDto(
                x.Id,
                x.TipoDte,
                x.Version,
                x.Ambiente,
                x.NumeroControl,
                x.CodigoGeneracion,
                x.FechaEmision,
                x.EmisorNombre,
                x.EmisorNit,
                x.ReceptorNombre,
                x.ReceptorNit,
                x.TotalPagar,
                x.MontoTotalOperacion,
                x.Estado.ToString(),
                x.CreatedAt,
                x.Condicion is { } condicion ? condicion.ToCodigo() : null,
                x.FechaVencimiento,
                x.FechaVencimiento is null ? null : CondicionPagoCalculator.CalcularDias(x.FechaEmision, x.FechaVencimiento.Value),
                x.TipoDte is "01" or "03" ? ReglasFinancieras.Saldo(x.TotalPagar, x.Cobrado, x.Retenido ?? 0m, x.Notas, x.Ajustes) : null,
                x.TipoMoneda,
                x.TipoDte is "01" or "03" ? x.Retenido : null,
                x.VentaId))
            .ToList();

        return new ListadoDocumentosDto(items, total, page, pageSize, resumen);
    }

    public async Task<IReadOnlyList<string>> ExistentesAsync(
        IReadOnlyList<string> codigosGeneracion,
        string usuarioId,
        CancellationToken cancellationToken)
    {
        var codigos = codigosGeneracion
            .Where(codigo => !string.IsNullOrWhiteSpace(codigo))
            .Select(codigo => codigo.Trim().ToUpperInvariant())
            .Distinct(StringComparer.Ordinal)
            .Take(500)
            .ToList();

        if (codigos.Count == 0) return Array.Empty<string>();

        return await _db.DocumentosDeCartera(usuarioId)
            .AsNoTracking()
            .Where(documento => documento.CodigoGeneracion != null && codigos.Contains(documento.CodigoGeneracion.Trim().ToUpper()))
            .Select(documento => documento.CodigoGeneracion!)
            .ToListAsync(cancellationToken);
    }

    public async Task<DocumentoDetalleDto> GetAsync(long id, string usuarioId, CancellationToken cancellationToken)
    {
        var documento = await _db.DocumentosDeCartera(usuarioId).AsNoTracking()
            .Include(x => x.Emisor)
            .Include(x => x.Receptor)
            .Include(x => x.Items)
            .Include(x => x.VentaPresupuesto)
            .Include(x => x.CondicionPago)
            .FirstOrDefaultAsync(x => x.Id == id, cancellationToken);

        if (documento is null) throw new NotFoundException("Documento no encontrado.");

        return ToDetalle(documento);
    }

    public async Task<string> GetJsonAsync(long id, string usuarioId, CancellationToken cancellationToken)
    {
        var json = await _db.DocumentosDeCartera(usuarioId).AsNoTracking()
            .Where(d => d.Id == id)
            .Select(d => new { d.JsonOriginal, d.Estado })
            .FirstOrDefaultAsync(cancellationToken);

        if (json is null) throw new NotFoundException("Documento no encontrado.");
        if (json.Estado == EstadoDocumento.PendienteFiscal)
            throw new ConflictException("Completa los datos fiscales para descargar o imprimir.", "DATOS_FISCALES_PENDIENTES");

        return json.JsonOriginal!;
    }

    public async Task<CondicionPagoDto> AsignarCondicionPagoAsync(
        long id,
        AsignarCondicionPagoRequest request,
        string usuarioId,
        CancellationToken cancellationToken)
    {
        if (!CondicionPagoCodigos.TryParse(request.CondicionPago, out var condicion))
        {
            throw Validacion("condicionPago", "Debe seleccionar una condición de pago (CONTADO o CREDITO).");
        }

        var documento = await _db.DocumentosDeCartera(usuarioId)
            .Include(d => d.CondicionPago)
            .FirstOrDefaultAsync(d => d.Id == id, cancellationToken);

        if (documento is null) throw new NotFoundException("Documento no encontrado.");

        if (documento.CondicionPago is not null)
        {
            throw new ConflictException("El documento ya tiene una condición de pago registrada.");
        }

        documento.CondicionPago = CrearCondicionPago(
            condicion,
            request.Modalidad,
            request.DiasCredito,
            request.FechaVencimiento,
            documento.FechaEmision);

        await _db.SaveChangesAsync(cancellationToken);

        return ToCondicionPagoDto(documento);
    }

    public async Task<CondicionPagoDto> ActualizarVencimientoAsync(
        long id,
        ActualizarVencimientoRequest request,
        string usuarioId,
        CancellationToken cancellationToken)
    {
        if (request.FechaVencimiento is not { } fechaVencimiento)
        {
            throw Validacion("fechaVencimiento", "Seleccione la nueva fecha de vencimiento.");
        }

        var documento = await _db.DocumentosDeCartera(usuarioId)
            .Include(d => d.CondicionPago)
            .FirstOrDefaultAsync(d => d.Id == id, cancellationToken);

        if (documento is null) throw new NotFoundException("Documento no encontrado.");

        var condicion = documento.CondicionPago
            ?? throw new ConflictException("El documento no tiene una condición de pago asignada.");

        if (condicion.Condicion != CondicionPago.Credito)
        {
            throw new ConflictException("Solo se puede modificar la fecha de vencimiento de un documento con condición de pago al crédito.");
        }

        if (CondicionPagoCalculator.ValidarFechaVencimiento(documento.FechaEmision, fechaVencimiento) is { } error)
        {
            throw Validacion("fechaVencimiento", error);
        }

        condicion.FechaVencimiento = fechaVencimiento;
        condicion.UpdatedAt = DateTime.UtcNow;

        await _db.SaveChangesAsync(cancellationToken);

        return ToCondicionPagoDto(documento);
    }

    public async Task DeleteAsync(long id, string usuarioId, CancellationToken cancellationToken)
    {
        await using var transaccion = await _db.IniciarTransaccionAsync(cancellationToken);
        if (!await _db.BloquearDocumentoAsync(id, usuarioId, cancellationToken))
            throw new NotFoundException("Documento no encontrado.");
        var documento = await _db.DocumentosDeCartera(usuarioId)
            .FirstOrDefaultAsync(x => x.Id == id, cancellationToken);

        if (documento is null) throw new NotFoundException("Documento no encontrado.");

        if (await _db.Documentos.AnyAsync(d => d.Id == id && d.VentaPresupuesto != null, cancellationToken))
            throw new ConflictException("La venta tiene un registro de facturación que debe conservarse.", "VENTA_FACTURADA");
        if (await _db.AuditoriasFinancieras.AnyAsync(x => x.DocumentoId == id || x.NotaId == id, cancellationToken))
            throw new ConflictException("El DTE tiene historial financiero y debe conservarse.", "HISTORIAL_FINANCIERO");
        _db.Documentos.Remove(documento);
        await _db.SaveChangesAsync(cancellationToken);
        await transaccion.CommitAsync(cancellationToken);
    }

    // ---- condición de pago ----

    private static DocumentoCondicionPago CrearCondicionPago(
        CondicionPago condicion,
        string? modalidad,
        int? diasCredito,
        DateOnly? fechaVencimiento,
        DateOnly fechaEmision)
    {
        var now = DateTime.UtcNow;

        if (condicion == CondicionPago.Contado)
        {
            return new DocumentoCondicionPago
            {
                Condicion = CondicionPago.Contado,
                FechaVencimiento = null,
                CreatedAt = now,
                UpdatedAt = now,
            };
        }

        return new DocumentoCondicionPago
        {
            Condicion = CondicionPago.Credito,
            FechaVencimiento = ResolverVencimiento(modalidad, diasCredito, fechaVencimiento, fechaEmision),
            CreatedAt = now,
            UpdatedAt = now,
        };
    }

    private static DateOnly ResolverVencimiento(
        string? modalidad,
        int? diasCredito,
        DateOnly? fechaVencimiento,
        DateOnly fechaEmision)
    {
        if (string.Equals(modalidad, ModalidadesVencimiento.Dias, StringComparison.OrdinalIgnoreCase))
        {
            if (diasCredito is not { } dias)
            {
                throw Validacion("diasCredito", "Ingrese la cantidad de días de crédito.");
            }

            if (CondicionPagoCalculator.ValidarDias(dias) is { } errorDias)
            {
                throw Validacion("diasCredito", errorDias);
            }

            var calculada = CondicionPagoCalculator.CalcularVencimientoPorDias(fechaEmision, dias);
            if (CondicionPagoCalculator.EsDomingo(calculada))
            {
                throw Validacion(
                    "fechaVencimiento",
                    $"La fecha de vencimiento calculada ({calculada:yyyy-MM-dd}) cae en domingo. Seleccione el viernes anterior, el lunes siguiente o ajuste los días de crédito.");
            }

            return calculada;
        }

        if (string.Equals(modalidad, ModalidadesVencimiento.Fecha, StringComparison.OrdinalIgnoreCase))
        {
            if (fechaVencimiento is not { } fecha)
            {
                throw Validacion("fechaVencimiento", "Seleccione la fecha de vencimiento.");
            }

            if (CondicionPagoCalculator.ValidarFechaVencimiento(fechaEmision, fecha) is { } errorFecha)
            {
                throw Validacion("fechaVencimiento", errorFecha);
            }

            // En modalidad por fecha el domingo es una advertencia informativa: se acepta.
            return fecha;
        }

        throw Validacion("modalidad", "Para el crédito debe indicar la modalidad DIAS o FECHA.");
    }

    private static CondicionPagoDto ToCondicionPagoDto(Documento documento)
    {
        var condicion = documento.CondicionPago
            ?? throw new InvalidOperationException("El documento no tiene condición de pago.");

        return new CondicionPagoDto(
            documento.Id,
            condicion.Condicion.ToCodigo(),
            documento.FechaEmision,
            condicion.FechaVencimiento,
            condicion.FechaVencimiento is { } vencimiento
                ? CondicionPagoCalculator.CalcularDias(documento.FechaEmision, vencimiento)
                : null,
            condicion.CreatedAt,
            condicion.UpdatedAt);
    }

    private static string? NormalizarFiltroCondicion(string? valor)
    {
        if (string.IsNullOrWhiteSpace(valor)) return null;

        var normalizado = valor.Trim().ToUpperInvariant();
        if (normalizado == "PENDIENTE") return normalizado;

        if (CondicionPagoCodigos.TryParse(normalizado, out var condicion))
        {
            return condicion.ToCodigo();
        }

        throw Validacion("condicionPago", "La condición de pago del filtro debe ser CONTADO, CREDITO o PENDIENTE.");
    }

    private static ValidationException Validacion(string campo, string mensaje)
        => new([new ValidationFailure(campo, mensaje)]);

    // ---- helpers ----

    private async Task<Emisor> ResolverEmisorAsync(Emisor emisor, CancellationToken cancellationToken)
    {
        if (!string.IsNullOrWhiteSpace(emisor.Nit))
        {
            var existente = await _db.Emisores.FirstOrDefaultAsync(e => e.EmpresaId == _db.EmpresaCarteraId &&
                e.Nit == emisor.Nit, cancellationToken);
            if (existente is not null) return existente;
        }

        emisor.EmpresaId = _db.EmpresaCarteraId;
        _db.Emisores.Add(emisor);
        return emisor;
    }

    private async Task<Receptor> ResolverReceptorAsync(Receptor receptor, CancellationToken cancellationToken)
    {
        if (!string.IsNullOrWhiteSpace(receptor.Nit))
        {
            var existente = await _db.Receptores.FirstOrDefaultAsync(r => r.EmpresaId == _db.EmpresaCarteraId &&
                r.Nit == receptor.Nit, cancellationToken);
            if (existente is not null) return existente;
        }

        if (!string.IsNullOrWhiteSpace(receptor.TipoDocumento) && !string.IsNullOrWhiteSpace(receptor.NumDocumento))
        {
            var existente = await _db.Receptores.FirstOrDefaultAsync(
                r => r.EmpresaId == _db.EmpresaCarteraId && r.TipoDocumento == receptor.TipoDocumento && r.NumDocumento == receptor.NumDocumento,
                cancellationToken);
            if (existente is not null) return existente;
        }

        receptor.EmpresaId = _db.EmpresaCarteraId;
        _db.Receptores.Add(receptor);
        return receptor;
    }

    private static DocumentoDetalleDto ToDetalle(Documento d)
    {
        var condicion = d.CondicionPago;

        return new DocumentoDetalleDto(
            d.Id,
            d.TipoDte,
            d.Version,
            d.Ambiente,
            d.NumeroControl,
            d.CodigoGeneracion,
            d.FechaEmision,
            d.HoraEmision,
            d.Emisor?.Nombre ?? string.Empty,
            d.Emisor?.Nit,
            d.Receptor?.Nombre ?? string.Empty,
            d.Receptor?.Nit,
            d.TotalPagar,
            d.MontoTotalOperacion,
            d.TotalLetras,
            d.Estado.ToString(),
            d.CreatedAt,
            d.Items
                .OrderBy(i => i.Orden)
                .Select(i => new DocumentoItemDto(
                    i.NumItem ?? i.Orden,
                    i.Codigo,
                    i.Descripcion,
                    i.Cantidad,
                    i.UniMedida,
                    i.PrecioUni,
                    i.MontoDescu,
                    i.VentaNoSuj,
                    i.VentaExenta,
                    i.VentaGravada))
                .ToList(),
            condicion is null ? null : condicion.Condicion.ToCodigo(),
            condicion?.FechaVencimiento,
            condicion?.FechaVencimiento is { } vencimiento
                ? CondicionPagoCalculator.CalcularDias(d.FechaEmision, vencimiento)
                : null,
            d.SelloRecibido,
            d.VentaPresupuesto is null ? null : d.Estado == EstadoDocumento.PendienteFiscal ? "pendiente" : "registrado",
            d.VentaPresupuesto is null ? null : d.Estado == EstadoDocumento.PendienteFiscal ? 0 : 1,
            d.Observaciones,
            d.EmpresaId != null && d.VentaPresupuesto?.EmpresaId == d.EmpresaId ? d.VentaPresupuesto.Id : null);
    }
}
