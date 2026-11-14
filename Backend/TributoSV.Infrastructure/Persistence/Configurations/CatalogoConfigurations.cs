using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TributoSV.Domain.Entities;

namespace TributoSV.Infrastructure.Persistence.Configurations;

/// <summary>Configuración común de las tablas de catálogo (código único + control de vigencia).</summary>
public static class CatalogoConfigurations
{
    public static void Apply(ModelBuilder builder)
    {
        Base(builder.Entity<Departamento>(), "departamentos");
        Territorial(builder.Entity<Municipio>(), "municipios");
        Territorial(builder.Entity<Distrito>(), "distritos");
        Base(builder.Entity<UnidadMedida>(), "unidades_medida");
        Base(builder.Entity<TipoItem>(), "tipos_item");
        Base(builder.Entity<CondicionOperacion>(), "condiciones_operacion");
        Base(builder.Entity<TipoDocumento>(), "tipos_documento");
        Base(builder.Entity<Tributo>(), "tributos");
        Base(builder.Entity<TipoDocumentoIdentificacion>(), "tipos_documento_identificacion");
        Base(builder.Entity<TipoEstablecimiento>(), "tipos_establecimiento");
        Base(builder.Entity<FormaPago>(), "formas_pago");
        Base(builder.Entity<ActividadEconomica>(), "actividades_economicas");

        ConfigureImportaciones(builder.Entity<CatalogoImportacion>());
    }

    private static void Common<T>(EntityTypeBuilder<T> b, string table) where T : class
    {
        b.ToTable(table);
        b.Property("Codigo").HasMaxLength(20).IsRequired();
        b.Property("Nombre").HasMaxLength(250).IsRequired();
        b.Property("Activo").HasDefaultValue(true);
        b.Property("Fuente").HasMaxLength(250);
        b.Property("VersionFuente").HasMaxLength(100);
    }

    private static void Base<T>(EntityTypeBuilder<T> b, string table) where T : class
    {
        Common(b, table);
        b.HasIndex("Codigo").IsUnique();
    }

    private static void Territorial<T>(EntityTypeBuilder<T> b, string table) where T : class
    {
        Common(b, table);
        b.Property("Departamento").HasMaxLength(10).IsRequired();
        b.HasIndex("Departamento", "Codigo").IsUnique();
    }

    private static void ConfigureImportaciones(EntityTypeBuilder<CatalogoImportacion> b)
    {
        b.ToTable("catalogo_importaciones");
        b.HasKey(x => x.Id);
        b.Property(x => x.Catalogo).HasMaxLength(100).IsRequired();
        b.Property(x => x.Fuente).HasMaxLength(250);
        b.Property(x => x.VersionFuente).HasMaxLength(100);
        b.Property(x => x.EjecutadoPor).HasMaxLength(100);
    }
}
