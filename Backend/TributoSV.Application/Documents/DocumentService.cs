using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using FluentValidation;
using FluentValidation.Results;
using Microsoft.EntityFrameworkCore;
using TributoSV.Application.Common.Interfaces;
using TributoSV.Domain.Entities;
using TributoSV.Domain.Exceptions;

namespace TributoSV.Application.Documents;

public class DocumentService : IDocumentService
{
    private const int MaxBytes = 6 * 1024 * 1024;

    private readonly IAppDbContext _db;

    public DocumentService(IAppDbContext db) => _db = db;

    public async Task<DocumentoDetalleDto> IngestAsync(string rawJson, string usuarioId, CancellationToken cancellationToken)
    {
        if (rawJson.Length > MaxBytes)
        {
            throw new ValidationException([new ValidationFailure("json", "El archivo supera el tamaño máximo admitido (6 MB).")]);
        }

        var hash = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(rawJson)));

        JsonDocument parsed;
        try
        {
            parsed = JsonDocument.Parse(rawJson);
        }
        catch (JsonException ex)
        {
            throw new ValidationException([new ValidationFailure("json", $"El contenido no es un JSON válido ({ex.Message}).")]);
        }

        using (parsed)
        {
            var root = parsed.RootElement;

            var hallazgos = DteValidation.Validar(root);
            if (hallazgos.Count > 0)
            {
                throw new ValidationException(hallazgos.Select(h => new ValidationFailure("dte", h)));
            }

            var identificacion = root.GetProperty("identificacion");
            var tipoDte = identificacion.GetProperty("tipoDte").GetString() ?? string.Empty;
            var version = identificacion.GetProperty("version").GetInt32();

            if (!DteValidation.PlantillaSoportada(tipoDte, version))
            {
                throw new ValidationException(
                    [new ValidationFailure("dte", $"El documento es un DTE tipo {tipoDte}, pero no existe una plantilla de representación gráfica disponible para ese tipo.")]);
            }

            var codigoGeneracion = identificacion.GetProperty("codigoGeneracion").GetString() ?? string.Empty;

            var duplicado = await _db.Documentos
                .AnyAsync(d => d.CodigoGeneracion == codigoGeneracion || d.HashSha256 == hash, cancellationToken);
            if (duplicado)
            {
                throw new DuplicateDteException("Ya existe un documento con el mismo código de generación o contenido.");
            }

            var documento = DteNormalizer.Normalizar(root, usuarioId, rawJson, hash);

            documento.Emisor = await ResolverEmisorAsync(documento.Emisor, cancellationToken);
            documento.Receptor = await ResolverReceptorAsync(documento.Receptor, cancellationToken);

            _db.Documentos.Add(documento);
            await _db.SaveChangesAsync(cancellationToken);

            return ToDetalle(documento);
        }
    }

    public async Task<PagedResult<DocumentoResumenDto>> ListAsync(string usuarioId, DocumentQuery q, CancellationToken cancellationToken)
    {
        var query = _db.Documentos.AsNoTracking().Where(d => d.UsuarioId == usuarioId);

        if (!string.IsNullOrWhiteSpace(q.TipoDte)) query = query.Where(d => d.TipoDte == q.TipoDte);
        if (q.Version.HasValue) query = query.Where(d => d.Version == q.Version.Value);
        if (q.FechaDesde.HasValue) query = query.Where(d => d.FechaEmision >= q.FechaDesde.Value);
        if (q.FechaHasta.HasValue) query = query.Where(d => d.FechaEmision <= q.FechaHasta.Value);
        if (!string.IsNullOrWhiteSpace(q.NumeroControl)) query = query.Where(d => d.NumeroControl.Contains(q.NumeroControl));
        if (!string.IsNullOrWhiteSpace(q.CodigoGeneracion)) query = query.Where(d => d.CodigoGeneracion.Contains(q.CodigoGeneracion));
        if (!string.IsNullOrWhiteSpace(q.Cliente))
        {
            var cliente = q.Cliente.Trim().ToLower();
            query = query.Where(d =>
                d.Receptor.Nombre.ToLower().Contains(cliente) ||
                (d.Receptor.Nit != null && d.Receptor.Nit.ToLower().Contains(cliente)) ||
                (d.Receptor.NumDocumento != null && d.Receptor.NumDocumento.ToLower().Contains(cliente)));
        }

        var total = await query.CountAsync(cancellationToken);
        var page = Math.Max(1, q.Page);
        var pageSize = Math.Clamp(q.PageSize, 1, 100);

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
                d.MontoTotalOperacion,
                d.Estado,
                d.CreatedAt,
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
                x.CreatedAt))
            .ToList();

        return new PagedResult<DocumentoResumenDto>(items, total, page, pageSize);
    }

    public async Task<DocumentoDetalleDto> GetAsync(long id, string usuarioId, CancellationToken cancellationToken)
    {
        var documento = await _db.Documentos.AsNoTracking()
            .Include(x => x.Emisor)
            .Include(x => x.Receptor)
            .Include(x => x.Items)
            .FirstOrDefaultAsync(x => x.Id == id && x.UsuarioId == usuarioId, cancellationToken);

        if (documento is null) throw new NotFoundException("Documento no encontrado.");

        return ToDetalle(documento);
    }

    public async Task<string> GetJsonAsync(long id, string usuarioId, CancellationToken cancellationToken)
    {
        var json = await _db.Documentos.AsNoTracking()
            .Where(d => d.Id == id && d.UsuarioId == usuarioId)
            .Select(d => d.JsonOriginal)
            .FirstOrDefaultAsync(cancellationToken);

        if (json is null) throw new NotFoundException("Documento no encontrado.");

        return json;
    }

    public async Task DeleteAsync(long id, string usuarioId, CancellationToken cancellationToken)
    {
        var documento = await _db.Documentos
            .FirstOrDefaultAsync(x => x.Id == id && x.UsuarioId == usuarioId, cancellationToken);

        if (documento is null) throw new NotFoundException("Documento no encontrado.");

        _db.Documentos.Remove(documento);
        await _db.SaveChangesAsync(cancellationToken);
    }

    // ---- helpers ----

    private async Task<Emisor> ResolverEmisorAsync(Emisor emisor, CancellationToken cancellationToken)
    {
        if (!string.IsNullOrWhiteSpace(emisor.Nit))
        {
            var existente = await _db.Emisores.FirstOrDefaultAsync(e => e.Nit == emisor.Nit, cancellationToken);
            if (existente is not null) return existente;
        }

        _db.Emisores.Add(emisor);
        return emisor;
    }

    private async Task<Receptor> ResolverReceptorAsync(Receptor receptor, CancellationToken cancellationToken)
    {
        if (!string.IsNullOrWhiteSpace(receptor.Nit))
        {
            var existente = await _db.Receptores.FirstOrDefaultAsync(r => r.Nit == receptor.Nit, cancellationToken);
            if (existente is not null) return existente;
        }

        if (!string.IsNullOrWhiteSpace(receptor.TipoDocumento) && !string.IsNullOrWhiteSpace(receptor.NumDocumento))
        {
            var existente = await _db.Receptores.FirstOrDefaultAsync(
                r => r.TipoDocumento == receptor.TipoDocumento && r.NumDocumento == receptor.NumDocumento,
                cancellationToken);
            if (existente is not null) return existente;
        }

        _db.Receptores.Add(receptor);
        return receptor;
    }

    private static DocumentoDetalleDto ToDetalle(Documento d) => new(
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
            .ToList());
}
