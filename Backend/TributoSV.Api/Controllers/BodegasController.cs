using System.Text.Json.Serialization;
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

public sealed record AltaUbicacionRequest(string? Codigo, string? Nombre);
[JsonUnmappedMemberHandling(JsonUnmappedMemberHandling.Disallow)]
public sealed record EditarUbicacionRequest(string? Nombre);
public sealed record EstadoUbicacionRequest([property: JsonRequired] bool Activo);
public sealed record BodegaDto(long Id, string Codigo, string Nombre, bool Activo);
public sealed record EstanteDto(long Id, string Codigo, string? Nombre, bool Activo, bool Operativo);

[ApiController]
[Route("api/bodegas")]
[Authorize(Policy = RequisitoAccesoCuenta.Bodegas)]
public sealed class BodegasController(AppDbContext db, AccesoCuenta acceso) : ControllerBase
{
    [HttpGet]
    public async Task<IReadOnlyList<BodegaDto>> Listar(CancellationToken ct) =>
        await Bodegas(await EmpresaAsync(ct)).AsNoTracking().OrderBy(x => x.Codigo)
            .Select(x => new BodegaDto(x.Id, x.Codigo, x.Nombre, x.Activo)).ToListAsync(ct);

    [HttpGet("{id:long}/estantes")]
    public async Task<ActionResult<IReadOnlyList<EstanteDto>>> ListarEstantes(long id, bool operativos, CancellationToken ct)
    {
        var empresa = await EmpresaAsync(ct);
        if (!await Bodegas(empresa).AnyAsync(x => x.Id == id, ct)) return NotFound();
        return Ok(await Estantes(empresa, id).AsNoTracking()
            .Where(x => !operativos || (x.Activo && x.Bodega.Activo)).OrderBy(x => x.Codigo)
            .Select(x => new EstanteDto(x.Id, x.Codigo, x.Nombre, x.Activo, x.Activo && x.Bodega.Activo)).ToListAsync(ct));
    }

    [HttpPost]
    public async Task<ActionResult<BodegaDto>> Crear(AltaUbicacionRequest request, CancellationToken ct)
    {
        var bodega = new Bodega { EmpresaId = await EmpresaAsync(ct), Codigo = Codigo(request.Codigo),
            Nombre = Nombre(request.Nombre, requerido: true)! };
        db.Bodegas.Add(bodega);
        if (!await GuardarAltaAsync(BodegaConfiguration.CodigoUnico, ct))
            return Conflict(new { campo = "codigo", detail = "Ya existe una bodega con este código." });
        return StatusCode(StatusCodes.Status201Created, Ficha(bodega));
    }

    [HttpPut("{id:long}")]
    public async Task<ActionResult<BodegaDto>> Editar(long id, EditarUbicacionRequest request, CancellationToken ct)
    {
        var bodega = await Bodegas(await EmpresaAsync(ct)).SingleOrDefaultAsync(x => x.Id == id, ct);
        if (bodega is null) return NotFound();
        bodega.Nombre = Nombre(request.Nombre, requerido: true)!;
        await db.SaveChangesAsync(ct);
        return Ok(Ficha(bodega));
    }

    [HttpPut("{id:long}/estado")]
    public async Task<ActionResult<BodegaDto>> Estado(long id, EstadoUbicacionRequest request, CancellationToken ct)
    {
        var empresa = await EmpresaAsync(ct);
        await using var transaccion = await db.IniciarTransaccionAsync(ct);
        var bodega = await db.BloquearBodegaAsync(empresa, id, ct);
        if (bodega is null) return NotFound();
        if (!request.Activo && await db.ConSaldoFisico(empresa).AnyAsync(x => x.BodegaId == id, ct))
            throw new ConflictException("Esta bodega tiene existencias en uno o más estantes.");
        bodega.Activo = request.Activo;
        await db.SaveChangesAsync(ct);
        await transaccion.CommitAsync(ct);
        return Ok(Ficha(bodega));
    }

    [HttpPost("{id:long}/estantes")]
    public async Task<ActionResult<EstanteDto>> CrearEstante(long id, AltaUbicacionRequest request, CancellationToken ct)
    {
        var empresa = await EmpresaAsync(ct);
        await using var transaccion = await db.IniciarTransaccionAsync(ct);
        var bodega = await db.BloquearBodegaAsync(empresa, id, ct);
        if (bodega is null) return NotFound();
        if (!bodega.Activo) throw new ConflictException("Activa la bodega para agregar un estante.");
        var estante = new Estante { Bodega = bodega, Codigo = Codigo(request.Codigo), Nombre = Nombre(request.Nombre) };
        db.Estantes.Add(estante);
        if (!await GuardarAltaAsync(EstanteConfiguration.CodigoUnico, ct))
            return Conflict(new { campo = "codigo", detail = "Ya existe un estante con este código en esta bodega." });
        await transaccion.CommitAsync(ct);
        return StatusCode(StatusCodes.Status201Created, Ficha(estante));
    }

    [HttpPut("{id:long}/estantes/{estanteId:long}")]
    public async Task<ActionResult<EstanteDto>> EditarEstante(long id, long estanteId, EditarUbicacionRequest request, CancellationToken ct)
    {
        var estante = await Estantes(await EmpresaAsync(ct), id).Include(x => x.Bodega)
            .SingleOrDefaultAsync(x => x.Id == estanteId, ct);
        if (estante is null) return NotFound();
        estante.Nombre = Nombre(request.Nombre);
        await db.SaveChangesAsync(ct);
        return Ok(Ficha(estante));
    }

    [HttpPut("{id:long}/estantes/{estanteId:long}/estado")]
    public async Task<ActionResult<EstanteDto>> EstadoEstante(long id, long estanteId, EstadoUbicacionRequest request, CancellationToken ct)
    {
        var empresa = await EmpresaAsync(ct);
        await using var transaccion = await db.IniciarTransaccionAsync(ct);
        var bodega = await db.BloquearBodegaAsync(empresa, id, ct);
        if (bodega is null) return NotFound();
        var estante = await db.BloquearEstanteAsync(id, estanteId, ct);
        if (estante is null) return NotFound();
        if (!request.Activo && await db.ConSaldoFisico(empresa).AnyAsync(x => x.EstanteId == estanteId, ct))
            throw new ConflictException("Este estante tiene existencias.");
        if (request.Activo && !bodega.Activo)
            throw new ConflictException("Activa la bodega para reactivar este estante.");
        estante.Activo = request.Activo;
        await db.SaveChangesAsync(ct);
        await transaccion.CommitAsync(ct);
        return Ok(new EstanteDto(estante.Id, estante.Codigo, estante.Nombre, estante.Activo, estante.Activo && bodega.Activo));
    }

    private async Task<long> EmpresaAsync(CancellationToken ct) =>
        (await acceso.ConsultarAsync(ct))?.Empresa?.Id ?? throw new UnauthorizedAccessException();
    private IQueryable<Bodega> Bodegas(long empresa) => db.Bodegas.Where(x => x.EmpresaId == empresa);
    private IQueryable<Estante> Estantes(long empresa, long bodega) =>
        db.Estantes.Where(x => x.BodegaId == bodega && x.Bodega.EmpresaId == empresa);

    private async Task<bool> GuardarAltaAsync(string indice, CancellationToken ct)
    {
        try { await db.SaveChangesAsync(ct); return true; }
        catch (DbUpdateException ex) when (ex.InnerException is PostgresException
            { SqlState: PostgresErrorCodes.UniqueViolation } pg && pg.ConstraintName == indice) { return false; }
    }

    private static BodegaDto Ficha(Bodega b) => new(b.Id, b.Codigo, b.Nombre, b.Activo);
    private static EstanteDto Ficha(Estante e) => new(e.Id, e.Codigo, e.Nombre, e.Activo, e.Activo && e.Bodega.Activo);

    private static string Codigo(string? valor) => Texto(valor, "codigo", BodegaConfiguration.LongitudCodigo, "Ingresa un código válido.", true)!;
    private static string? Nombre(string? valor, bool requerido = false) =>
        Texto(valor, "nombre", BodegaConfiguration.LongitudNombre, "Ingresa un nombre válido.", requerido);

    private static string? Texto(string? valor, string campo, int max, string mensaje, bool requerido)
    {
        var texto = valor?.Trim();
        if (texto is { Length: > 0 } && texto.Length <= max && !texto.Any(char.IsControl)) return texto;
        if (!requerido && string.IsNullOrEmpty(texto)) return null;
        throw new ValidationException([new ValidationFailure(campo, mensaje)]);
    }
}
