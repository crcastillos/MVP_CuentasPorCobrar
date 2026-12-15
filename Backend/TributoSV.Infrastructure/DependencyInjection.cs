using System.Text;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.Tokens;
using TributoSV.Application.Common.Interfaces;
using TributoSV.Infrastructure.Identity;
using TributoSV.Infrastructure.Persistence;

namespace TributoSV.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration configuration)
    {
        var connectionString = configuration.GetConnectionString("DefaultConnection");
        if (!ConexionPostgres.EsValida(connectionString))
            throw new InvalidOperationException("Configura ConnectionStrings:DefaultConnection con una cadena PostgreSQL válida. Revisa la variable de entorno ConnectionStrings__DefaultConnection y los User Secrets del proyecto API.");

        services.AddDbContext<AppDbContext>(options =>
        {
            options.UseNpgsql(connectionString);
            options.UseSnakeCaseNamingConvention();
        });

        services.AddScoped<IAppDbContext>(sp => sp.GetRequiredService<AppDbContext>());

        services.AddIdentityCore<ApplicationUser>(options =>
        {
            options.Password.RequiredLength = 8;
            options.Password.RequireUppercase = true;
            options.Password.RequireLowercase = true;
            options.Password.RequireDigit = true;
            options.User.RequireUniqueEmail = true;
        })
        .AddRoles<ApplicationRole>()
        .AddEntityFrameworkStores<AppDbContext>()
        .AddSignInManager()
        .AddDefaultTokenProviders();

        var jwt = configuration.GetSection(JwtSettings.SectionName).Get<JwtSettings>()
            ?? throw new InvalidOperationException("Falta la configuración 'Jwt'.");

        services.Configure<JwtSettings>(configuration.GetSection(JwtSettings.SectionName));

        services.AddAuthentication(options =>
        {
            options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
            options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
        })
        .AddJwtBearer(options =>
        {
            options.TokenValidationParameters = new TokenValidationParameters
            {
                ValidateIssuer = true,
                ValidateAudience = true,
                ValidateLifetime = true,
                ValidateIssuerSigningKey = true,
                ValidIssuer = jwt.Issuer,
                ValidAudience = jwt.Audience,
                IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwt.Secret)),
                ClockSkew = TimeSpan.FromMinutes(1),
            };
        });

        services.AddAuthorization(options =>
        {
            options.DefaultPolicy = RequisitoAccesoCuenta.CrearPolitica(AmbitoCuenta.Legado);
            options.AddPolicy(RequisitoAccesoCuenta.Legado, options.DefaultPolicy);
            options.AddPolicy(RequisitoAccesoCuenta.Personal, RequisitoAccesoCuenta.CrearPolitica(AmbitoCuenta.Personal));
            options.AddPolicy(RequisitoAccesoCuenta.Cartera, RequisitoAccesoCuenta.CrearPolitica(AmbitoCuenta.Cartera));
            options.AddPolicy(RequisitoAccesoCuenta.Presupuestos, RequisitoAccesoCuenta.CrearPolitica(AmbitoCuenta.Presupuestos));
            options.AddPolicy(RequisitoAccesoCuenta.Configuraciones,
                RequisitoAccesoCuenta.CrearPolitica(AmbitoCuenta.Configuraciones));
            options.AddPolicy(RequisitoAccesoCuenta.ConsultarCatalogosMaestros,
                RequisitoAccesoCuenta.CrearPolitica(AmbitoCuenta.ConsultarCatalogosMaestros));
            options.AddPolicy(RequisitoAccesoCuenta.Proveedores, RequisitoAccesoCuenta.CrearPolitica(AmbitoCuenta.Proveedores));
            options.AddPolicy(RequisitoAccesoCuenta.Compras, RequisitoAccesoCuenta.CrearPolitica(AmbitoCuenta.Proveedores));
            options.AddPolicy(RequisitoAccesoCuenta.Productos, RequisitoAccesoCuenta.CrearPolitica(AmbitoCuenta.Proveedores));
            options.AddPolicy(RequisitoAccesoCuenta.Bodegas, RequisitoAccesoCuenta.CrearPolitica(AmbitoCuenta.Proveedores));
            options.AddPolicy(RequisitoAccesoCuenta.Inventario, RequisitoAccesoCuenta.CrearPolitica(AmbitoCuenta.Proveedores));
            options.AddPolicy(RequisitoAccesoCuenta.AdministrarCartera,
                RequisitoAccesoCuenta.CrearPolitica(AmbitoCuenta.AdministrarCartera));
            options.AddPolicy(RequisitoAccesoCuenta.AdministracionInnovasal,
                RequisitoAccesoCuenta.CrearPolitica(AmbitoCuenta.AdministracionInnovasal));
        });
        services.AddScoped<AccesoCuenta>();
        services.AddScoped<ProvisionRevisorPresupuestos>();
        services.AddScoped<TributoSV.Infrastructure.Proveedores.ProveedoresService>();
        services.AddScoped<IAuthorizationHandler, AutorizarAccesoCuenta>();
        services.AddScoped<EmpresasService>();
        services.AddScoped<InvitacionesAdministradorService>();

        services.AddHttpContextAccessor();
        services.AddScoped<IIdentityService, IdentityService>();
        services.AddScoped<ICurrentUserService, CurrentUserService>();
        services.AddScoped<IOtpService, OtpService>();
        services.AddScoped<ICaptchaService, CaptchaService>();
        services.AddScoped<IEmailSender, SmtpEmailSender>();
        services.AddScoped<ISmtpSettingsService, SmtpSettingsService>();
        if (configuration.GetValue("Inicio:EjecutarMantenimiento", true))
            services.AddHostedService<RefreshTokenCleanupService>();

        return services;
    }
}
