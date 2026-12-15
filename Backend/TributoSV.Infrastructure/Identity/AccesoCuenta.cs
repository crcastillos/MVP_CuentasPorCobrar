using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using TributoSV.Application.Common.Interfaces;
using TributoSV.Infrastructure.Persistence;

namespace TributoSV.Infrastructure.Identity;

public sealed record PerfilEmpresa(long Id, string? Nit, string RazonSocial);

public sealed record AccesoCuentaDto(bool AdministracionInnovasal, bool Legado, PerfilEmpresa? Empresa, bool CarteraEmpresa,
    bool SoloRevisionPresupuestos, bool PuedeRevisarPresupuestos)
{
    public bool Configuraciones => AdministracionInnovasal;
    public bool Presupuestos => Empresa is not null && (CarteraEmpresa || PuedeRevisarPresupuestos);
}

public sealed class AccesoCuenta(AppDbContext db, ICurrentUserService usuario)
{
    private Task<AccesoCuentaDto?>? _acceso;

    public Task<AccesoCuentaDto?> ConsultarAsync(CancellationToken ct)
        => _acceso ??= CargarAsync(ct);

    private async Task<AccesoCuentaDto?> CargarAsync(CancellationToken ct)
    {
        if (usuario.UserId is not { } id) return null;

        var cuenta = await db.Users.AsNoTracking().Where(user => user.Id == id)
            .Select(user => new
            {
                user.AdministracionEmpresasInnovasal,
                user.ReservadaParaEmpresa,
                user.EmailConfirmed,
                SoloRevision = db.PertenenciasEmpresa.Any(p => p.UsuarioId == user.Id && p.SoloRevisionPresupuestos),
                RevisorHabilitado = db.PertenenciasEmpresa.Any(p => p.UsuarioId == user.Id && p.SoloRevisionPresupuestos
                    && p.PuedeDecidirPresupuestos && p.Empresa.CarteraHabilitada),
                CarteraEmpresa = db.PertenenciasEmpresa.Any(pertenencia =>
                    pertenencia.UsuarioId == user.Id && pertenencia.Empresa.CarteraHabilitada),
                Empresa = db.PertenenciasEmpresa.Where(pertenencia => pertenencia.UsuarioId == user.Id)
                    .Select(pertenencia => new PerfilEmpresa(pertenencia.EmpresaId,
                        pertenencia.Empresa.NitNormalizado, pertenencia.Empresa.RazonSocial))
                    .FirstOrDefault(),
            })
            .SingleOrDefaultAsync(ct);
        if (cuenta is null) return null;

        return new AccesoCuentaDto(
            cuenta.Empresa is null && !cuenta.ReservadaParaEmpresa && cuenta.AdministracionEmpresasInnovasal == true,
            cuenta.Empresa is null && !cuenta.ReservadaParaEmpresa && cuenta.AdministracionEmpresasInnovasal is null,
            cuenta.Empresa, cuenta.CarteraEmpresa && !cuenta.SoloRevision, cuenta.SoloRevision,
            cuenta.EmailConfirmed && cuenta.RevisorHabilitado);
    }
}

public enum AmbitoCuenta
{
    Personal,
    Legado,
    AdministracionInnovasal,
    Cartera,
    AdministrarCartera,
    Configuraciones,
    ConsultarCatalogosMaestros,
    Proveedores,
    Presupuestos,
}

public sealed record RequisitoAccesoCuenta(AmbitoCuenta Ambito) : IAuthorizationRequirement
{
    public const string Personal = "CuentaPersonal";
    public const string Legado = "CuentaLegada";
    public const string AdministracionInnovasal = "AdministracionEmpresasInnovasal";
    public const string Cartera = "CuentaCartera";
    public const string AdministrarCartera = "AdministrarCuentaCartera";
    public const string Configuraciones = "AdministrarConfiguraciones";
    public const string ConsultarCatalogosMaestros = "ConsultarCatalogosMaestros";
    public const string Proveedores = "ProveedoresEmpresa";
    public const string Compras = "ComprasEmpresa";
    public const string Productos = "ProductosEmpresa";
    public const string Bodegas = "BodegasEmpresa";
    public const string Inventario = "InventarioEmpresa";
    public const string Presupuestos = "PresupuestosEmpresa";

    public static AuthorizationPolicy CrearPolitica(AmbitoCuenta ambito)
        => new AuthorizationPolicyBuilder().RequireAuthenticatedUser()
            .AddRequirements(new RequisitoAccesoCuenta(ambito)).Build();
}

public sealed class AutorizarAccesoCuenta(AccesoCuenta cuentas, AppDbContext db) : AuthorizationHandler<RequisitoAccesoCuenta>
{
    protected override async Task HandleRequirementAsync(AuthorizationHandlerContext context, RequisitoAccesoCuenta requirement)
    {
        if (context.User.Identity?.IsAuthenticated != true) return;
        var ct = (context.Resource as HttpContext)?.RequestAborted ?? CancellationToken.None;
        var acceso = await cuentas.ConsultarAsync(ct);
        if (acceso is null) return;
        if (acceso.SoloRevisionPresupuestos && requirement.Ambito is not (AmbitoCuenta.Personal or AmbitoCuenta.Presupuestos))
            return;

        var autorizado = requirement.Ambito switch
        {
            AmbitoCuenta.Personal => true,
            AmbitoCuenta.Legado => acceso.Legado,
            AmbitoCuenta.AdministracionInnovasal => acceso.AdministracionInnovasal,
            AmbitoCuenta.Cartera => acceso.Legado || acceso.CarteraEmpresa,
            AmbitoCuenta.AdministrarCartera => acceso.CarteraEmpresa || (acceso.Legado && context.User.IsInRole("Admin")),
            AmbitoCuenta.Configuraciones => acceso.Configuraciones,
            AmbitoCuenta.ConsultarCatalogosMaestros => acceso.Configuraciones || acceso.Legado || acceso.CarteraEmpresa,
            AmbitoCuenta.Proveedores => acceso.Empresa is not null,
            AmbitoCuenta.Presupuestos => acceso.Presupuestos,
            _ => false,
        };
        if (!autorizado) return;
        if (requirement.Ambito is AmbitoCuenta.Cartera or AmbitoCuenta.AdministrarCartera)
            db.EmpresaCarteraId = acceso.CarteraEmpresa ? acceso.Empresa?.Id : null;
        context.Succeed(requirement);
    }
}
