using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Npgsql;
using TributoSV.Domain.Entities;

namespace TributoSV.Infrastructure.Persistence;

/// <summary>
/// Siembra los catálogos desde `seed/catalogs.json` (generado por `Backend/scripts/export-catalogs.mjs`)
/// solo si cada tabla está vacía. Idempotente. Las tablas que aún no existen en el
/// esquema actual se omiten, para permitir iniciar la API contra un esquema anterior.
/// </summary>
public static class CatalogSeeder
{
    private sealed class SeedRow
    {
        public string Codigo { get; set; } = null!;
        public string Nombre { get; set; } = null!;
        public string? Departamento { get; set; }
    }

    public static async Task SeedAsync(IServiceProvider services)
    {
        using var scope = services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var config = scope.ServiceProvider.GetRequiredService<IConfiguration>();
        var env = scope.ServiceProvider.GetRequiredService<IHostEnvironment>();
        var logger = scope.ServiceProvider.GetRequiredService<ILoggerFactory>().CreateLogger("CatalogSeeder");

        var seedPath = config["Catalogos:SeedPath"] ?? "../seed/catalogs.json";
        var fullPath = Path.GetFullPath(Path.Combine(env.ContentRootPath, seedPath));

        if (!File.Exists(fullPath))
        {
            logger.LogWarning("Seed de catálogos no encontrado en {Path}. Ejecute `node Backend/scripts/export-catalogs.mjs`.", fullPath);
            return;
        }

        var json = await File.ReadAllTextAsync(fullPath);
        var data = JsonSerializer.Deserialize<Dictionary<string, List<SeedRow>>>(
            json, new JsonSerializerOptions { PropertyNameCaseInsensitive = true });

        if (data is null)
        {
            logger.LogWarning("Seed de catálogos vacío o mal formado.");
            return;
        }

        HashSet<string>? encabezados = null;
        try
        {
            encabezados = (await db.CatalogosMaestros.Select(x => x.Codigo).ToListAsync()).ToHashSet();
        }
        catch (PostgresException ex) when (ex.SqlState == "42P01")
        {
            logger.LogInformation("El esquema actual aún no contiene encabezados de catálogos.");
        }

        var now = DateTime.UtcNow;

        if (data.TryGetValue("departamentos", out var deps))
            SeedIfTableExists(logger, db.Departamentos, deps, r => new Departamento { Codigo = r.Codigo, Nombre = r.Nombre, Activo = true, Fuente = "MH v1.1", CreatedAt = now, UpdatedAt = now }, encabezados, "CAT012");

        if (data.TryGetValue("municipios", out var munis))
            SeedIfTableExists(logger, db.Municipios, munis, r => new Municipio { Codigo = r.Codigo, Nombre = r.Nombre, Departamento = r.Departamento ?? string.Empty, Activo = true, Fuente = "MH v1.1", CreatedAt = now, UpdatedAt = now }, encabezados, "CAT013");

        if (data.TryGetValue("distritos", out var dists))
            SeedIfTableExists(logger, db.Distritos, dists, r => new Distrito { Codigo = r.Codigo, Nombre = r.Nombre, Departamento = r.Departamento ?? string.Empty, Activo = true, Fuente = "MH v1.1", CreatedAt = now, UpdatedAt = now }, encabezados, "CAT008");

        if (data.TryGetValue("unidadesMedida", out var um))
            SeedIfTableExists(logger, db.UnidadesMedida, um, r => new UnidadMedida { Codigo = r.Codigo, Nombre = r.Nombre, Activo = true, Fuente = "MH v1.1", CreatedAt = now, UpdatedAt = now }, encabezados, "CAT014");

        if (data.TryGetValue("tiposItem", out var ti))
            SeedIfTableExists(logger, db.TiposItem, ti, r => new TipoItem { Codigo = r.Codigo, Nombre = r.Nombre, Activo = true, Fuente = "MH v1.1", CreatedAt = now, UpdatedAt = now }, encabezados, "CAT011");

        if (data.TryGetValue("condicionesOperacion", out var co))
            SeedIfTableExists(logger, db.CondicionesOperacion, co, r => new CondicionOperacion { Codigo = r.Codigo, Nombre = r.Nombre, Activo = true, Fuente = "MH v1.1", CreatedAt = now, UpdatedAt = now });

        if (data.TryGetValue("tiposDocumento", out var td))
            SeedIfTableExists(logger, db.TiposDocumento, td, r => new TipoDocumento { Codigo = r.Codigo, Nombre = r.Nombre, Activo = true, Fuente = "MH v1.1", CreatedAt = now, UpdatedAt = now });

        if (data.TryGetValue("tributos", out var tr))
            SeedIfTableExists(logger, db.Tributos, tr, r => new Tributo { Codigo = r.Codigo, Nombre = r.Nombre, Activo = true, Fuente = "MH v1.1", CreatedAt = now, UpdatedAt = now }, encabezados, "CAT015");

        if (data.TryGetValue("tiposDocumentoIdentificacion", out var tdi))
            SeedIfTableExists(logger, db.TiposDocumentoIdentificacion, tdi, r => new TipoDocumentoIdentificacion { Codigo = r.Codigo, Nombre = r.Nombre, Activo = true, Fuente = "MH v1.1", CreatedAt = now, UpdatedAt = now }, encabezados, "CAT022");

        if (data.TryGetValue("tiposEstablecimiento", out var te))
            SeedIfTableExists(logger, db.TiposEstablecimiento, te, r => new TipoEstablecimiento { Codigo = r.Codigo, Nombre = r.Nombre, Activo = true, Fuente = "MH v1.1", CreatedAt = now, UpdatedAt = now });

        if (data.TryGetValue("formasPago", out var fp))
            SeedIfTableExists(logger, db.FormasPago, fp, r => new FormaPago { Codigo = r.Codigo, Nombre = r.Nombre, Activo = true, Fuente = "MH v1.1", CreatedAt = now, UpdatedAt = now });

        if (data.TryGetValue("actividadesEconomicas", out var ae))
            SeedIfTableExists(logger, db.ActividadesEconomicas, ae, r => new ActividadEconomica { Codigo = r.Codigo, Nombre = r.Nombre, Activo = true, Fuente = "MH v1.1", CreatedAt = now, UpdatedAt = now }, encabezados, "CAT019");

        await db.SaveChangesAsync();
        logger.LogInformation("Catálogos sembrados correctamente.");
    }

    private static void SeedIfTableExists<T>(
        ILogger logger,
        DbSet<T> set,
        List<SeedRow> rows,
        Func<SeedRow, T> factory,
        HashSet<string>? encabezados = null,
        string? catalogo = null) where T : class
    {
        try
        {
            if (set.Any()) return;
            if (catalogo is not null && encabezados is not null && !encabezados.Contains(catalogo))
            {
                logger.LogWarning("Falta el encabezado {Catalogo}; se omite el sembrado de sus filas.", catalogo);
                return;
            }
            foreach (var row in rows)
            {
                set.Add(factory(row));
            }
        }
        catch (PostgresException ex) when (ex.SqlState == "42P01")
        {
            logger.LogInformation("El catálogo {Entidad} no existe en el esquema actual; se omite.", typeof(T).Name);
        }
    }
}
