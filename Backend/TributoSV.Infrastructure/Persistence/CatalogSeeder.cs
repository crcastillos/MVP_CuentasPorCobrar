using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using TributoSV.Domain.Entities;

namespace TributoSV.Infrastructure.Persistence;

/// <summary>
/// Siembra los catálogos desde `seed/catalogs.json` (generado por `Backend/scripts/export-catalogs.mjs`)
/// solo si cada tabla está vacía. Idempotente.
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

        var now = DateTime.UtcNow;

        if (!db.Departamentos.Any() && data.TryGetValue("departamentos", out var deps))
            Seed(db.Departamentos, deps, r => new Departamento { Codigo = r.Codigo, Nombre = r.Nombre, Activo = true, Fuente = "MH v1.1", CreatedAt = now, UpdatedAt = now });

        if (!db.Municipios.Any() && data.TryGetValue("municipios", out var munis))
            Seed(db.Municipios, munis, r => new Municipio { Codigo = r.Codigo, Nombre = r.Nombre, Departamento = r.Departamento ?? string.Empty, Activo = true, Fuente = "MH v1.1", CreatedAt = now, UpdatedAt = now });

        if (!db.Distritos.Any() && data.TryGetValue("distritos", out var dists))
            Seed(db.Distritos, dists, r => new Distrito { Codigo = r.Codigo, Nombre = r.Nombre, Departamento = r.Departamento ?? string.Empty, Activo = true, Fuente = "MH v1.1", CreatedAt = now, UpdatedAt = now });

        if (!db.UnidadesMedida.Any() && data.TryGetValue("unidadesMedida", out var um))
            Seed(db.UnidadesMedida, um, r => new UnidadMedida { Codigo = r.Codigo, Nombre = r.Nombre, Activo = true, Fuente = "MH v1.1", CreatedAt = now, UpdatedAt = now });

        if (!db.TiposItem.Any() && data.TryGetValue("tiposItem", out var ti))
            Seed(db.TiposItem, ti, r => new TipoItem { Codigo = r.Codigo, Nombre = r.Nombre, Activo = true, Fuente = "MH v1.1", CreatedAt = now, UpdatedAt = now });

        if (!db.CondicionesOperacion.Any() && data.TryGetValue("condicionesOperacion", out var co))
            Seed(db.CondicionesOperacion, co, r => new CondicionOperacion { Codigo = r.Codigo, Nombre = r.Nombre, Activo = true, Fuente = "MH v1.1", CreatedAt = now, UpdatedAt = now });

        if (!db.TiposDocumento.Any() && data.TryGetValue("tiposDocumento", out var td))
            Seed(db.TiposDocumento, td, r => new TipoDocumento { Codigo = r.Codigo, Nombre = r.Nombre, Activo = true, Fuente = "MH v1.1", CreatedAt = now, UpdatedAt = now });

        if (!db.Tributos.Any() && data.TryGetValue("tributos", out var tr))
            Seed(db.Tributos, tr, r => new Tributo { Codigo = r.Codigo, Nombre = r.Nombre, Activo = true, Fuente = "MH v1.1", CreatedAt = now, UpdatedAt = now });

        if (!db.TiposDocumentoIdentificacion.Any() && data.TryGetValue("tiposDocumentoIdentificacion", out var tdi))
            Seed(db.TiposDocumentoIdentificacion, tdi, r => new TipoDocumentoIdentificacion { Codigo = r.Codigo, Nombre = r.Nombre, Activo = true, Fuente = "MH v1.1", CreatedAt = now, UpdatedAt = now });

        if (!db.TiposEstablecimiento.Any() && data.TryGetValue("tiposEstablecimiento", out var te))
            Seed(db.TiposEstablecimiento, te, r => new TipoEstablecimiento { Codigo = r.Codigo, Nombre = r.Nombre, Activo = true, Fuente = "MH v1.1", CreatedAt = now, UpdatedAt = now });

        if (!db.FormasPago.Any() && data.TryGetValue("formasPago", out var fp))
            Seed(db.FormasPago, fp, r => new FormaPago { Codigo = r.Codigo, Nombre = r.Nombre, Activo = true, Fuente = "MH v1.1", CreatedAt = now, UpdatedAt = now });

        if (!db.ActividadesEconomicas.Any() && data.TryGetValue("actividadesEconomicas", out var ae))
            Seed(db.ActividadesEconomicas, ae, r => new ActividadEconomica { Codigo = r.Codigo, Nombre = r.Nombre, Activo = true, Fuente = "MH v1.1", CreatedAt = now, UpdatedAt = now });

        await db.SaveChangesAsync();
        logger.LogInformation("Catálogos sembrados correctamente.");
    }

    private static void Seed<T>(DbSet<T> set, List<SeedRow> rows, Func<SeedRow, T> factory) where T : class
    {
        foreach (var row in rows)
        {
            set.Add(factory(row));
        }
    }
}
