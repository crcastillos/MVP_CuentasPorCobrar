using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using FluentValidation;
using FluentValidation.Results;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TributoSV.Application.Common.Interfaces;
using TributoSV.Domain.Entities;
using TributoSV.Domain.Exceptions;
using TributoSV.Infrastructure.Identity;
using TributoSV.Infrastructure.Persistence;

namespace TributoSV.Api.Controllers;

[ApiController]
[Route("api/presupuestos")]
[Authorize(Policy = RequisitoAccesoCuenta.Presupuestos)]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed partial class PresupuestosController(AppDbContext db, AccesoCuenta acceso, ICurrentUserService usuario) : ControllerBase
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);
    public sealed record Segmento(string Texto, bool Negrita);
    public sealed record Bloque(string Formato, Segmento[] Segmentos);
    public sealed record Linea(long? ProductoId,
        [property: JsonNumberHandling(JsonNumberHandling.AllowReadingFromString)] decimal? Cantidad,
        [property: JsonNumberHandling(JsonNumberHandling.AllowReadingFromString)] decimal? PrecioUnitario,
        string? Comentario);
    public sealed record Captura(Guid ClaveCreacion, Guid? Revision, string Tipo, long ClienteId, DateOnly? ValidoHasta,
        Bloque[]? Comentarios, Linea[]? Lineas);

    [HttpGet]
    public async Task<IActionResult> Listar(int pagina, int tamano, string? buscar, string? estado, CancellationToken ct)
    {
        if (await Empresa(ct) is not { } empresa) return Forbid();
        tamano = tamano is 10 or 20 or 50 ? tamano : 20;
        pagina = Math.Clamp(pagina, 1, int.MaxValue / tamano);
        var versiones = db.Presupuestos.AsNoTracking().Where(x => x.EmpresaId == empresa);
        var visibles = await Visibles(versiones, ct);
        var consulta = visibles.Where(x => !visibles.Any(v => v.GrupoVersion == x.GrupoVersion && v.NumeroVersion > x.NumeroVersion));
        var resultados = consulta.Select(x => new { x.Id, x.Tipo, x.Estado, x.NumeroVersion, referencia = versiones.Where(v =>
                v.GrupoVersion == x.GrupoVersion && v.NumeroVersion == 1).Select(v => v.NumeroComercial ?? v.Id).First(),
                cliente = x.NombreClienteRevisado ?? x.Cliente.Nombre, x.ActualizadoEn, x.ValidoHasta, total = x.Subtotal + x.Iva });
        var termino = (buscar ?? "").Trim().ToLowerInvariant();
        if (termino.Length > 0)
        {
            var referencia = long.TryParse(termino.StartsWith("p-") ? termino[2..] : termino, out var numero) ? numero : (long?)null;
            resultados = resultados.Where(x => x.cliente.ToLower().Contains(termino) || x.referencia == referencia);
        }
        // Los conteos usan la búsqueda pero no el estado elegido, para que cada filtro muestre cuántos tendría.
        var conteos = await resultados.GroupBy(x => x.Estado)
            .Select(g => new { g.Key, Cantidad = g.Count() }).ToDictionaryAsync(x => x.Key, x => x.Cantidad, ct);
        if (!string.IsNullOrEmpty(estado)) resultados = resultados.Where(x => x.Estado == estado);
        var total = await resultados.CountAsync(ct);
        pagina = Math.Min(pagina, Math.Max(1, (int)Math.Ceiling((double)total / tamano)));
        var filas = await resultados.OrderByDescending(x => x.ActualizadoEn).ThenByDescending(x => x.Id)
            .Skip((pagina - 1) * tamano).Take(tamano)
            .ToListAsync(ct);
        var abonos = new Dictionary<long, decimal>();
        if (filas.Count > 0 && await EmpresaAnticipo(ct) == empresa)
        {
            var ids = filas.Select(x => x.Id).ToArray();
            abonos = await db.Set<AnticipoPresupuesto>().AsNoTracking()
                .Where(a => a.EmpresaId == empresa && ids.Contains(a.PresupuestoId)
                    && !versiones.Any(v => v.GrupoVersion == a.GrupoVersion && v.Estado == Presupuesto.Aprobado
                        && v.NumeroVersion > a.Presupuesto.NumeroVersion))
                .ToDictionaryAsync(a => a.PresupuestoId, a => a.Importe, ct);
        }
        return Ok(new { pagina, tamano, total, conteos, items = filas.Select(x => new
            { x.Id, x.Tipo, x.Estado, x.NumeroVersion, x.referencia, x.cliente, x.ActualizadoEn, x.ValidoHasta,
                vencido = Vencido(x.ValidoHasta), total = Dinero(x.total),
                abono = abonos.TryGetValue(x.Id, out var importe)
                    ? new { importe = Dinero(importe), saldo = Dinero(x.total - importe) } : null }) });
    }

    [HttpGet("clientes")]
    [Authorize(Policy = RequisitoAccesoCuenta.Cartera)]
    public async Task<IActionResult> Clientes(string? buscar, CancellationToken ct)
    {
        if (await Empresa(ct) is not { } empresa) return Forbid();
        var termino = (buscar ?? "").Trim().ToLowerInvariant();
        return Ok(await db.Clientes.AsNoTracking().Where(x => x.EmpresaId == empresa && x.Activo
                && (x.Nombre.ToLower().Contains(termino) || x.NumeroDocumento.Contains(termino)))
            .OrderBy(x => x.Nombre).ThenBy(x => x.Id).Take(30)
            .Select(x => new { x.Id, x.Nombre, codigo = x.NumeroDocumento }).ToListAsync(ct));
    }

    [HttpGet("productos")]
    [Authorize(Policy = RequisitoAccesoCuenta.Cartera)]
    public async Task<IActionResult> Productos(string? buscar, CancellationToken ct)
    {
        if (await Empresa(ct) is not { } empresa) return Forbid();
        var termino = (buscar ?? "").Trim().ToLowerInvariant();
        return Ok(await db.Productos.AsNoTracking().Where(x => x.EmpresaId == empresa
                && (x.Nombre.ToLower().Contains(termino) || x.Codigo.ToLower().Contains(termino)))
            .OrderBy(x => x.Nombre).ThenBy(x => x.Id).Take(30)
            .Select(x => new { x.Id, x.Nombre, x.Codigo, x.UnidadCodigo, unidadNombre = x.Unidad == null ? null : x.Unidad.Nombre }).ToListAsync(ct));
    }

    [HttpGet("productos/{id:long}")]
    [Authorize(Policy = RequisitoAccesoCuenta.Cartera)]
    public async Task<IActionResult> Producto(long id, CancellationToken ct)
    {
        if (await Empresa(ct) is not { } empresa) return Forbid();
        var producto = await db.Productos.AsNoTracking().SingleOrDefaultAsync(x => x.EmpresaId == empresa && x.Id == id, ct);
        if (producto is null) return NotFound();
        return Ok(new { producto.Id, producto.Codigo, producto.Nombre, producto.TipoItemCodigo, producto.UnidadCodigo, unidadNombre = await NombreUnidad(producto.UnidadCodigo, ct), saldo = await Saldo(empresa, producto, ct) });
    }

    [HttpGet("{id:long}")]
    public async Task<IActionResult> Consultar(long id, CancellationToken ct)
    {
        if (await Empresa(ct) is not { } empresa) return Forbid();
        var visibles = await Visibles(db.Presupuestos.AsNoTracking(), ct);
        var p = await visibles.Include(x => x.Cliente).Include(x => x.Lineas)
            .SingleOrDefaultAsync(x => x.EmpresaId == empresa && x.Id == id, ct);
        return p is null ? NotFound() : Ok(await Detalle(p, ct));
    }

    [HttpPost]
    [Authorize(Policy = RequisitoAccesoCuenta.Cartera)]
    public Task<IActionResult> Crear(Captura datos, CancellationToken ct) => Guardar(null, datos, ct);

    [HttpPut("{id:long}")]
    [Authorize(Policy = RequisitoAccesoCuenta.Cartera)]
    public Task<IActionResult> Editar(long id, Captura datos, CancellationToken ct) => Guardar(id, datos, ct);

    private async Task<IActionResult> Guardar(long? id, Captura datos, CancellationToken ct)
    {
        if (await Empresa(ct) is not { } empresa) return Forbid();
        if (datos.Tipo is not ("01" or "03")) throw Error("tipo", "Selecciona Factura o Crédito fiscal.");
        if (datos.ClaveCreacion == Guid.Empty) throw Error("presupuesto", "Vuelve a abrir el presupuesto e inténtalo de nuevo.");
        if (datos.Lineas is not { Length: > 0 and <= 200 } || datos.Lineas.Any(x => x is null)
            || !datos.Lineas.Any(x => x.ProductoId.HasValue))
            throw Error("lineas", "Agrega al menos un ítem. Puedes guardar hasta 200 líneas.");
        var comentarios = ValidarComentarios(datos.Comentarios ?? []);
        var huella = Convert.ToHexString(SHA256.HashData(JsonSerializer.SerializeToUtf8Bytes(datos with { Revision = null }, Json)));

        await using var tx = await db.IniciarTransaccionAsync(ct);
        Presupuesto? p = null;
        if (id is null)
        {
            await db.Database.ExecuteSqlInterpolatedAsync(
                $"SELECT pg_advisory_xact_lock(hashtextextended({$"presupuesto:{empresa}:{datos.ClaveCreacion}"}, 0))", ct);
            var previo = await db.Presupuestos.AsNoTracking().Where(x => x.EmpresaId == empresa && x.ClaveCreacion == datos.ClaveCreacion)
                .Select(x => new { x.Id, x.HuellaCreacion }).SingleOrDefaultAsync(ct);
            if (previo is not null)
            {
                if (previo.HuellaCreacion != huella)
                    throw new ConflictException("Este borrador ya se creó con otros datos. Ábrelo desde el listado.");
                return Ok(new { previo.Id });
            }
        }
        else
        {
            p = await db.Presupuestos.SingleOrDefaultAsync(x => x.Id == id && x.EmpresaId == empresa, ct);
            if (p is null) return NotFound();
            if (p.Estado != Presupuesto.Borrador || datos.Revision != p.Revision) throw ConflictoEdicion();
        }

        var cliente = await db.Clientes.AsNoTracking().SingleOrDefaultAsync(x => x.EmpresaId == empresa && x.Id == datos.ClienteId, ct);
        if (cliente is null || (!cliente.Activo && p?.ClienteId != cliente.Id))
            throw Error("cliente", "Selecciona un cliente activo de tu empresa.");
        var ids = datos.Lineas.Select(x => x.ProductoId).OfType<long>().Distinct().ToArray();
        var productos = new Dictionary<long, Producto>();
        foreach (var productoId in ids.Order())
        {
            var producto = await db.BloquearProductoInventarioAsync(empresa, productoId, ct);
            if (producto is null) throw Error("lineas", "Selecciona un producto de tu empresa.");
            productos.Add(productoId, producto);
        }
        var anteriores = p is null ? new Dictionary<long, LineaPresupuesto>() : await db.LineasPresupuesto.AsNoTracking()
            .Where(x => x.EmpresaId == empresa && x.PresupuestoId == p.Id && x.ProductoId != null)
            .GroupBy(x => x.ProductoId!.Value).Select(x => x.OrderBy(l => l.Posicion).First()).ToDictionaryAsync(x => x.ProductoId!.Value, ct);
        var lineas = datos.Lineas.Select((x, i) => PrepararLinea(x, i, empresa, productos, anteriores)).ToList();
        var ahora = DateTime.UtcNow;
        var actor = usuario.UserId!;
        if (p is null)
        {
            p = new Presupuesto { EmpresaId = empresa, CreadoPor = actor, CreadoEn = ahora,
                ClaveCreacion = datos.ClaveCreacion, GrupoVersion = datos.ClaveCreacion, HuellaCreacion = huella,
                NumeroComercial = await db.ReservarNumeroPresupuestoAsync(empresa, ct) };
            db.Presupuestos.Add(p);
        }
        p.ClienteId = cliente.Id;
        p.Tipo = datos.Tipo;
        p.ValidoHasta = datos.ValidoHasta;
        p.Comentarios = JsonSerializer.Serialize(comentarios, Json);
        p.Subtotal = lineas.Sum(x => x.Subtotal);
        p.Iva = lineas.Sum(x => x.Iva);
        p.ActualizadoPor = actor;
        p.ActualizadoEn = ahora;
        p.Revision = Guid.NewGuid();
        try { await db.SaveChangesAsync(ct); }
        catch (DbUpdateConcurrencyException) { throw ConflictoEdicion(); }
        if (id is not null)
            await db.LineasPresupuesto.Where(x => x.EmpresaId == empresa && x.PresupuestoId == p.Id).ExecuteDeleteAsync(ct);
        foreach (var linea in lineas) linea.PresupuestoId = p.Id;
        db.LineasPresupuesto.AddRange(lineas);
        if (id is not null)
            db.EventosPresupuesto.Add(new EventoPresupuesto { EmpresaId = empresa, PresupuestoId = p.Id,
                ActorId = actor, Fecha = ahora, Accion = "editar", Clave = Guid.NewGuid() });
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return id is null ? CreatedAtAction(nameof(Consultar), new { id = p.Id }, new { p.Id }) : Ok(new { p.Id });
    }

    private async Task<object> Detalle(Presupuesto p, CancellationToken ct)
    {
        var ids = p.Lineas.Select(x => x.ProductoId).OfType<long>().Distinct().ToArray();
        var unidades = await NombresUnidades(p.Lineas, ct);
        var saldos = new Dictionary<long, string?>();
        if (!await SoloRevision(ct))
        {
            var productos = await db.Productos.AsNoTracking().Where(x => x.EmpresaId == p.EmpresaId && ids.Contains(x.Id)).ToListAsync(ct);
            foreach (var producto in productos) saldos.Add(producto.Id, await Saldo(p.EmpresaId, producto, ct));
        }
        return new
        {
            p.Id, p.Tipo, p.ValidoHasta, p.Revision, p.ClaveCreacion,
            cliente = new { p.Cliente.Id, Nombre = p.NombreClienteRevisado ?? p.Cliente.Nombre },
            flujo = await Flujo(p, ct),
            comentarios = JsonSerializer.Deserialize<Bloque[]>(p.Comentarios, Json),
            subtotal = Dinero(p.Subtotal), iva = Dinero(p.Iva), total = Dinero(p.Subtotal + p.Iva),
            lineas = p.Lineas.OrderBy(x => x.Posicion).Select(x => new
            {
                x.ProductoId, x.Codigo, x.Nombre, x.TipoItemCodigo, x.Comentario, x.UnidadCodigo,
                unidadNombre = unidades.GetValueOrDefault(x.UnidadCodigo ?? ""),
                cantidad = x.Cantidad?.ToString(CultureInfo.InvariantCulture), precioUnitario = x.PrecioUnitario?.ToString(CultureInfo.InvariantCulture),
                saldo = x.ProductoId is { } id ? saldos.GetValueOrDefault(id) : null,
                subtotal = Dinero(x.Subtotal), iva = Dinero(x.Iva), total = Dinero(x.Subtotal + x.Iva),
            }),
        };
    }

    private static LineaPresupuesto PrepararLinea(Linea x, int i, long empresa,
        Dictionary<long, Producto> productos, Dictionary<long, LineaPresupuesto> anteriores)
    {
        var campo = $"linea-{i + 1}";
        var comentario = Normalizar(x.Comentario).Trim();
        if (comentario.EnumerateRunes().Count() > 550) throw Error(campo, "El comentario admite hasta 550 caracteres.");
        var linea = new LineaPresupuesto { Posicion = i + 1, EmpresaId = empresa, Comentario = comentario };
        if (x.ProductoId is not { } id)
        {
            if (comentario.Length == 0 || x.Cantidad.HasValue || x.PrecioUnitario.HasValue)
                throw Error(campo, "Escribe el texto de la línea informativa.");
            return linea;
        }
        if (!productos.TryGetValue(id, out var p)) throw Error(campo, "Selecciona un producto de tu empresa.");
        if (x.Cantidad is not { } cantidad || x.PrecioUnitario is not { } precio
            || cantidad <= 0 || precio < 0 || !MagnitudValida(cantidad) || !MagnitudValida(precio))
            throw Error(campo, "Ingresa una cantidad positiva y un precio válido con hasta ocho decimales.");
        anteriores.TryGetValue(id, out var previa);
        linea.ProductoId = id;
        linea.Codigo = previa?.Codigo ?? p.Codigo;
        linea.Nombre = previa?.Nombre ?? p.Nombre;
        linea.TipoItemCodigo = previa?.TipoItemCodigo ?? p.TipoItemCodigo;
        linea.UnidadCodigo = previa is null ? p.UnidadCodigo : previa.UnidadCodigo;
        if (p.UnidadCodigo is null || linea.UnidadCodigo is null)
            throw Error(campo, "La unidad está por verificar. Revisa la ficha antes de guardar.");
        linea.Cantidad = cantidad;
        linea.PrecioUnitario = precio;
        linea.Subtotal = Redondear(cantidad * precio);
        linea.Iva = Redondear(linea.Subtotal * 0.13m);
        return linea;
    }

    private Task<string?> NombreUnidad(string? codigo, CancellationToken ct) =>
        db.UnidadesMedida.Where(u => u.Codigo == codigo).Select(u => (string?)u.Nombre).SingleOrDefaultAsync(ct);

    private Task<Dictionary<string, string>> NombresUnidades(IEnumerable<LineaPresupuesto> lineas, CancellationToken ct)
    {
        var codigos = lineas.Select(l => l.UnidadCodigo).OfType<string>().Distinct().ToArray();
        return db.UnidadesMedida.Where(u => codigos.Contains(u.Codigo)).ToDictionaryAsync(u => u.Codigo, u => u.Nombre, ct);
    }

    private static Bloque[] ValidarComentarios(Bloque[] bloques)
    {
        if (bloques.Length > 150 || bloques.Any(b => b is null || b.Formato is not ("texto" or "vineta" or "numero")
            || b.Segmentos is null || b.Segmentos.Length > 150 || b.Segmentos.Any(s => s?.Texto is null)))
            throw Error("comentarios", "Revisa el formato de los comentarios generales.");
        var normalizados = bloques.Select(b => b with
            { Segmentos = b.Segmentos.Select(s => s with { Texto = Normalizar(s.Texto) }).ToArray() }).ToArray();
        var plano = string.Join('\n', normalizados.Select(b => string.Concat(b.Segmentos.Select(s => s.Texto))));
        if (plano.EnumerateRunes().Count() > 150) throw Error("comentarios", "Los comentarios generales admiten hasta 150 caracteres.");
        return normalizados;
    }

    private async Task<string?> Saldo(long empresa, Producto p, CancellationToken ct) =>
        p.TipoControlInventario is "NINGUNO" or "LOTE" or "SERIE"
            ? (await db.ConSaldo(empresa).Where(x => x.ProductoId == p.Id).SumAsync(x => x.Cantidad - x.SalidasInternas.Sum(s => s.Cantidad) - x.DescargosVenta.Sum(s => s.Cantidad), ct)).ToString(CultureInfo.InvariantCulture)
            : null;
    private async Task<long?> Empresa(CancellationToken ct) =>
        await acceso.ConsultarAsync(ct) is { Empresa: { } empresa, Presupuestos: true } ? empresa.Id : null;
    private async Task<bool> SoloRevision(CancellationToken ct) =>
        (await acceso.ConsultarAsync(ct))?.SoloRevisionPresupuestos == true;
    private async Task<IQueryable<Presupuesto>> Visibles(IQueryable<Presupuesto> consulta, CancellationToken ct) =>
        await SoloRevision(ct) ? consulta.Where(p => p.Estado != Presupuesto.Borrador) : consulta;
    private static bool MagnitudValida(decimal x) => x < 100000000000m && ((decimal.GetBits(x)[3] >> 16) & 255) <= 8;
    private static decimal Redondear(decimal x) => decimal.Round(x, 2, MidpointRounding.AwayFromZero);
    private static string Dinero(decimal x) => x.ToString("F2", CultureInfo.InvariantCulture);
    private static string Normalizar(string? x) => (x ?? "").Replace("\r\n", "\n").Replace('\r', '\n').Replace("\0", "");
    private static ValidationException Error(string campo, string texto) => new([new ValidationFailure(campo, texto)]);
    private static ConflictException ConflictoEdicion() => new("Esta versión cambió mientras la revisabas. Tu texto sigue aquí. Revisa la versión actual antes de decidir.", "version_cambio");
}
