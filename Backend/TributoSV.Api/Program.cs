using Microsoft.AspNetCore.RateLimiting;
using TributoSV.Api.Middleware;
using TributoSV.Application;
using TributoSV.Infrastructure;
using TributoSV.Infrastructure.Identity;
using TributoSV.Infrastructure.Persistence;

var builder = WebApplication.CreateBuilder(args);

// En desarrollo, una variable global de otro proyecto puede contener una cadena
// de SQL Server. En ese caso se usa la conexión PostgreSQL de User Secrets.
if (builder.Environment.IsDevelopment())
{
    var global = Environment.GetEnvironmentVariable("ConnectionStrings__DefaultConnection");
    if (!string.IsNullOrWhiteSpace(global) && !ConexionPostgres.EsValida(global))
    {
        var secretos = new ConfigurationBuilder().AddUserSecrets<Program>(optional: true).Build();
        var conexionLocal = secretos.GetConnectionString("DefaultConnection");
        if (ConexionPostgres.EsValida(conexionLocal))
        {
            builder.Configuration["ConnectionStrings:DefaultConnection"] = conexionLocal;
            Console.WriteLine("La conexión global no es PostgreSQL. Se utilizará la conexión local configurada en User Secrets.");
        }
    }
}

// Solo consola: evita que el proveedor EventLog (no disponible en algunos entornos)
// enmascare el error real cuando una operación necesita registrarse.
builder.Logging.ClearProviders();
builder.Logging.AddConsole();

builder.Services.AddControllers();
builder.Services.AddDataProtection();
builder.Services.AddScoped<TributoSV.Api.Proveedores.AltaProveedorDesdeJson>();
builder.Services.AddOpenApi();

builder.Services.AddCors(options =>
{
    var origins = (builder.Configuration["Cors:Origins"] ?? "http://localhost:5173")
        .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
    options.AddDefaultPolicy(policy => policy.WithOrigins(origins).AllowAnyHeader().AllowAnyMethod().AllowCredentials());
});

builder.Services.AddRateLimiter(options =>
{
    options.AddFixedWindowLimiter("auth", o =>
    {
        o.PermitLimit = 10;
        o.Window = TimeSpan.FromMinutes(1);
    });
    options.AddFixedWindowLimiter("otp", o =>
    {
        o.PermitLimit = 5;
        o.Window = TimeSpan.FromMinutes(5);
    });
    options.AddFixedWindowLimiter("captcha", o =>
    {
        o.PermitLimit = 20;
        o.Window = TimeSpan.FromMinutes(5);
    });
    options.AddFixedWindowLimiter("invitaciones", o =>
    {
        o.PermitLimit = 60;
        o.Window = TimeSpan.FromMinutes(1);
    });
});

builder.Services.AddApplication();
builder.Services.AddInfrastructure(builder.Configuration);

var app = builder.Build();

app.UseMiddleware<ExceptionHandlingMiddleware>();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.UseCors();
app.UseRateLimiter();

app.UseHttpsRedirection();

app.UseAuthentication();
app.UseMiddleware<CorteCarteraMiddleware>();
app.UseAuthorization();

app.MapControllers();
app.MapGet("/health", () => Results.Ok(new { status = "ok" }));

// Siembra roles y (opcional) administrador inicial
await IdentitySeeder.SeedAsync(app.Services);

// Siembra catálogos desde seed/catalogs.json (si existe). Omite tablas ausentes
// para permitir iniciar la API contra un esquema anterior.
await CatalogSeeder.SeedAsync(app.Services);

app.Run();
