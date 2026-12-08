using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace TributoSV.Infrastructure.Persistence;

/// <summary>
/// Permite a `dotnet ef` crear el DbContext sin ejecutar la aplicación.
/// Lee la cadena de conexión de: variable de entorno `ConnectionStrings__DefaultConnection`,
/// User Secrets del proyecto Api (`tributo-sv-dte-api`) o un valor de relleno (solo para `migrations add`).
/// </summary>
public class DesignTimeDbContextFactory : IDesignTimeDbContextFactory<AppDbContext>
{
    private const string UserSecretsId = "tributo-sv-dte-api";

    public AppDbContext CreateDbContext(string[] args)
    {
        var global = Environment.GetEnvironmentVariable("ConnectionStrings__DefaultConnection");
        var local = ConexionPostgres.EsValida(global) ? null : LeerUserSecret("ConnectionStrings:DefaultConnection");
        var connectionString = ConexionPostgres.EsValida(global) ? global
            : ConexionPostgres.EsValida(local) ? local
            : global ?? local ?? "Host=localhost;Port=5432;Database=tributo_sv;Username=postgres;Password=postgres";
        if (!ConexionPostgres.EsValida(connectionString))
            throw new InvalidOperationException("Configura ConnectionStrings__DefaultConnection o User Secrets con una cadena PostgreSQL válida.");

        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseNpgsql(connectionString)
            .UseSnakeCaseNamingConvention()
            .Options;

        return new AppDbContext(options);
    }

    private static string? LeerUserSecret(string clave)
    {
        try
        {
            var baseDir = OperatingSystem.IsWindows()
                ? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "Microsoft", "UserSecrets")
                : Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), ".microsoft", "usersecrets");

            var path = Path.Combine(baseDir, UserSecretsId, "secrets.json");
            if (!File.Exists(path)) return null;

            using var doc = JsonDocument.Parse(File.ReadAllText(path));
            if (doc.RootElement.TryGetProperty(clave, out var flat)) return flat.GetString();

            JsonElement? current = doc.RootElement;
            foreach (var parte in clave.Split(':'))
            {
                if (current is null || !current.Value.TryGetProperty(parte, out var next)) return null;
                current = next;
            }
            return current?.GetString();
        }
        catch
        {
            return null;
        }
    }
}
