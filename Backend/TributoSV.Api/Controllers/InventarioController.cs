using System.Data;
using System.Security.Cryptography;
using System.Text.Json;
using System.Text.Json.Serialization;
using FluentValidation;
using FluentValidation.Results;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using TributoSV.Application.Common.Interfaces;
using TributoSV.Domain.Entities;
using TributoSV.Domain.Exceptions;
using TributoSV.Infrastructure.Identity;
using TributoSV.Infrastructure.Persistence;
using TributoSV.Infrastructure.Persistence.Configurations;

namespace TributoSV.Api.Controllers;

public sealed record RecibirLinea(long ProductoId, long EstanteId,
    [property: JsonNumberHandling(JsonNumberHandling.AllowReadingFromString)] decimal Cantidad,
    [property: JsonNumberHandling(JsonNumberHandling.AllowReadingFromString)] decimal? CostoUnitario,
    string? Lote, DateOnly? Caducidad, string[]? Series, string? PaisCodigo, string? Control);
public sealed record ConfirmarIngreso(Guid Clave, DateOnly FechaRecepcion, long? CompraId, long? ProveedorId,
    RecibirLinea[] Lineas, string? Aprobacion,
    // Omitir campos nuevos nulos conserva la huella de los ingresos anteriores.
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] string? TipoDocumentoRespaldo,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] string? NumeroDocumentoRespaldo,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] string? Observacion);

[ApiController]
[Route("api/inventario")]
[Authorize(Policy = RequisitoAccesoCuenta.Inventario)]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class InventarioController(AppDbContext db, AccesoCuenta acceso, ICurrentUserService usuario,
    IDataProtectionProvider proteccion) : ControllerBase
{
    private readonly ITimeLimitedDataProtector revisiones =
        proteccion.CreateProtector("TributoSV.Inventario.Caducidad.v1").ToTimeLimitedDataProtector();

    private sealed record Diferencia(int Linea, long ProductoId, string Lote, DateOnly Capturada, DateOnly[] Registradas);

    [HttpGet("opciones")]
    public async Task<IActionResult> Opciones(CancellationToken ct)
    {
        var empresa = await EmpresaAsync(ct);
        return Ok(new
        {
            productos = await db.Productos.AsNoTracking().Where(x => x.EmpresaId == empresa &&
                (x.TipoControlInventario == "NINGUNO" || x.TipoControlInventario == "LOTE" || x.TipoControlInventario == "SERIE"))
                .OrderBy(x => x.Codigo).Select(x => new { x.Id, x.Codigo, x.Nombre, control = x.TipoControlInventario }).ToListAsync(ct),
            estantes = await db.Estantes.AsNoTracking().Where(x => x.Bodega.EmpresaId == empresa && x.Bodega.Activo && x.Activo)
                .OrderBy(x => x.Bodega.Codigo).ThenBy(x => x.Codigo)
                .Select(x => new { x.Id, x.Codigo, x.Nombre, bodega = x.Bodega.Nombre }).ToListAsync(ct),
            paises = await db.Paises.AsNoTracking().Where(x => x.Activo).OrderBy(x => x.Nombre)
                .Select(x => new { x.Codigo, x.Nombre }).ToListAsync(ct),
            compras = await db.Compras.AsNoTracking().Where(x => x.EmpresaId == empresa).OrderByDescending(x => x.Id)
                .Select(x => new { x.Id, x.Tipo, x.NumeroControl, x.FechaEmision, proveedor = x.Proveedor.Nombre }).ToListAsync(ct),
            proveedores = await db.Proveedores.AsNoTracking().Where(x => x.EmpresaId == empresa && x.Activo)
                .OrderBy(x => x.Nombre).Select(x => new { x.Id, x.Nombre }).ToListAsync(ct),
        });
    }

    [HttpGet("existencias")]
    public async Task<IActionResult> Existencias(long? productoId, long? estanteId, CancellationToken ct)
    {
        var consulta = db.Existencias(await EmpresaAsync(ct));
        if (productoId is { } p) consulta = consulta.Where(x => x.ProductoId == p);
        if (estanteId is { } e) consulta = consulta.Where(x => x.EstanteId == e);
        var saldos = await consulta
            .GroupBy(x => new { x.ProductoId, x.Producto.Codigo, Producto = x.Producto.Nombre, x.EstanteId,
                Estante = x.Estante.Codigo, Bodega = x.Estante.Bodega.Nombre })
            .OrderBy(x => x.Key.Codigo).ThenBy(x => x.Key.Bodega).ThenBy(x => x.Key.Estante)
            .Select(x => new { x.Key.ProductoId, x.Key.Codigo, x.Key.Producto, x.Key.EstanteId, x.Key.Estante,
                x.Key.Bodega, Cantidad = x.Sum(l => l.Cantidad) }).ToListAsync(ct);
        return Ok(saldos);
    }

    [HttpGet("existencias/detalle")]
    public async Task<IActionResult> DetalleExistencias(long productoId, long estanteId, CancellationToken ct) =>
        Ok(await Detalles(db.Existencias(await EmpresaAsync(ct))
            .Where(x => x.ProductoId == productoId && x.EstanteId == estanteId)).ToListAsync(ct));

    [HttpGet("kardex/filtros")]
    public async Task<IActionResult> FiltrosKardex(CancellationToken ct)
    {
        var empresa = await EmpresaAsync(ct);
        return Ok(new
        {
            productos = await db.Productos.AsNoTracking().Where(x => x.EmpresaId == empresa)
                .OrderBy(x => x.Codigo).Select(x => new { x.Id, x.Codigo, x.Nombre }).ToListAsync(ct),
            bodegas = await db.Bodegas.AsNoTracking().Where(x => x.EmpresaId == empresa)
                .OrderBy(x => x.Codigo).Select(x => new { x.Id, x.Codigo, x.Nombre }).ToListAsync(ct),
            estantes = await db.Estantes.AsNoTracking().Where(x => x.Bodega.EmpresaId == empresa)
                .OrderBy(x => x.Codigo).Select(x => new { x.Id, x.BodegaId, x.Codigo, x.Nombre }).ToListAsync(ct),
        });
    }

    [HttpGet("kardex")]
    public async Task<IActionResult> Kardex(long productoId, long? bodegaId, long? estanteId,
        DateOnly? desde, DateOnly? hasta, long? despuesDe, CancellationToken ct, int? porPagina = null)
    {
        if (desde > hasta) throw Error("periodo", "La fecha inicial debe ser anterior o igual a la fecha final.");
        var empresa = await EmpresaAsync(ct);
        await using var tx = await db.IniciarTransaccionAsync(ct, IsolationLevel.RepeatableRead);
        if (!await db.Productos.AnyAsync(x => x.Id == productoId && x.EmpresaId == empresa, ct))
            return NotFound();
        if (bodegaId is { } b && !await db.Bodegas.AnyAsync(x => x.Id == b && x.EmpresaId == empresa, ct))
            return NotFound();
        if (estanteId is { } e && !await db.Estantes.AnyAsync(x => x.Id == e && x.Bodega.EmpresaId == empresa
            && (bodegaId == null || x.BodegaId == bodegaId), ct))
            return NotFound();

        var alcance = db.Existencias(empresa).Where(x => x.ProductoId == productoId);
        if (bodegaId is { } bodega) alcance = alcance.Where(x => x.BodegaId == bodega);
        if (estanteId is { } estante) alcance = alcance.Where(x => x.EstanteId == estante);
        var periodo = alcance;
        var saldoInicial = 0m;
        if (desde is { } inicial)
        {
            saldoInicial = await alcance.Where(x => x.Ingreso.FechaRecepcion < inicial).SumAsync(x => x.Cantidad, ct);
            periodo = periodo.Where(x => x.Ingreso.FechaRecepcion >= inicial);
        }
        if (hasta is { } final) periodo = periodo.Where(x => x.Ingreso.FechaRecepcion <= final);
        var saldoCierre = saldoInicial + await periodo.SumAsync(x => x.Cantidad, ct);
        var acumulado = saldoInicial;
        var pagina = periodo;
        if (despuesDe is { } cursor)
        {
            var limite = await periodo.Where(x => x.Id == cursor)
                .Select(x => new { x.Ingreso.FechaRecepcion, x.Ingreso.ConfirmadoEnUtc, x.IngresoId, x.Id })
                .SingleOrDefaultAsync(ct);
            if (limite is null) throw Error("pagina", "Actualiza la consulta para volver a la primera página.");
            // La tupla coincide con OrdenPeps. El cursor solo señala una línea del alcance filtrado.
            pagina = periodo.Where(x => x.Ingreso.FechaRecepcion > limite.FechaRecepcion
                || (x.Ingreso.FechaRecepcion == limite.FechaRecepcion && (x.Ingreso.ConfirmadoEnUtc > limite.ConfirmadoEnUtc
                || (x.Ingreso.ConfirmadoEnUtc == limite.ConfirmadoEnUtc && (x.IngresoId > limite.IngresoId
                || (x.IngresoId == limite.IngresoId && x.Id > limite.Id))))));
            acumulado = saldoCierre - await pagina.SumAsync(x => x.Cantidad, ct);
        }

        var tamano = porPagina is 10 or 20 or 50 ? porPagina.Value : 25;
        var total = await periodo.CountAsync(ct);
        var filas = await OrdenPeps(pagina).Take(tamano + 1)
            .Select(x => new
            {
                x.Id, x.IngresoId, x.Ingreso.CompraId, x.Ingreso.FechaRecepcion,
                x.Producto.Codigo, Producto = x.Producto.Nombre, Bodega = x.Estante.Bodega.Nombre, Estante = x.Estante.Codigo,
                x.Cantidad, x.CostoUnitario, x.Lote, x.Caducidad, x.Serie,
            }).ToListAsync(ct);
        var movimientos = filas.Take(tamano).Select(x => new
        {
            x.Id, x.IngresoId, x.CompraId, x.FechaRecepcion, x.Codigo, x.Producto, x.Bodega, x.Estante,
            Cantidad = DecimalTexto(x.Cantidad), CostoUnitario = DecimalTexto(x.CostoUnitario),
            Saldo = DecimalTexto(acumulado += x.Cantidad), x.Lote, x.Caducidad, x.Serie,
        }).ToList();
        return Ok(new
        {
            SaldoInicial = DecimalTexto(saldoInicial), SaldoCierre = DecimalTexto(saldoCierre), movimientos, total,
            Siguiente = filas.Count > tamano ? movimientos[^1].Id : (long?)null,
        });
    }

    // PEPS usa la fecha de recepción. La caducidad es un dato independiente de la prioridad.
    internal static IOrderedQueryable<LineaIngresoInventario> OrdenPeps(IQueryable<LineaIngresoInventario> lineas) =>
        lineas.OrderBy(x => x.Ingreso.FechaRecepcion).ThenBy(x => x.Ingreso.ConfirmadoEnUtc)
            .ThenBy(x => x.IngresoId).ThenBy(x => x.Id);

    private static string DecimalTexto(decimal valor) => valor.ToString(System.Globalization.CultureInfo.InvariantCulture);

    [HttpGet("ingresos/{id:long}")]
    public async Task<IActionResult> Consultar(long id, CancellationToken ct)
    {
        var empresa = await EmpresaAsync(ct);
        var ingreso = await db.IngresosInventario.AsNoTracking().Where(x => x.EmpresaId == empresa && x.Id == id)
            .Select(x => new
            {
                x.Id, x.FechaRecepcion, x.CompraId, x.ProveedorId, x.ConfirmadoEnUtc, x.Observacion,
                TipoDte = x.Compra == null ? null : x.Compra.Tipo,
                TipoDocumentoRespaldo = x.TipoDocumentoRespaldo,
                NumeroDocumentoRespaldo = x.Compra == null ? x.NumeroDocumentoRespaldo : x.Compra.NumeroControl,
                Proveedor = x.Compra != null ? x.Compra.Proveedor.Nombre : x.Proveedor == null ? null : x.Proveedor.Nombre,
            }).SingleOrDefaultAsync(ct);
        if (ingreso is null) return NotFound();
        return Ok(new { ingreso.Id, ingreso.FechaRecepcion, ingreso.CompraId, ingreso.ProveedorId, ingreso.ConfirmadoEnUtc,
            ingreso.TipoDte, ingreso.TipoDocumentoRespaldo, ingreso.NumeroDocumentoRespaldo, ingreso.Proveedor, ingreso.Observacion,
            lineas = await Detalles(db.Existencias(empresa).Where(x => x.IngresoId == id)).ToListAsync(ct) });
    }

    [HttpPost("ingresos")]
    public async Task<IActionResult> Confirmar(ConfirmarIngreso request, CancellationToken ct)
    {
        var empresa = await EmpresaAsync(ct);
        var actor = usuario.UserId!;
        if (request.Clave == Guid.Empty || request.FechaRecepcion == default || request.Lineas is not { Length: > 0 })
            throw Error("ingreso", "Indica la fecha de recepción y agrega al menos una línea.");
        if (request.Lineas.Any(x => x is null))
            throw Error("ingreso", "Revisa las líneas del ingreso.");
        request = NormalizarRespaldo(request);
        var huella = Huella(request with { Aprobacion = null });
        await using var tx = await db.IniciarTransaccionAsync(ct);
        await db.Database.ExecuteSqlInterpolatedAsync(
            $"SELECT pg_advisory_xact_lock(hashtextextended({$"inventario:{empresa}:{request.Clave}"}, 0))", ct);
        var anterior = await db.IngresosInventario.AsNoTracking().SingleOrDefaultAsync(x => x.EmpresaId == empresa && x.Clave == request.Clave, ct);
        if (anterior is not null)
        {
            if (anterior.Huella != huella)
                throw new ConflictException("Esta confirmación ya se usó con otros datos. Revisa el ingreso registrado.");
            return Ok(new { anterior.Id });
        }

        var ubicaciones = await BloquearUbicacionesAsync(empresa, request.Lineas, ct);
        var productos = new Dictionary<long, Producto>();
        foreach (var id in request.Lineas.Select(x => x.ProductoId).Distinct().Order())
        {
            var producto = await db.BloquearProductoInventarioAsync(empresa, id, ct);
            if (producto is null) throw Error("producto", "Selecciona un producto de tu empresa.");
            productos.Add(id, producto);
        }
        await ValidarOrigenAsync(empresa, request, ct);
        var paises = request.Lineas.Select(x => x.PaisCodigo?.Trim()).OfType<string>().Where(x => x.Length > 0).Distinct().ToArray();
        if (paises.Length > 0) await db.BloquearCatalogoMaestroAsync("CAT020", ct);
        var paisesActivos = paises.Length == 0 ? [] : await db.Paises.Where(x => x.Activo && paises.Contains(x.Codigo))
            .Select(x => x.Codigo).ToArrayAsync(ct);
        var ingreso = new IngresoInventario { EmpresaId = empresa, Clave = request.Clave, Huella = huella,
            FechaRecepcion = request.FechaRecepcion, CompraId = request.CompraId, ProveedorId = request.ProveedorId,
            TipoDocumentoRespaldo = request.TipoDocumentoRespaldo, NumeroDocumentoRespaldo = request.NumeroDocumentoRespaldo,
            Observacion = request.Observacion,
            ConfirmadoPor = actor, ConfirmadoEnUtc = DateTime.UtcNow };
        var filasLote = new List<(int Numero, LineaIngresoInventario Linea)>();
        var series = new HashSet<(long Producto, string Serie)>();
        for (var i = 0; i < request.Lineas.Length; i++)
        {
            var fila = request.Lineas[i];
            var numero = i + 1;
            var control = productos[fila.ProductoId].TipoControlInventario;
            if (control is not ("NINGUNO" or "LOTE" or "SERIE") || control != fila.Control)
                throw LineaError(numero, "Revisa el tipo de control del producto.");
            if (fila.Cantidad <= 0 || fila.Cantidad >= 100000000000000m || Escala(fila.Cantidad) > 4)
                throw LineaError(numero, "Ingresa una cantidad válida, mayor que cero y con hasta cuatro decimales.");
            if (fila.CostoUnitario is not { } costo || costo <= 0 || costo >= 1000000000000m || Escala(costo) > 8)
                throw LineaError(numero, "Ingresa un costo en dólares mayor que cero y con hasta ocho decimales.");
            var pais = Texto(fila.PaisCodigo);
            if (pais is not null && (control == "NINGUNO" || !paisesActivos.Contains(pais)))
                throw LineaError(numero, "Selecciona un país disponible para esta línea o deja el campo vacío.");

            LineaIngresoInventario CrearLinea(decimal cantidad, string? serie = null, string? lote = null, DateOnly? caducidad = null) =>
                new() { EmpresaId = empresa, ProductoId = fila.ProductoId, EstanteId = fila.EstanteId,
                    BodegaId = ubicaciones[fila.EstanteId], Control = control, Cantidad = cantidad, CostoUnitario = costo,
                    Serie = serie, Lote = lote, Caducidad = caducidad, PaisCodigo = pais };

            if (control == "SERIE")
            {
                if (fila.Series is not { Length: > 0 } || fila.Series.Length != fila.Cantidad)
                    throw LineaError(numero, "Captura un número de serie por cada unidad.");
                foreach (var valor in fila.Series)
                {
                    var serie = Codigo(valor, numero, "Ingresa un número de serie válido.");
                    if (!series.Add((fila.ProductoId, serie)))
                        throw LineaError(numero, $"La serie {serie} ya aparece en este ingreso.");
                    ingreso.Lineas.Add(CrearLinea(1, serie: serie));
                }
            }
            else if (control == "LOTE")
            {
                var lote = Codigo(fila.Lote, numero, "Ingresa el código del lote.");
                if (fila.Caducidad is not { } caducidad || caducidad == default)
                    throw LineaError(numero, "Ingresa la fecha de caducidad indicada en el lote.");
                var linea = CrearLinea(fila.Cantidad, lote: lote, caducidad: caducidad);
                ingreso.Lineas.Add(linea);
                filasLote.Add((numero, linea));
            }
            else ingreso.Lineas.Add(CrearLinea(fila.Cantidad));
        }

        foreach (var grupo in series.GroupBy(x => x.Producto))
        {
            var numeros = grupo.Select(x => x.Serie).ToArray();
            var repetida = await db.Existencias(empresa).Where(x =>
                x.ProductoId == grupo.Key && x.Serie != null && numeros.Contains(x.Serie)).Select(x => x.Serie).FirstOrDefaultAsync(ct);
            if (repetida is not null)
                throw new ConflictException($"La serie {repetida} ya está registrada para este producto. Revisa el número.");
        }

        var diferencias = await RevisarLotesAsync(empresa, filasLote, ct);
        if (diferencias.Count > 0)
        {
            var firma = Huella(new { empresa, actor, huella, diferencias });
            if (!AprobacionValida(request.Aprobacion, firma))
                return Ok(new { revision = revisiones.Protect(firma, TimeSpan.FromMinutes(15)), diferencias });
            ingreso.DiscrepanciasAprobadas = JsonSerializer.Serialize(diferencias);
        }
        db.IngresosInventario.Add(ingreso);
        try { await db.SaveChangesAsync(ct); }
        catch (DbUpdateException ex) when (ex.InnerException is PostgresException
            { SqlState: PostgresErrorCodes.UniqueViolation, ConstraintName: LineaIngresoInventarioConfiguration.SerieUnica })
        { throw new ConflictException("Una serie ya está registrada para este producto. Revisa los números de serie."); }
        await tx.CommitAsync(ct);
        return CreatedAtAction(nameof(Consultar), new { id = ingreso.Id }, new { ingreso.Id });
    }

    private async Task<Dictionary<long, long>> BloquearUbicacionesAsync(long empresa, RecibirLinea[] lineas, CancellationToken ct)
    {
        var ids = lineas.Select(x => x.EstanteId).Distinct().ToArray();
        var ubicaciones = await db.Estantes.Where(x => ids.Contains(x.Id) && x.Bodega.EmpresaId == empresa)
            .Select(x => new { x.Id, x.BodegaId }).ToDictionaryAsync(x => x.Id, x => x.BodegaId, ct);
        if (ubicaciones.Count != ids.Length) throw Error("estante", "Selecciona un estante de tu empresa.");
        foreach (var id in ubicaciones.Values.Distinct().Order())
            if ((await db.BloquearBodegaAsync(empresa, id, ct))?.Activo != true)
                throw Error("estante", "Una bodega está inactiva. Selecciona otro estante.");
        foreach (var id in ids.Order())
            if ((await db.BloquearEstanteAsync(ubicaciones[id], id, ct))?.Activo != true)
                throw Error("estante", "Un estante está inactivo. Selecciona otro.");
        return ubicaciones;
    }

    private async Task ValidarOrigenAsync(long empresa, ConfirmarIngreso request, CancellationToken ct)
    {
        if (request.CompraId is { } c && (request.ProveedorId.HasValue ||
            !await db.Compras.AnyAsync(x => x.Id == c && x.EmpresaId == empresa, ct)))
            throw Error("compra", "Selecciona una compra de tu empresa. El proveedor se toma de la compra.");
        if (request.ProveedorId is { } p && !await db.Proveedores.AnyAsync(x => x.Id == p && x.EmpresaId == empresa && x.Activo, ct))
            throw Error("proveedor", "Selecciona un proveedor activo de tu empresa.");
    }

    private static ConfirmarIngreso NormalizarRespaldo(ConfirmarIngreso request)
    {
        var tipo = TextoBreve(request.TipoDocumentoRespaldo, 60, "tipo-documento-respaldo", "el tipo de documento");
        var numero = TextoBreve(request.NumeroDocumentoRespaldo, 100, "numero-documento-respaldo", "el número de documento");
        var observacion = TextoBreve(request.Observacion, 250, "observacion", "la observación");
        if (request.CompraId.HasValue && (tipo is not null || numero is not null))
            throw Error("compra", "El respaldo se toma de la compra seleccionada. Quita la referencia manual.");
        if ((tipo is null) != (numero is null))
            throw Error(tipo is null ? "tipo-documento-respaldo" : "numero-documento-respaldo",
                "Completa el tipo y el número del documento de respaldo, o deja ambos campos vacíos.");
        return request with { TipoDocumentoRespaldo = tipo, NumeroDocumentoRespaldo = numero, Observacion = observacion };
    }

    private static string? TextoBreve(string? valor, int limite, string campo, string etiqueta)
    {
        var texto = Texto(valor);
        if (texto is not null && (texto.Length > limite || texto.Any(char.IsControl)))
            throw Error(campo, $"Revisa {etiqueta}. Escribe hasta {limite} caracteres en una línea.");
        return texto;
    }

    private async Task<List<Diferencia>> RevisarLotesAsync(long empresa, List<(int Numero, LineaIngresoInventario Linea)> filas, CancellationToken ct)
    {
        var diferencias = new List<Diferencia>();
        foreach (var grupo in filas.GroupBy(x => (x.Linea.ProductoId, Lote: x.Linea.Lote!)))
        {
            var previas = await db.Existencias(empresa).Where(x => x.ProductoId == grupo.Key.ProductoId && x.Lote == grupo.Key.Lote)
                .Select(x => x.Caducidad!.Value).Distinct().ToListAsync(ct);
            var todas = previas.Concat(grupo.Select(x => x.Linea.Caducidad!.Value)).Distinct().Order().ToArray();
            foreach (var (numero, linea) in grupo)
            {
                var otras = todas.Where(f => f != linea.Caducidad).ToArray();
                if (otras.Length > 0) diferencias.Add(new(numero, linea.ProductoId, grupo.Key.Lote, linea.Caducidad!.Value, otras));
            }
        }
        return diferencias;
    }

    private bool AprobacionValida(string? token, string firma)
    {
        if (string.IsNullOrEmpty(token)) return false;
        try { return revisiones.Unprotect(token) == firma; }
        catch (Exception ex) when (ex is CryptographicException or FormatException) { return false; }
    }

    private static IQueryable<DetalleLinea> Detalles(IQueryable<LineaIngresoInventario> q) =>
        q.OrderBy(x => x.Id).Select(x => new DetalleLinea(x.Id, x.IngresoId, x.Ingreso.FechaRecepcion, x.Ingreso.CompraId,
            x.Producto.Codigo, x.Producto.Nombre, x.Estante.Bodega.Nombre, x.Estante.Codigo, x.Cantidad,
            x.CostoUnitario, x.Lote, x.Caducidad, x.Serie, x.Pais == null ? null : x.Pais.Nombre));

    public sealed record DetalleLinea(long Id, long IngresoId, DateOnly FechaRecepcion, long? CompraId, string Codigo,
        string Producto, string Bodega, string Estante, decimal Cantidad,
        [property: JsonNumberHandling(JsonNumberHandling.WriteAsString)] decimal CostoUnitario,
        string? Lote, DateOnly? Caducidad, string? Serie, string? Pais);

    private async Task<long> EmpresaAsync(CancellationToken ct) =>
        (await acceso.ConsultarAsync(ct))?.Empresa?.Id ?? throw new UnauthorizedAccessException();
    private static string Huella<T>(T datos) => Convert.ToHexString(SHA256.HashData(JsonSerializer.SerializeToUtf8Bytes(datos)));
    private static string? Texto(string? valor) => string.IsNullOrWhiteSpace(valor) ? null : valor.Trim();
    private static string Codigo(string? valor, int linea, string mensaje) =>
        Texto(valor) is { Length: <= 100 } texto && !texto.Any(char.IsControl) ? texto.ToUpperInvariant() : throw LineaError(linea, mensaje);
    private static int Escala(decimal valor) => (decimal.GetBits(valor)[3] >> 16) & 0xff;
    private static ValidationException LineaError(int linea, string mensaje) => Error($"linea-{linea}", $"Línea {linea}. {mensaje}");
    private static ValidationException Error(string campo, string mensaje) => new([new ValidationFailure(campo, mensaje)]);
}
