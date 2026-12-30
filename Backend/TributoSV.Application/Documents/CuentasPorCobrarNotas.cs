using System.Text.Json;
using FluentValidation;
using Microsoft.EntityFrameworkCore;
using TributoSV.Domain.Entities;
using TributoSV.Domain.Exceptions;

namespace TributoSV.Application.Documents;

public sealed partial class CuentasPorCobrarService
{
    public async Task<PagedResult<NotaCreditoDto>> NotasAsync(long id, string usuario, int page, int size, CancellationToken ct, string? buscar = null, string? estado = null)
    {
        var ccf = await _db.DocumentosDeCartera(usuario).AsNoTracking()
            .Where(d => d.Id == id && d.TipoDte == "03")
            .Select(d => new { d.CodigoGeneracion, d.NumeroControl }).SingleOrDefaultAsync(ct)
            ?? throw new NotFoundException("Comprobante de crédito fiscal no encontrado.");
        var codigo = ccf.CodigoGeneracion?.ToUpperInvariant();
        var query = _db.DocumentosDeCartera(usuario).AsNoTracking().Where(d => d.TipoDte == "05"
            && d.Relacionados.Any(r => r.TipoDocumento == "03" && r.TipoGeneracion == 2
                && r.NumeroDocumento.ToUpper() == codigo));
        if (TextoListado(buscar) is { } texto)
            query = query.Where(d => d.NumeroControl != null && d.NumeroControl.ToUpper().Contains(texto) || d.CodigoGeneracion != null && d.CodigoGeneracion.ToUpper().Contains(texto));
        if (estado == "PENDIENTE") query = query.Where(d => !_db.AplicacionesNotasCredito
            .Any(a => a.NotaId == d.Id && a.DocumentoId == id));
        if (estado == "APLICADA") query = query.Where(d => _db.AplicacionesNotasCredito
            .Any(a => a.NotaId == d.Id && a.DocumentoId == id && a.RetiradaEn == null));
        if (estado == "RETIRADA") query = query.Where(d => _db.AplicacionesNotasCredito
            .Any(a => a.NotaId == d.Id && a.DocumentoId == id && a.RetiradaEn != null));
        var total = await query.CountAsync(ct);
        (page, size) = Pagina(page, size, total);
        var filas = await query.OrderByDescending(d => d.FechaEmision).ThenByDescending(d => d.Id)
            .Skip((page - 1) * size).Take(size)
            .Select(d => new
            {
                d.Id, d.NumeroControl, d.CodigoGeneracion, d.FechaEmision, d.TotalPagar,
                Referencias = d.Relacionados.Count(),
                Aplicacion = _db.AplicacionesNotasCredito.Where(a => a.NotaId == d.Id && a.DocumentoId == id)
                    .Select(a => new { a.RetiradaEn, a.MotivoRetiro }).FirstOrDefault(),
            }).ToListAsync(ct);
        var items = filas.Select(n =>
        {
            var estado = n.Aplicacion is null ? "PENDIENTE" : n.Aplicacion.RetiradaEn is null ? "APLICADA" : "RETIRADA";
            var motivo = n.Referencias > 1 ? "La nota relaciona más de un CCF." : null;
            return new NotaCreditoDto(n.Id, n.NumeroControl, n.CodigoGeneracion, n.FechaEmision, n.TotalPagar,
                id, ccf.NumeroControl, null, null, estado, motivo, n.Aplicacion?.RetiradaEn, n.Aplicacion?.MotivoRetiro);
        }).ToList();
        return new(items, total, page, size);
    }

    public async Task<NotaCreditoDto> NotaAsync(long notaId, string usuario, CancellationToken ct)
    {
        var resolucion = await ResolverNotaAsync(notaId, usuario, ct);
        var (nota, destino, importe, motivo) = resolucion;
        var aplicacion = await _db.AplicacionesNotasCredito.AsNoTracking().SingleOrDefaultAsync(a => a.NotaId == notaId, ct);
        var aplicada = aplicacion is { RetiradaEn: null };
        var resumen = destino is null ? null : await ResumenAsync(destino.Id, usuario, ct);
        if (!aplicada && motivo is null && resumen is not null && importe > resumen.Saldo)
            motivo = "El importe de la nota supera el saldo pendiente del CCF.";
        return new(nota.Id, nota.NumeroControl, nota.CodigoGeneracion, nota.FechaEmision, importe,
            destino?.Id, destino?.NumeroControl, resumen?.Revision, resumen?.Saldo,
            aplicada ? "APLICADA" : aplicacion is null ? "PENDIENTE" : "RETIRADA",
            motivo, aplicacion?.RetiradaEn, aplicacion?.MotivoRetiro);
    }

    public async Task<ResultadoFinancieroDto> MutarNotaAsync(long notaId, string usuario, MutacionNotaRequest request, CancellationToken ct)
    {
        if (request.Accion is not ("aplicar" or "retirar"))
            throw new ValidationException("Indica si deseas aplicar o retirar la nota.");
        var (nota, destino, importe, noElegible) = await ResolverNotaAsync(notaId, usuario, ct);
        if (destino is null || noElegible is not null)
            throw new ConflictException(noElegible ?? "No se encontró el CCF relacionado.", "NOTA_NO_ELEGIBLE");

        var retirar = request.Accion == "retirar";
        return await RegistrarAsync(destino.Id, usuario, request.Revision, request.Clave,
            retirar ? "retirarNota" : "aplicarNota", new { notaId, request }, async documento =>
        {
            var actual = await _db.AplicacionesNotasCredito.SingleOrDefaultAsync(x => x.NotaId == notaId, ct);
            if (actual is not null && actual.DocumentoId != documento.Id)
                throw new ConflictException("La nota ya está vinculada a otro documento.", "NOTA_NO_ELEGIBLE");
            var antes = actual is null ? null : DatosNota(actual);
            var ahora = DateTime.UtcNow;
            string? motivo = null;
            if (retirar)
            {
                motivo = Motivo(request.Motivo);
                if (actual is null || actual.RetiradaEn.HasValue)
                    throw new ConflictException("La nota no tiene una aplicación vigente.", "NOTA_NO_APLICADA");
                actual.RetiradaEn = ahora;
                actual.RetiradaPor = usuario;
                actual.MotivoRetiro = motivo;
            }
            else
            {
                if (actual is { RetiradaEn: null })
                    throw new ConflictException("La nota ya está aplicada a este CCF.", "NOTA_APLICADA");
                var resumen = await ResumenAsync(documento.Id, usuario, ct);
                if (importe > resumen.Saldo)
                    throw new ConflictException("El importe de la nota supera el saldo pendiente del CCF.", "SALDO_INSUFICIENTE");
                if (actual is null)
                {
                    actual = new AplicacionNotaCredito { NotaId = notaId, DocumentoId = documento.Id };
                    _db.AplicacionesNotasCredito.Add(actual);
                }
                actual.Importe = importe;
                actual.Moneda = nota.TipoMoneda!.ToUpperInvariant();
                actual.AplicadaEn = ahora;
                actual.AplicadaPor = usuario;
                actual.RetiradaEn = null;
                actual.RetiradaPor = null;
                actual.MotivoRetiro = null;
            }
            return new Cambio(antes, () => DatosNota(actual), motivo);
        }, ct, notaId);
    }

    private async Task<ResolucionNota> ResolverNotaAsync(long id, string usuario, CancellationToken ct)
    {
        var nota = await _db.DocumentosDeCartera(usuario).AsNoTracking().Include(d => d.Relacionados).Include(d => d.Emisor).Include(d => d.Receptor)
            .SingleOrDefaultAsync(d => d.Id == id && d.TipoDte == "05", ct)
            ?? throw new NotFoundException("Nota de crédito no encontrada.");

        if (nota.Relacionados.Count > 1)
            return new(nota, null, nota.TotalPagar, "La nota relaciona más de un documento.");
        var referencia = nota.Relacionados.SingleOrDefault();
        if (referencia is not { TipoDocumento: "03", TipoGeneracion: 2, FechaEmision: not null }
            || !Guid.TryParseExact(referencia.NumeroDocumento, "D", out var uuid))
            return new(nota, null, nota.TotalPagar, "La nota debe identificar un único CCF electrónico.");
        var codigo = uuid.ToString("D").ToUpperInvariant();
        var candidatos = await _db.DocumentosDeCartera(usuario).AsNoTracking().Include(d => d.Emisor).Include(d => d.Receptor)
            .Where(d => d.TipoDte == "03" && d.CodigoGeneracion != null && d.CodigoGeneracion.ToUpper() == codigo)
            .Take(2).ToListAsync(ct);
        if (candidatos.Count != 1)
            return new(nota, null, nota.TotalPagar, "No se encontró un CCF relacionado que se pueda aplicar.");
        var ccf = candidatos[0];
        if (ccf.FechaEmision != referencia.FechaEmision || ccf.Ambiente != nota.Ambiente
            || string.IsNullOrEmpty(nota.TipoMoneda) || !string.Equals(ccf.TipoMoneda, nota.TipoMoneda, StringComparison.OrdinalIgnoreCase)
            || !MismaIdentidad(nota.Emisor.Nit, ccf.Emisor.Nit) || !MismoReceptor(nota.Receptor, ccf.Receptor))
            return new(nota, ccf, nota.TotalPagar, "Los datos fiscales de la nota no coinciden con el CCF.");

        var referencias = await _db.DocumentoItems.AsNoTracking().Where(i => i.DocumentoId == id)
            .Select(i => i.NumeroDocumento).ToListAsync(ct);
        if (referencias.Count == 0 || referencias.Any(r => !string.Equals(r, codigo, StringComparison.OrdinalIgnoreCase)))
            return new(nota, ccf, nota.TotalPagar, "Los ítems de la nota no coinciden con el CCF relacionado.");
        if (nota.JsonOriginal is null)
            return new(nota, ccf, nota.TotalPagar, "La nota no tiene contenido fiscal verificable.");
        using var json = JsonDocument.Parse(nota.JsonOriginal);
        var importe = json.RootElement.TryGetProperty("resumen", out var resumen)
            ? ReglasFinancieras.DecimalDe(resumen, "totalPagar") : null;
        if (importe is null or <= 0 || importe != nota.TotalPagar || decimal.Round(importe.Value, 2) != importe)
            return new(nota, ccf, nota.TotalPagar, "La nota no contiene un total a pagar válido.");
        return new(nota, ccf, importe.Value, null);
    }

    private static bool MismoReceptor(Receptor nota, Receptor ccf)
    {
        var nitNota = nota.Nit ?? (nota.TipoDocumento == "36" ? nota.NumDocumento : null);
        var nitCcf = ccf.Nit ?? (ccf.TipoDocumento == "36" ? ccf.NumDocumento : null);
        return nitNota is not null || nitCcf is not null
            ? MismaIdentidad(nitNota, nitCcf)
            : nota.TipoDocumento == ccf.TipoDocumento && MismaIdentidad(nota.NumDocumento, ccf.NumDocumento);
    }

    private static bool MismaIdentidad(string? izquierda, string? derecha)
    {
        static string Normalizar(string? valor) => (valor ?? "").Replace("-", "").Replace(" ", "");
        var identificador = Normalizar(izquierda);
        return identificador.Length > 0 && string.Equals(identificador, Normalizar(derecha), StringComparison.OrdinalIgnoreCase);
    }

    private static object DatosNota(AplicacionNotaCredito a) => new
    {
        a.Id, a.NotaId, a.DocumentoId, a.Importe, a.Moneda, a.AplicadaEn, a.AplicadaPor,
        a.RetiradaEn, a.RetiradaPor, a.MotivoRetiro,
    };

    private sealed record ResolucionNota(Documento Nota, Documento? Destino, decimal Importe, string? Motivo);
}
