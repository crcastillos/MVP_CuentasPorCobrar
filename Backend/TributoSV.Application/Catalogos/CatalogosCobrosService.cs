using System.Text;
using FluentValidation;
using Microsoft.EntityFrameworkCore;
using TributoSV.Application.Common.Interfaces;
using TributoSV.Domain.Entities;
using TributoSV.Domain.Exceptions;
using TributoSV.Domain.Payments;

namespace TributoSV.Application.Catalogos;

public sealed record FormaCobroDto(long Id, string Codigo, string Nombre, bool Activo,
    string Banco, bool ReferenciaObligatoria, bool OtroMedioObligatorio, bool CuentaOrigenObligatoria);
public sealed record BancoCobroDto(long Id, string Nombre, bool Activo, bool EnUso);
public sealed record CatalogosCobrosDto(IReadOnlyList<FormaCobroDto> Formas, IReadOnlyList<BancoCobroDto> Bancos);
public sealed record GuardarBancoRequest(string Nombre, bool Activo);
public sealed record DisponibilidadFormaRequest(bool Activo);

public sealed class CatalogosCobrosService(IAppDbContext db)
{
    public async Task<CatalogosCobrosDto> ListarAsync(bool incluirInactivos, CancellationToken ct)
    {
        var codigos = FormasCobro.Oficiales.Keys.ToArray();
        var formas = await db.FormasPago.AsNoTracking()
            .Where(x => codigos.Contains(x.Codigo) && (incluirInactivos || x.Activo))
            .OrderBy(x => x.Codigo).ToListAsync(ct);
        var bancos = await db.InstitucionesBancarias.AsNoTracking()
            .Where(x => incluirInactivos || x.Activo)
            .OrderBy(x => x.Nombre).ThenBy(x => x.Id)
            .Select(x => new BancoCobroDto(x.Id, x.Nombre, x.Activo,
                incluirInactivos && (db.CobrosDocumentos.Any(c => c.InstitucionBancariaId == x.Id) ||
                    db.PagosProveedores.Any(p => p.InstitucionBancariaId == x.Id))))
            .ToListAsync(ct);

        return new(formas.Select(x =>
        {
            var regla = FormasCobro.Oficiales[x.Codigo];
            return new FormaCobroDto(x.Id, x.Codigo, regla.Nombre, x.Activo, regla.Banco,
                regla.ReferenciaObligatoria, regla.OtroMedioObligatorio, regla.CuentaOrigenObligatoria);
        }).ToList(), bancos);
    }

    public async Task CambiarDisponibilidadAsync(long id, bool activo, string usuarioId, CancellationToken ct)
    {
        var forma = await db.FormasPago.SingleOrDefaultAsync(x => x.Id == id, ct);
        if (forma is null || !FormasCobro.Oficiales.ContainsKey(forma.Codigo))
            throw new NotFoundException("La forma de pago no existe.");
        if (forma.Activo == activo) return;

        var ahora = DateTime.UtcNow;
        forma.Activo = activo;
        forma.UpdatedAt = ahora;
        db.CatalogoImportaciones.Add(new CatalogoImportacion
        {
            Catalogo = "formas_pago",
            Fuente = activo ? $"Activación {forma.Codigo}" : $"Desactivación {forma.Codigo}",
            FilasModificadas = 1,
            FilasInactivas = activo ? 0 : 1,
            EjecutadoPor = usuarioId,
            EjecutadoEn = ahora,
        });
        await db.SaveChangesAsync(ct);
    }

    public async Task<BancoCobroDto> GuardarBancoAsync(long? id, GuardarBancoRequest request, string usuarioId, CancellationToken ct)
    {
        var nombre = request.Nombre?.Trim();
        if (string.IsNullOrWhiteSpace(nombre) || nombre.Length > 150)
            throw new ValidationException("Escribe el nombre de la institución, con un máximo de 150 caracteres.");

        var normalizado = nombre.Normalize(NormalizationForm.FormKC).ToUpperInvariant();
        if (normalizado.Length > 300)
            throw new ValidationException("El nombre de la institución es demasiado largo.");
        if (await db.InstitucionesBancarias.AnyAsync(x => x.NombreNormalizado == normalizado && x.Id != id, ct))
            throw new ConflictException("Ya existe una institución con ese nombre.");

        var ahora = DateTime.UtcNow;
        var banco = id.HasValue
            ? await db.InstitucionesBancarias.SingleOrDefaultAsync(x => x.Id == id, ct)
                ?? throw new NotFoundException("La institución bancaria no existe.")
            : new InstitucionBancaria { CreatedAt = ahora, CreadoPor = usuarioId };

        banco.Nombre = nombre;
        banco.NombreNormalizado = normalizado;
        banco.Activo = request.Activo;
        banco.UpdatedAt = ahora;
        banco.ActualizadoPor = usuarioId;
        if (!id.HasValue) db.InstitucionesBancarias.Add(banco);
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException) when (!ct.IsCancellationRequested)
        {
            if (await db.InstitucionesBancarias.AsNoTracking().AnyAsync(x => x.NombreNormalizado == normalizado && x.Id != id, ct))
                throw new ConflictException("Ya existe una institución con ese nombre.");
            throw;
        }
        var enUso = id.HasValue && await BancoEnUsoAsync(id.Value, ct);
        return new(banco.Id, banco.Nombre, banco.Activo, enUso);
    }

    public async Task EliminarBancoAsync(long id, CancellationToken ct)
    {
        var banco = await db.InstitucionesBancarias.SingleOrDefaultAsync(x => x.Id == id, ct)
            ?? throw new NotFoundException("La institución bancaria no existe.");
        if (await BancoEnUsoAsync(id, ct))
            throw new ConflictException("La institución está vinculada a un cobro o pago. Puedes desactivarla.");
        db.InstitucionesBancarias.Remove(banco);
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException) when (!ct.IsCancellationRequested)
        {
            if (await BancoEnUsoAsync(id, ct))
                throw new ConflictException("La institución está vinculada a un cobro o pago. Puedes desactivarla.");
            throw;
        }
    }

    private async Task<bool> BancoEnUsoAsync(long id, CancellationToken ct) =>
        await db.CobrosDocumentos.AnyAsync(c => c.InstitucionBancariaId == id, ct) ||
        await db.PagosProveedores.AnyAsync(p => p.InstitucionBancariaId == id, ct);
}
