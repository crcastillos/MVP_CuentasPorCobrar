using System.Security.Cryptography;
using System.Text.Json;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TributoSV.Domain.Entities;

namespace TributoSV.Api.Controllers;

public sealed record LineaCompraManual(string? Descripcion, decimal Cantidad, string? Unidad, decimal Importe, string? Destino);
public sealed record CapturaCompraManual(long ProveedorId, string? Tipo, string? NumeroDocumento, DateOnly FechaEmision,
    string? Moneda, decimal Total, decimal? Impuestos, decimal? Descuentos, decimal? Cargos, Guid? CodigoGeneracion,
    string? SeriePeriodo, string? EvidenciaDistincion, LineaCompraManual[]? Lineas, string? CondicionDocumentada = null);
public sealed record ConfirmarCompraManual(string Comprobante);

public sealed partial class ComprasController
{
    private sealed record RevisionManual(long EmpresaId, string UsuarioId, Guid Clave, CapturaCompraManual Captura);
    private readonly ITimeLimitedDataProtector comprobantesManuales =
        proteccion.CreateProtector("TributoSV.Compras.Manual.v1").ToTimeLimitedDataProtector();

    [HttpGet("proveedores")]
    public async Task<IActionResult> BuscarProveedores(string? buscar, CancellationToken ct, int page = 1, int pageSize = 25) =>
        Ok(await proveedores.ListarAsync((await EmpresaAsync(ct)).Id, buscar, true, page, pageSize, ct));

    [HttpPost("manual/previsualizar")]
    [RequestSizeLimit(1024 * 1024)]
    public async Task<IActionResult> PrevisualizarManual(CapturaCompraManual request, CancellationToken ct)
    {
        var empresa = await EmpresaAsync(ct);
        var captura = ValidarCaptura(request);
        var proveedor = await db.Proveedores.AsNoTracking().SingleOrDefaultAsync(x =>
            x.Id == captura.ProveedorId && x.EmpresaId == empresa.Id && x.Activo, ct);
        if (proveedor is null) throw Error("proveedorId", "Selecciona un proveedor activo de tu empresa.");
        var revision = new RevisionManual(empresa.Id, usuario.UserId!, Guid.NewGuid(), captura);
        var comprobante = comprobantesManuales.Protect(JsonSerializer.Serialize(revision), TimeSpan.FromMinutes(15));
        return Ok(new
        {
            comprobante, empresa = empresa.RazonSocial, proveedor = proveedor.Nombre,
            captura = new
            {
                captura.ProveedorId, captura.Tipo, captura.NumeroDocumento, captura.FechaEmision, captura.Moneda,
                captura.Total, captura.Impuestos, captura.Descuentos, captura.Cargos, captura.CodigoGeneracion,
                captura.SeriePeriodo, captura.EvidenciaDistincion, captura.CondicionDocumentada, totalExacto = DecimalExacto(captura.Total),
                impuestosExactos = DecimalExacto(captura.Impuestos), descuentosExactos = DecimalExacto(captura.Descuentos),
                cargosExactos = DecimalExacto(captura.Cargos),
                lineas = captura.Lineas!.Select(l => new { l.Descripcion, l.Cantidad, l.Unidad, l.Importe, l.Destino,
                    importeExacto = DecimalExacto(l.Importe) }).ToArray(),
            },
        });
    }

    [HttpPost("manual/confirmar")]
    [RequestSizeLimit(2 * 1024 * 1024)]
    public async Task<IActionResult> ConfirmarManual(ConfirmarCompraManual request, CancellationToken ct)
    {
        var empresa = await EmpresaAsync(ct);
        RevisionManual? revision;
        try { revision = JsonSerializer.Deserialize<RevisionManual>(comprobantesManuales.Unprotect(request.Comprobante)); }
        catch (Exception ex) when (ex is CryptographicException or FormatException or JsonException)
        { revision = null; }
        if (revision is null)
            return Conflict(new { codigo = "COMPRA_REVISION_VENCIDA", detail = "La revisión venció. Vuelve a revisar la captura." });
        if (revision.EmpresaId != empresa.Id || revision.UsuarioId != usuario.UserId)
            return Conflict(new { codigo = "COMPRA_REVISION_AJENA", detail = "La revisión pertenece a otra sesión." });

        var captura = revision.Captura;
        return await GuardarCompraAsync(new Compra
        {
            EmpresaId = empresa.Id, ProveedorId = captura.ProveedorId, Origen = Compra.Manual,
            Tipo = RecepcionCompra.TipoDocumento(captura.Tipo!), NumeroControl = captura.NumeroDocumento!, FechaEmision = captura.FechaEmision,
            Moneda = captura.Moneda!, Total = captura.Total, CodigoGeneracion = captura.CodigoGeneracion,
            Impuestos = captura.Impuestos, Descuentos = captura.Descuentos, Cargos = captura.Cargos,
            SeriePeriodo = captura.SeriePeriodo, EvidenciaDistincion = captura.EvidenciaDistincion,
            ClaveRevision = revision.Clave, ConfirmadoPor = revision.UsuarioId,
            Lineas = captura.Lineas!.Select((x, i) => new LineaCompra
            {
                Numero = i + 1, Descripcion = x.Descripcion!, Cantidad = x.Cantidad,
                Unidad = x.Unidad, Importe = x.Importe, Destino = x.Destino!,
            }).ToList(),
        }, ct, captura.CondicionDocumentada);
    }

    private static CapturaCompraManual ValidarCaptura(CapturaCompraManual request)
    {
        var tipo = TextoCompra(request.Tipo, "tipo", 60) ?? throw Error("tipo", "Ingresa el tipo de documento.");
        var numero = TextoCompra(request.NumeroDocumento, "numeroDocumento", 100)
            ?? throw Error("numeroDocumento", "Ingresa el número completo del documento.");
        var moneda = TextoCompra(request.Moneda, "moneda", 3)?.ToUpperInvariant();
        if (moneda is not { Length: 3 } || moneda.Any(c => !char.IsAsciiLetterUpper(c)))
            throw Error("moneda", "Ingresa el código de tres letras de la moneda documentada.");
        if (request.FechaEmision == default) throw Error("fechaEmision", "Ingresa la fecha de emisión.");
        if (request.CondicionDocumentada is not (null or "1" or "2" or "3"))
            throw Error("condicionDocumentada", "Selecciona una condición documentada.");
        if (request.CodigoGeneracion == Guid.Empty) throw Error("codigoGeneracion", "Ingresa el código de generación documentado.");
        var serie = TextoCompra(request.SeriePeriodo, "seriePeriodo", 60);
        var evidencia = TextoCompra(request.EvidenciaDistincion, "evidenciaDistincion", 500);
        if (serie is not null && evidencia is null)
            throw Error("evidenciaDistincion", "Documenta el respaldo de la serie o del período.");
        if (serie is not null && numero.Contains(serie, StringComparison.OrdinalIgnoreCase))
            throw Error("seriePeriodo", "La serie o el período ya aparece en el número del documento.");

        if (request.Lineas is not { Length: > 0 and <= 500 })
            throw Error("lineas", "Agrega entre una y 500 líneas.");
        var lineas = request.Lineas.Select((x, i) =>
        {
            var campo = $"lineas[{i}]";
            if (x is null) throw Error(campo, "Completa la línea.");
            if (x.Destino is not (LineaCompra.Inventario or LineaCompra.Gasto))
                throw Error($"{campo}.destino", "Elige el destino de esta línea.");
            if (x.Cantidad <= 0 || x.Cantidad >= 100000000000000m || decimal.Round(x.Cantidad, 4) != x.Cantidad)
                throw Error($"{campo}.cantidad", "Ingresa una cantidad positiva con hasta cuatro decimales.");
            ValidarImporte(x.Importe, $"{campo}.importe");
            return x with
            {
                Descripcion = TextoCompra(x.Descripcion, $"{campo}.descripcion", 500) ??
                    throw Error($"{campo}.descripcion", "Ingresa la descripción de la línea."),
                Unidad = TextoCompra(x.Unidad, $"{campo}.unidad", 60) ??
                    throw Error($"{campo}.unidad", "Ingresa la unidad documentada."),
            };
        }).ToArray();
        ValidarImporte(request.Total, "total");
        ValidarImporte(request.Impuestos, "impuestos");
        ValidarImporte(request.Descuentos, "descuentos");
        ValidarImporte(request.Cargos, "cargos");
        if (lineas.Sum(x => x.Importe) + (request.Impuestos ?? 0) - (request.Descuentos ?? 0) + (request.Cargos ?? 0) != request.Total)
            throw Error("total", "Los importes no coinciden con el total de la factura. Revisa la captura.");
        return request with
        {
            Tipo = tipo, NumeroDocumento = numero, Moneda = moneda,
            SeriePeriodo = serie, EvidenciaDistincion = evidencia, Lineas = lineas,
        };
    }

    private static void ValidarImporte(decimal? importe, string campo)
    {
        if (importe is { } valor && (valor < 0 || valor >= 10000000000000000m || valor.Scale > 2))
            throw Error(campo, "Ingresa un importe no negativo con hasta dos decimales.");
    }

    private static string? TextoCompra(string? valor, string campo, int max)
    {
        var texto = valor?.Trim();
        if (string.IsNullOrEmpty(texto)) return null;
        if (texto.Length > max || texto.Any(char.IsControl))
            throw Error(campo, $"Ingresa hasta {max} caracteres en una línea.");
        return texto;
    }

    private async Task<IActionResult> GuardarCompraAsync(Compra compra, CancellationToken ct, string? condicionDocumentada)
    {
        ValidarImporte(compra.Total, "total");
        compra.NumeroNormalizado = RecepcionCompra.Normalizar(compra.NumeroControl);
        compra.SerieNormalizada = RecepcionCompra.Normalizar(compra.SeriePeriodo) ?? "";
        await using var tx = await db.IniciarTransaccionAsync(ct);
        if (compra.CodigoGeneracion is { } codigo)
            await RecepcionCompra.BloquearAsync(db, FormattableString.Invariant($"compra-dte:{compra.EmpresaId}:{codigo}"), ct);
        await RecepcionCompra.BloquearProveedorAsync(db, compra.EmpresaId, compra.ProveedorId, ct);
        var compras = db.Compras.AsNoTracking().Where(x => x.EmpresaId == compra.EmpresaId);
        if (compra.ClaveRevision is { } clave)
        {
            var existente = await compras.Where(x => x.ClaveRevision == clave && x.ConfirmadoPor == compra.ConfirmadoPor)
                .Select(x => (long?)x.Id).SingleOrDefaultAsync(ct);
            if (existente.HasValue) return Ok(new { compraId = existente.Value });
        }

        await db.Database.ExecuteSqlInterpolatedAsync(
            $"SELECT id FROM proveedores WHERE empresa_id = {compra.EmpresaId} AND id = {compra.ProveedorId} FOR SHARE", ct);
        if (!await db.Proveedores.AnyAsync(x => x.EmpresaId == compra.EmpresaId && x.Id == compra.ProveedorId &&
            (compra.Origen == Compra.Manual ? x.Activo : x.Nrc == compra.NrcEmisor &&
                (x.Nit == compra.IdentificadorEmisor || x.Dui == compra.IdentificadorEmisor)), ct))
            throw Error("proveedorId", "La ficha del proveedor cambió. Vuelve a revisar el documento.");

        if (await BuscarConflictoCompraAsync(compra, ct) is { } conflicto) return conflicto;
        compra.ConfirmadoEnUtc = DateTime.UtcNow;
        compra.CuentaPorPagar = new CuentaPorPagar
        {
            EmpresaId = compra.EmpresaId, Compra = compra, Estado = EstadoInicialCxP(compra),
            CondicionDocumentada = condicionDocumentada,
            CondicionOperacionId = await CondicionCatalogoCxP(condicionDocumentada, ct),
        };
        db.Compras.Add(compra);
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return CreatedAtAction(nameof(Consultar), new { id = compra.Id }, new { compraId = compra.Id });
    }

    private async Task<IActionResult?> BuscarConflictoCompraAsync(Compra compra, CancellationToken ct)
    {
        var compras = db.Compras.AsNoTracking().Where(x => x.EmpresaId == compra.EmpresaId && x.Id != compra.Id);
        if (compra.CodigoGeneracion.HasValue)
        {
            var mismoDte = await compras.Include(x => x.Lineas).SingleOrDefaultAsync(x => x.CodigoGeneracion == compra.CodigoGeneracion, ct);
            if (mismoDte is not null) return await ResolverDuplicadoAsync(mismoDte, compra, ct);
        }

        var candidatas = await compras.Include(x => x.Lineas)
            .Where(x => x.ProveedorId == compra.ProveedorId && x.Tipo == compra.Tipo &&
                ((x.NumeroNormalizado ?? x.NumeroControl.ToUpper()) == compra.NumeroNormalizado ||
                 (x.FechaEmision == compra.FechaEmision && x.Total == compra.Total && x.Moneda == compra.Moneda) ||
                 (x.NumeroNormalizado ?? x.NumeroControl.ToUpper()).Replace("-", "").Replace("/", "").Replace(".", "").Replace(" ", "") ==
                    RecepcionCompra.ReferenciaCompacta(compra.NumeroNormalizado!)))
            .OrderByDescending(x => x.Id).ToListAsync(ct);
        foreach (var previa in candidatas)
        {
            var mismoNumero = RecepcionCompra.Normalizar(previa.NumeroControl) == compra.NumeroNormalizado;
            if (mismoNumero && (previa.SerieNormalizada ?? "") == compra.SerieNormalizada)
                return await ResolverDuplicadoAsync(previa, compra, ct);
        }
        if (candidatas.Count > 0)
        {
            var sinDistincion = candidatas.FirstOrDefault(x => string.IsNullOrEmpty(compra.EvidenciaDistincion) ||
                (RecepcionCompra.Normalizar(x.NumeroControl) == compra.NumeroNormalizado && string.IsNullOrEmpty(compra.SerieNormalizada)));
            if (sinDistincion is not null)
                return Coincidencia("COMPRA_COINCIDENCIA_PROBABLE", "Encontramos una compra similar. Compara los documentos antes de continuar.", sinDistincion);
        }
        return null;
    }

    private async Task<IActionResult> ResolverDuplicadoAsync(Compra anterior, Compra nueva, CancellationToken ct)
    {
        var unidades = new Dictionary<string, string>();
        if (anterior.Origen != nueva.Origen)
        {
            var dte = anterior.Origen == Compra.Json ? anterior : nueva;
            var codigos = dte.Lineas.Select(x => x.Unidad).OfType<string>().Distinct().ToArray();
            if (codigos.Length > 0)
                unidades = await db.UnidadesMedida.Where(x => codigos.Contains(x.Codigo))
                    .ToDictionaryAsync(x => x.Codigo, x => x.Nombre, ct);
        }
        return Coinciden(anterior, nueva, unidades)
            ? Coincidencia("COMPRA_REGISTRADA", "Esta compra ya está registrada.", anterior)
            : Coincidencia("COMPRA_DATOS_DISTINTOS", "Ya hay una compra con esta referencia y los datos no coinciden. Revisa el documento.", anterior);
    }

    private IActionResult Coincidencia(string codigo, string detail, Compra anterior) =>
        Conflict(new { codigo, detail, recursoId = anterior.Id, compra = new { tipo = RecepcionCompra.TipoVisible(anterior), numeroDocumento = anterior.NumeroControl,
            anterior.FechaEmision, anterior.Moneda, anterior.Total, totalExacto = DecimalExacto(anterior.Total), anterior.Origen, anterior.SeriePeriodo } });

    private static bool Coinciden(Compra anterior, Compra nueva, IReadOnlyDictionary<string, string> unidades)
    {
        if (anterior.ProveedorId != nueva.ProveedorId || anterior.Tipo != nueva.Tipo ||
            RecepcionCompra.Normalizar(anterior.NumeroControl) != RecepcionCompra.Normalizar(nueva.NumeroControl) ||
            anterior.FechaEmision != nueva.FechaEmision || anterior.Moneda != nueva.Moneda || anterior.Total != nueva.Total ||
            (anterior.CodigoGeneracion.HasValue && nueva.CodigoGeneracion.HasValue && anterior.CodigoGeneracion != nueva.CodigoGeneracion))
            return false;

        var mismoOrigen = anterior.Origen == nueva.Origen;
        if (mismoOrigen && (anterior.Version != nueva.Version || anterior.Ambiente != nueva.Ambiente ||
            anterior.IdentificadorEmisor != nueva.IdentificadorEmisor || anterior.NrcEmisor != nueva.NrcEmisor ||
            anterior.Descuentos != nueva.Descuentos || anterior.Impuestos != nueva.Impuestos || anterior.Cargos != nueva.Cargos ||
            anterior.SerieNormalizada != nueva.SerieNormalizada && !string.IsNullOrEmpty(anterior.SerieNormalizada)))
            return false;
        if (anterior.Lineas.Count == 0) return true;
        // Una línea de DTE puede excluir impuestos u otros montos de la factura. Se compara
        // el importe entre orígenes si ambos desgloses corresponden directamente al total.
        var importesComparables = mismoOrigen || (SumaLineasCoincideConTotal(anterior) && SumaLineasCoincideConTotal(nueva));
        return anterior.Lineas.Count == nueva.Lineas.Count &&
            anterior.Lineas.OrderBy(x => x.Numero).Zip(nueva.Lineas.OrderBy(x => x.Numero)).All(p =>
                p.First.Cantidad == p.Second.Cantidad && p.First.Destino == p.Second.Destino &&
                (!importesComparables || p.First.Importe is null || p.Second.Importe is null || p.First.Importe == p.Second.Importe) &&
                UnidadesCoinciden(p.First.Unidad, p.Second.Unidad, mismoOrigen, unidades) &&
                (!mismoOrigen || (p.First.Numero == p.Second.Numero && p.First.Descripcion == p.Second.Descripcion)));
    }

    private static bool SumaLineasCoincideConTotal(Compra compra) =>
        compra.Lineas.All(x => x.Importe.HasValue) && compra.Lineas.Sum(x => x.Importe) == compra.Total &&
        (compra.Cargos ?? 0) == 0 && (compra.Impuestos ?? 0) == 0 && (compra.Descuentos ?? 0) == 0;

    private static bool UnidadesCoinciden(string? anterior, string? nueva, bool mismoOrigen, IReadOnlyDictionary<string, string> unidades)
    {
        if (anterior is null || nueva is null) return true;
        if (!mismoOrigen && anterior.All(char.IsAsciiDigit) != nueva.All(char.IsAsciiDigit))
        {
            var (codigo, texto) = anterior.All(char.IsAsciiDigit) ? (anterior, nueva) : (nueva, anterior);
            return !unidades.TryGetValue(codigo, out var nombre) || RecepcionCompra.Normalizar(nombre) == RecepcionCompra.Normalizar(texto);
        }
        return RecepcionCompra.Normalizar(anterior) == RecepcionCompra.Normalizar(nueva);
    }
}
