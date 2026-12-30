using System.Globalization;
using System.Text.Json;
using FluentValidation;
using Microsoft.EntityFrameworkCore;
using TributoSV.Domain.Entities;
using TributoSV.Domain.Exceptions;

namespace TributoSV.Application.Documents;

public sealed partial class CuentasPorCobrarService
{
    public async Task<IReadOnlyList<AjusteRetornoDto>> AjustesRetornoAsync(long id, string usuario, CancellationToken ct)
    {
        var empresa = _db.EmpresaCarteraId ?? throw new NotFoundException("Venta no encontrada.");
        if (!await _db.DocumentosDeCartera(usuario).AnyAsync(d => d.Id == id && d.EmpresaId == empresa, ct))
            throw new NotFoundException("Venta no encontrada.");
        var ajustes = await _db.Set<AjusteRetorno>().AsNoTracking().Where(a => a.EmpresaId == empresa && a.DocumentoId == id)
            .OrderBy(a => a.Id).ToListAsync(ct);
        return ajustes.Select(a => new AjusteRetornoDto(a.Id, a.RespaldoId, a.Importe.ToString("0.00", CultureInfo.InvariantCulture),
            a.Estado, a.ExcedenteInicial.ToString("0.00", CultureInfo.InvariantCulture), a.Evidencia, a.ActorId, a.RegistradoEnUtc)).ToArray();
    }
    public Task<ResultadoFinancieroDto> AjustarRetornoAsync(long id, string usuario, AjustarRetornoRequest solicitud, CancellationToken ct)
        => RegistrarAsync(id, usuario, solicitud.Revision, solicitud.Clave, "ajustarRetorno", solicitud, async documento =>
        {
            var empresa = _db.EmpresaCarteraId ?? throw new NotFoundException("Venta no encontrada.");
            if (documento.TipoDte != "01" || documento.CodigoGeneracion is null || documento.JsonOriginal is null || documento.TipoMoneda is null)
                throw new ConflictException("El retorno requiere una factura original completa.", "AJUSTE_AMBIGUO");
            var evidencia = Texto(solicitud.Evidencia, 500, "evidencia") ?? throw new ValidationException("Documenta la atribución fiscal del importe.");
            if (solicitud.Importe is not { } texto || !DteValidation.TotalPagarExacto(texto) ||
                !decimal.TryParse(texto, NumberStyles.Float, CultureInfo.InvariantCulture, out var importe) || importe <= 0)
                throw new ValidationException("Indica un importe exacto positivo con hasta dos decimales.");
            var respaldo = await _db.Set<RespaldoFiscalDevolucion>().AsNoTracking()
                .SingleOrDefaultAsync(r => r.EmpresaId == empresa && r.Id == solicitud.RespaldoId, ct)
                ?? throw new NotFoundException("Respaldo no encontrado.");
            if (respaldo.Tipo != "retorno" || respaldo.Version != 1 || respaldo.Ambiente != documento.Ambiente)
                throw new ConflictException("El respaldo no es un retorno compatible con esta factura.", "AJUSTE_AMBIGUO");
            if (await _db.Set<AjusteRetorno>().AnyAsync(a => a.EmpresaId == empresa && a.DocumentoId == id && a.RespaldoId == respaldo.Id, ct))
                throw new ConflictException("Este retorno ya se registró para la factura.", "AJUSTE_DUPLICADO");
            using var json = JsonDocument.Parse(respaldo.Contenido);
            var raiz = json.RootElement;
            var referencias = raiz.GetProperty("documentoRelacionado").EnumerateArray().ToArray();
            var referenciasOriginal = referencias.Where(r => string.Equals(r.GetProperty("codigoGeneracion").GetString(), documento.CodigoGeneracion, StringComparison.OrdinalIgnoreCase)).ToArray();
            if (referenciasOriginal.Length != 1 || referenciasOriginal[0].GetProperty("tipoDocumento").GetString() != "01" ||
                referenciasOriginal[0].GetProperty("fechaEmision").GetString() != documento.FechaEmision.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture) ||
                raiz.GetProperty("identificacion").GetProperty("tipoMoneda").GetString() != documento.TipoMoneda)
                throw new ConflictException("El retorno no acredita un importe individual inequívoco para esta factura.", "AJUSTE_AMBIGUO");
            var total = raiz.GetProperty("resumen").GetProperty("totalPagar");
            if (total.ValueKind != JsonValueKind.Number || !DteValidation.TotalPagarExacto(total.GetRawText()) ||
                !total.TryGetDecimal(out var totalFiscal))
                throw new ConflictException("El importe no coincide con el total fiscal comprobable del retorno.", "AJUSTE_AMBIGUO");
            var lineas = raiz.GetProperty("cuerpoDocumento").EnumerateArray().ToArray();
            if (lineas.Select(l => l.GetProperty("numItem").GetInt32()).Distinct().Count() != lineas.Length)
                throw new ConflictException("El retorno tiene renglones fiscales duplicados.", "AJUSTE_AMBIGUO");
            var resumenFiscal = raiz.GetProperty("resumen");
            static decimal Numero(JsonElement elemento, string nombre) => elemento.GetProperty(nombre).ValueKind == JsonValueKind.Null
                ? 0m : elemento.GetProperty(nombre).GetDecimal();
            var tributos = resumenFiscal.GetProperty("tributos");
            if (Numero(resumenFiscal, "totalNoSuj") != lineas.Sum(l => Numero(l, "ventaNoSuj")) ||
                Numero(resumenFiscal, "totalExenta") != lineas.Sum(l => Numero(l, "ventaExenta")) ||
                Numero(resumenFiscal, "totalGravada") != lineas.Sum(l => Numero(l, "ventaGravada")) ||
                Numero(resumenFiscal, "subTotalVentas") != Numero(resumenFiscal, "totalNoSuj") + Numero(resumenFiscal, "totalExenta") + Numero(resumenFiscal, "totalGravada") ||
                (tributos.ValueKind != JsonValueKind.Null && tributos.GetArrayLength() != 0) ||
                Numero(resumenFiscal, "totalSeguro") != 0m || Numero(resumenFiscal, "totalFlete") != 0m ||
                Numero(resumenFiscal, "ivaRete") != 0m || Numero(resumenFiscal, "reteRenta") != 0m ||
                Numero(resumenFiscal, "totalNoGravado") != 0m || Numero(resumenFiscal, "totalCompraExcluidos") != 0m ||
                Numero(resumenFiscal, "montoTotalOperacion") != Numero(resumenFiscal, "subTotalVentas") || totalFiscal != Numero(resumenFiscal, "montoTotalOperacion"))
                throw new ConflictException("Los importes fiscales no permiten comprobar el ajuste sin revisión.", "AJUSTE_AMBIGUO");
            var coberturas = await _db.Set<CoberturaFiscalDevolucion>().AsNoTracking()
                .Where(c => c.EmpresaId == empresa && c.RespaldoId == respaldo.Id && c.Activa)
                .Select(c => new { c.DocumentoOriginalId, Codigo = _db.Documentos.Where(d => d.EmpresaId == empresa && d.Id == c.DocumentoOriginalId).Select(d => d.CodigoGeneracion).SingleOrDefault(), c.NumeroItemFiscal, c.Cantidad }).ToListAsync(ct);
            if (lineas.Length == 0 || lineas.Any(l =>
                referencias.Count(r => r.GetProperty("tipoDocumento").GetString() == "01" && string.Equals(r.GetProperty("codigoGeneracion").GetString(), l.GetProperty("codigoGeneracion").GetString(), StringComparison.OrdinalIgnoreCase)) != 1 ||
                coberturas.Any(c => c.NumeroItemFiscal == l.GetProperty("numItem").GetInt32() && !string.Equals(c.Codigo, l.GetProperty("codigoGeneracion").GetString(), StringComparison.OrdinalIgnoreCase)) ||
                coberturas.Where(c => c.NumeroItemFiscal == l.GetProperty("numItem").GetInt32()).Sum(c => c.Cantidad ?? 0m) != l.GetProperty("cantidad").GetDecimal()))
                throw new ConflictException("La cobertura fiscal completa no es inequívoca para este documento.", "AJUSTE_AMBIGUO");
            var atribuible = lineas.Where(l => string.Equals(l.GetProperty("codigoGeneracion").GetString(), documento.CodigoGeneracion, StringComparison.OrdinalIgnoreCase))
                .Sum(l => Numero(l, "ventaNoSuj") + Numero(l, "ventaExenta") + Numero(l, "ventaGravada"));
            if (atribuible != importe || atribuible > documento.TotalPagar || atribuible > totalFiscal ||
                coberturas.Any(c => c.DocumentoOriginalId == id && !string.Equals(c.Codigo, documento.CodigoGeneracion, StringComparison.OrdinalIgnoreCase)))
                throw new ConflictException("El importe no coincide con los renglones atribuibles a esta factura.", "AJUSTE_AMBIGUO");
            var acumulado = await _db.Set<AjusteRetorno>().Where(a => a.EmpresaId == empresa && a.DocumentoId == id).SumAsync(a => a.Importe, ct);
            if (acumulado + importe > documento.TotalPagar)
                throw new ConflictException("Los retornos superan el importe fiscal original.", "AJUSTE_AMBIGUO");
            var saldo = (await ResumenAsync(id, usuario, ct)).Saldo;
            var excedente = Math.Max(0m, importe - Math.Max(0m, saldo));
            var ajuste = new AjusteRetorno { EmpresaId = empresa, DocumentoId = id, RespaldoId = respaldo.Id,
                Importe = importe, ExcedenteInicial = excedente, Estado = excedente > 0 ? "por_conciliar" : "aplicado",
                Evidencia = evidencia, ActorId = usuario, RegistradoEnUtc = DateTime.UtcNow };
            _db.Set<AjusteRetorno>().Add(ajuste);
            return new Cambio(null, () => new { ajuste.Id, ajuste.RespaldoId, ajuste.Importe, ajuste.Estado, ajuste.ExcedenteInicial, ajuste.Evidencia }, evidencia, Ajuste: ajuste);
        }, ct, bloquearRespaldo: true);
}

public sealed record AjusteRetornoDto(long Id, long RespaldoId, string Importe, string Estado,
    string ExcedenteInicial, string Evidencia, string ActorId, DateTime RegistradoEnUtc);
