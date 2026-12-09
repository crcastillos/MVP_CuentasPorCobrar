using System.Linq.Expressions;
using System.Text.Json;
using FluentValidation;
using FluentValidation.Results;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TributoSV.Domain.Entities;
using TributoSV.Infrastructure.Identity;
using TributoSV.Infrastructure.Persistence;

namespace TributoSV.Api.Controllers;

public sealed record GuardarProductoRequest(string? Nombre, string? TipoItemCodigo, JsonElement TipoControlInventario);
public sealed record ProductoDto(long Id, string Nombre, string TipoItemCodigo, string TipoItemNombre, bool TipoItemActivo);
public sealed record ClasificacionProducto(string Codigo, string Nombre);

[ApiController]
[Route("api/productos")]
[Authorize(Policy = RequisitoAccesoCuenta.Productos)]
public sealed class ProductosController(AppDbContext db, AccesoCuenta acceso) : ControllerBase
{
    private static readonly Expression<Func<Producto, ProductoDto>> Ficha = p =>
        new(p.Id, p.Nombre, p.TipoItemCodigo, p.TipoItem.Nombre, p.TipoItem.Activo);

    [HttpGet]
    public async Task<IReadOnlyList<ProductoDto>> Listar(CancellationToken ct) =>
        await EnEmpresa(await EmpresaAsync(ct)).AsNoTracking().OrderBy(p => p.Nombre).ThenBy(p => p.Id)
            .Select(Ficha).ToListAsync(ct);

    [HttpGet("clasificaciones")]
    public async Task<IReadOnlyList<ClasificacionProducto>> Clasificaciones(CancellationToken ct) =>
        await db.TiposItem.AsNoTracking().Where(x => x.Activo && (x.Codigo == "1" || x.Codigo == "2"))
            .OrderBy(x => x.Codigo).Select(x => new ClasificacionProducto(x.Codigo, x.Nombre)).ToListAsync(ct);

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
        var datos = Validar(request);
        await using var transaccion = await db.IniciarTransaccionAsync(ct);
        var clasificacion = await SeleccionarAsync(datos.Codigo, ct);
        var producto = new Producto { EmpresaId = empresa, Nombre = datos.Nombre, TipoItem = clasificacion,
            TipoItemCodigo = clasificacion.Codigo };
        db.Productos.Add(producto);
        await db.SaveChangesAsync(ct);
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
        var producto = await EnEmpresa(empresa).Include(p => p.TipoItem).SingleOrDefaultAsync(p => p.Id == id, ct);
        if (producto is null) return NotFound();
        if (datos.Codigo != producto.TipoItemCodigo)
            producto.TipoItem = await ClasificacionActivaAsync(datos.Codigo, ct);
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
        if (request.TipoControlInventario.ValueKind is not (JsonValueKind.Undefined or JsonValueKind.Null))
            throw Error("tipoControlInventario", "El tipo de control de inventario está pendiente de configurar.");
        var nombre = request.Nombre?.Trim();
        if (string.IsNullOrEmpty(nombre) || nombre.Length > 250 || nombre.Any(char.IsControl))
            throw Error("nombre", "Ingresa un nombre de hasta 250 caracteres.");
        if (request.TipoItemCodigo is not ("1" or "2"))
            throw Error("tipoItemCodigo", "Selecciona la clasificación fiscal del producto.");
        return (nombre, request.TipoItemCodigo);
    }

    private static ProductoDto Mapear(Producto p) => new(p.Id, p.Nombre, p.TipoItemCodigo, p.TipoItem.Nombre, p.TipoItem.Activo);

    private static ValidationException Error(string campo, string mensaje) => new([new ValidationFailure(campo, mensaje)]);
}
