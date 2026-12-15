using System.Net.Mail;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using TributoSV.Domain.Entities;
using TributoSV.Infrastructure.Persistence;

namespace TributoSV.Infrastructure.Identity;

public sealed class ProvisionRevisorPresupuestos(AppDbContext db, UserManager<ApplicationUser> identity)
{
    public async Task<string> EjecutarAsync(long empresaId, string correo, bool vincular, CancellationToken ct)
    {
        if (!MailAddress.TryCreate(correo, out var direccion) || direccion.Address != correo)
            throw new InvalidOperationException("Indica un correo válido sin nombre de presentación.");
        var normalizado = identity.NormalizeEmail(correo)!;
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        await db.BloquearCorreoCuentaAsync(normalizado, ct);
        if (!await db.Empresas.AnyAsync(e => e.Id == empresaId && e.CarteraHabilitada, ct))
            throw new InvalidOperationException("La empresa indicada no tiene cartera habilitada.");
        var cuentas = await db.Users.Where(u => u.NormalizedEmail == normalizado || u.NormalizedUserName == normalizado).ToListAsync(ct);
        if (cuentas.Count > 1 || await db.InvitacionesAdministrador.AnyAsync(x => x.EmailNormalizado == normalizado, ct))
            throw new InvalidOperationException("Hay un conflicto con la identidad o una invitación existente.");

        var cuenta = cuentas.SingleOrDefault();
        if (cuenta is null)
        {
            cuenta = new ApplicationUser { UserName = Guid.NewGuid().ToString("N"), Email = correo, ReservadaParaEmpresa = true };
            if (!(await identity.CreateAsync(cuenta)).Succeeded)
                throw new InvalidOperationException("Identity no pudo reservar la cuenta.");
        }
        else if (cuenta.NormalizedEmail != normalizado || !cuenta.ReservadaParaEmpresa ||
            cuenta.AdministracionEmpresasInnovasal is not null || (await identity.GetRolesAsync(cuenta)).Any())
            throw new InvalidOperationException("La cuenta existente tiene un alcance incompatible. Se conservaron sus datos.");

        var pertenencia = await db.PertenenciasEmpresa.SingleOrDefaultAsync(x => x.UsuarioId == cuenta.Id, ct);
        if (pertenencia is not null && (pertenencia.EmpresaId != empresaId || !pertenencia.SoloRevisionPresupuestos || !pertenencia.PuedeDecidirPresupuestos))
            throw new InvalidOperationException("La cuenta ya tiene otra pertenencia o un permiso revocado. Se conservaron sus datos.");
        if (vincular && pertenencia is null)
        {
            db.PertenenciasEmpresa.Add(new PertenenciaEmpresa { UsuarioId = cuenta.Id, EmpresaId = empresaId,
                SoloRevisionPresupuestos = true, PuedeDecidirPresupuestos = true });
            await db.SaveChangesAsync(ct);
        }
        await tx.CommitAsync(ct);
        return pertenencia is null && !vincular ? "Identidad reservada sin pertenencia." : "Pertenencia exclusiva de revisión registrada.";
    }
}
