using System.Linq.Expressions;
using System.Text.Json;
using FluentValidation;
using FluentValidation.Results;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using TributoSV.Domain.Entities;
using TributoSV.Domain.Exceptions;
using TributoSV.Infrastructure.Identity;
using TributoSV.Infrastructure.Persistence;
using TributoSV.Infrastructure.Persistence.Configurations;

namespace TributoSV.Api.Controllers;

public sealed record GuardarProductoRequest(string? Nombre, string? TipoItemCodigo, JsonElement TipoControlInventario, string? Codigo, string? UnidadCodigo);
public sealed record ProductoDto(long Id, string Codigo, string Nombre, string TipoItemCodigo, string TipoItemNombre, bool TipoItemActivo,
    string? TipoControlInventario, string? UnidadCodigo, string? UnidadNombre, bool UnidadActiva, bool UnidadEditable);
public sealed record ClasificacionProducto(string Codigo, string Nombre);

[ApiController]
[Route("api/productos")]
[Authorize(Policy = RequisitoAccesoCuenta.Productos)]
public sealed class ProductosController(AppDbContext db, AccesoCuenta acceso) : ControllerBase
{
    private static readonly Expression<Func<Producto, ProductoDto>> Ficha = p =>
        new(p.Id, p.Codigo, p.Nombre, p.TipoItemCodigo, p.TipoItem.Nombre, p.TipoItem.Activo, p.TipoControlInventario,
            p.UnidadCodigo, p.Unidad == null ? null : p.Unidad.Nombre, p.Unidad != null && p.Unidad.Activo, !p.UnidadBloqueada);

    [HttpGet]
    public async Task<IReadOnlyList<ProductoDto>> Listar(string? buscar, CancellationToken ct)
    {
        var consulta = EnEmpresa(await EmpresaAsync(ct)).AsNoTracking();
        if (!string.IsNullOrWhiteSpace(buscar))
        {
            var literal = buscar.Trim().Replace("\\", "\\\\").Replace("%", "\\%").Replace("_", "\\_");
            consulta = consulta.Where(p => EF.Functions.ILike(p.Codigo, "%" + literal + "%", "\\"));
        }
        return await consulta.OrderBy(p => p.Nombre).ThenBy(p => p.Id).Select(Ficha).ToListAsync(ct);
    }

    [HttpGet("codigo-existe")]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public async Task<IActionResult> CodigoExiste(string? codigo, CancellationToken ct)
    {
        var empresa = await EmpresaAsync(ct);
        var normalizado = ValidarCodigo(codigo);
        // La comparación usa el mismo lower() de PostgreSQL que el índice único.
        var existe = await db.Productos.FromSqlInterpolated(
            $"SELECT * FROM productos WHERE empresa_id = {empresa} AND lower(codigo) = lower({normalizado})").AnyAsync(ct);
        return Ok(new { existe });
    }

    [HttpGet("clasificaciones")]
    public async Task<IReadOnlyList<ClasificacionProducto>> Clasificaciones(CancellationToken ct) =>
        await db.TiposItem.AsNoTracking().Where(x => x.Activo && (x.Codigo == "1" || x.Codigo == "2"))
            .OrderBy(x => x.Codigo).Select(x => new ClasificacionProducto(x.Codigo, x.Nombre)).ToListAsync(ct);

    [HttpGet("unidades")]
    public async Task<IReadOnlyList<ClasificacionProducto>> Unidades(CancellationToken ct)
    {
        var activas = await db.UnidadesMedida.AsNoTracking().Where(x => x.Activo)
            .OrderBy(x => x.Nombre).ThenBy(x => x.Codigo)
            .Select(x => new ClasificacionProducto(x.Codigo, x.Nombre)).ToListAsync(ct);
        return activas.Where(x => CodigoFiscalUnidad(x.Codigo)).ToArray();
    }

    [HttpGet("{id:long}")]
    public async Task<ActionResult<ProductoDto>> Consultar(long id, CancellationToken ct)
    {
        var ficha = await EnEmpresa(await EmpresaAsync(ct)).AsNoTracking().Where(p => p.Id == id)
            .Select(Ficha).SingleOrDefaultAsync(ct);
        return ficha is null ? NotFound() : Ok(ficha);
    }

    [HttpPost]
    public async Task<ActionResult<ProductoDto>> Crear(GuardarProductoRequest request, CancellationToken ct)
    {
        var empresa = await EmpresaAsync(ct);
        var codigoProducto = ValidarCodigo(request.Codigo);
        var datos = Validar(request);
        var control = ValidarControl(request.TipoControlInventario, datos.Codigo);
        await using var transaccion = await db.IniciarTransaccionAsync(ct);
        var clasificacion = await SeleccionarAsync(datos.Codigo, ct);
        var unidad = await UnidadActivaAsync(request.UnidadCodigo, ct);
        var producto = new Producto { Unidad = unidad, UnidadCodigo = unidad.Codigo, EmpresaId = empresa, Codigo = codigoProducto, Nombre = datos.Nombre, TipoItem = clasificacion,
            TipoItemCodigo = clasificacion.Codigo, TipoControlInventario = control };
        db.Productos.Add(producto);
        try { await db.SaveChangesAsync(ct); }
        catch (DbUpdateException ex) when (ex.InnerException is PostgresException
            { SqlState: PostgresErrorCodes.UniqueViolation, ConstraintName: ProductoConfiguration.IndiceCodigoUnico })
        {
            return Conflict(new { campo = "codigo", detail = "Ya existe un producto con este código. Ingresa otro código." });
        }
        await transaccion.CommitAsync(ct);
        return CreatedAtAction(nameof(Consultar), new { id = producto.Id }, Mapear(producto));
    }

    [HttpPut("{id:long}")]
    public async Task<ActionResult<ProductoDto>> Editar(long id, GuardarProductoRequest request, CancellationToken ct)
    {
        var empresa = await EmpresaAsync(ct);
        var datos = Validar(request);
        await using var transaccion = await db.IniciarTransaccionAsync(ct);
        // La gestión de CAT-011 usa el mismo bloqueo antes de cambiar su estado.
        await db.BloquearCatalogoMaestroAsync("CAT011", ct);
        var producto = await db.BloquearProductoInventarioAsync(empresa, id, ct);
        if (producto is null) return NotFound();
        if (request.Codigo is not null && request.Codigo != producto.Codigo)
            throw Error("codigo", "El código del producto se conserva al editar.");
        var control = ValidarControl(request.TipoControlInventario, datos.Codigo, producto.TipoControlInventario);
        if (control != producto.TipoControlInventario && await db.ConSaldoFisico(empresa).AnyAsync(x => x.ProductoId == id, ct))
            throw new ConflictException("Este producto tiene existencias. Conserva su tipo de control.");
        producto.TipoControlInventario = control;
        if (datos.Codigo != producto.TipoItemCodigo)
            producto.TipoItem = await ClasificacionActivaAsync(datos.Codigo, ct);
        else
            await db.Entry(producto).Reference(p => p.TipoItem).LoadAsync(ct);
        if (request.UnidadCodigo is not null && request.UnidadCodigo != producto.UnidadCodigo)
        {
            if (producto.UnidadBloqueada)
                throw new ConflictException("La unidad está fija porque el producto ya se usó.", "UNIDAD_PRODUCTO_FIJA");
            producto.Unidad = await UnidadActivaAsync(request.UnidadCodigo, ct);
        }
        else
            await db.Entry(producto).Reference(p => p.Unidad).LoadAsync(ct);
        producto.Nombre = datos.Nombre;
        await db.SaveChangesAsync(ct);
        await transaccion.CommitAsync(ct);
        return Ok(Mapear(producto));
    }

    private IQueryable<Producto> EnEmpresa(long empresa) => db.Productos.Where(x => x.EmpresaId == empresa);

    private async Task<long> EmpresaAsync(CancellationToken ct) =>
        (await acceso.ConsultarAsync(ct))?.Empresa?.Id ?? throw new UnauthorizedAccessException();

    private async Task<TipoItem> SeleccionarAsync(string codigo, CancellationToken ct)
    {
        await db.BloquearCatalogoMaestroAsync("CAT011", ct);
        return await ClasificacionActivaAsync(codigo, ct);
    }

    private async Task<TipoItem> ClasificacionActivaAsync(string codigo, CancellationToken ct) =>
        await db.TiposItem.SingleOrDefaultAsync(x => x.Codigo == codigo && x.Activo, ct)
            ?? throw Error("tipoItemCodigo", "Esta clasificación ya no está disponible. Selecciona otra.");

    private static (string Nombre, string Codigo) Validar(GuardarProductoRequest request)
    {
        var nombre = request.Nombre?.Trim();
        if (string.IsNullOrEmpty(nombre) || nombre.Length > 250 || nombre.Any(char.IsControl))
            throw Error("nombre", "Ingresa un nombre de hasta 250 caracteres.");
        if (request.TipoItemCodigo is not ("1" or "2"))
            throw Error("tipoItemCodigo", "Selecciona la clasificación fiscal del producto.");
        return (nombre, request.TipoItemCodigo);
    }

    private static string? ValidarControl(JsonElement valor, string clasificacion, string? anterior = null)
    {
        const string campo = "tipoControlInventario";
        var control = valor.ValueKind switch
        {
            JsonValueKind.Undefined => anterior,
            JsonValueKind.Null => null,
            JsonValueKind.String => valor.GetString(),
            _ => throw Error(campo, "Selecciona un tipo de control de la lista o deja la ficha pendiente."),
        };
        if (control is null) return null;
        if (control is not ("NINGUNO" or "SERIE" or "LOTE" or "KIT" or "SERVICIO"))
            throw Error(campo, "Selecciona un tipo de control de la lista o deja la ficha pendiente.");
        if ((clasificacion == "2") != (control == "SERVICIO"))
            throw Error(campo, "Elige un tipo de control compatible con la clasificación fiscal.");
        return control;
    }

    private static ProductoDto Mapear(Producto p) =>
        new(p.Id, p.Codigo, p.Nombre, p.TipoItemCodigo, p.TipoItem.Nombre, p.TipoItem.Activo, p.TipoControlInventario,
            p.UnidadCodigo, p.Unidad == null ? null : p.Unidad.Nombre, p.Unidad != null && p.Unidad.Activo, !p.UnidadBloqueada);

    internal static bool CodigoFiscalUnidad(string? codigo) =>
        codigo is { Length: > 0 and <= 20 } && codigo.All(char.IsAsciiDigit)
            && int.TryParse(codigo, out var valor) && valor is >= 1 and <= 99;

    private async Task<UnidadMedida> UnidadActivaAsync(string? codigo, CancellationToken ct)
    {
        if (!CodigoFiscalUnidad(codigo))
            throw Error("unidadCodigo", "Selecciona una unidad de medida del catálogo.");
        await db.BloquearCatalogoMaestroAsync("CAT014", ct);
        return await db.UnidadesMedida.SingleOrDefaultAsync(u => u.Codigo == codigo && u.Activo, ct)
            ?? throw Error("unidadCodigo", "Esta unidad ya no está disponible. Selecciona otra.");
    }

    private static string ValidarCodigo(string? valor)
    {
        var codigo = valor?.Trim();
        if (string.IsNullOrEmpty(codigo) || codigo.Length > ProductoConfiguration.LongitudCodigo || codigo.Any(char.IsControl))
            throw Error("codigo", "Ingresa un código de hasta 100 caracteres.");
        return codigo;
    }

    private static ValidationException Error(string campo, string mensaje) => new([new ValidationFailure(campo, mensaje)]);
}
