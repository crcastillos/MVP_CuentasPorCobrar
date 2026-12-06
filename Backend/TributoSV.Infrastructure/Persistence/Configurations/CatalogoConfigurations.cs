using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TributoSV.Domain.Entities;

namespace TributoSV.Infrastructure.Persistence.Configurations;

/// <summary>Configuración común de las tablas de catálogo (código único + control de vigencia).</summary>
public static class CatalogoConfigurations
{
    public static void Apply(ModelBuilder builder)
    {
        Base(builder.Entity<Departamento>(), "CAT012");
        Territorial(builder.Entity<Municipio>(), "CAT013");
        Territorial(builder.Entity<Distrito>(), "CAT008");
        Base(builder.Entity<UnidadMedida>(), "CAT014");
        Base(builder.Entity<TipoItem>(), "CAT011");
        Base(builder.Entity<CondicionOperacion>(), "condiciones_operacion");
        Base(builder.Entity<TipoDocumento>(), "tipos_documento");
        Base(builder.Entity<Tributo>(), "CAT015");
        Base(builder.Entity<TipoDocumentoIdentificacion>(), "CAT022");
        Base(builder.Entity<TipoEstablecimiento>(), "tipos_establecimiento");
        Base(builder.Entity<FormaPago>(), "formas_pago");
        Base(builder.Entity<ActividadEconomica>(), "CAT019");
        Base(builder.Entity<Pais>(), "CAT020");
        Base(builder.Entity<TipoPersona>(), "CAT029");
        Base(builder.Entity<DomicilioFiscal>(), "CAT032");

        ConfigureMaestros(builder.Entity<CatalogoMaestro>());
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

    private static void ConfigureMaestros(EntityTypeBuilder<CatalogoMaestro> b)
    {
        b.ToTable("catalogos_maestros");
        b.HasKey(x => x.Codigo);
        b.Property(x => x.Codigo).HasMaxLength(6);
        b.Property(x => x.Titulo).HasMaxLength(150).IsRequired();
        b.Property(x => x.Descripcion).HasMaxLength(500).IsRequired();
        b.HasData(
            new CatalogoMaestro { Codigo = "CAT008", Titulo = "CAT-008_Distrito.md", Descripcion = "Distrito" },
            new CatalogoMaestro { Codigo = "CAT011", Titulo = "CAT-011_Tipo_de_item.md", Descripcion = "Tipo de ítem" },
            new CatalogoMaestro { Codigo = "CAT012", Titulo = "CAT-012_Departamento.md", Descripcion = "Departamento" },
            new CatalogoMaestro { Codigo = "CAT013", Titulo = "CAT-013_Municipio.md", Descripcion = "Municipio" },
            new CatalogoMaestro { Codigo = "CAT014", Titulo = "CAT-014_Unidad_de_Medida.md", Descripcion = "Unidad de medida" },
            new CatalogoMaestro { Codigo = "CAT015", Titulo = "CAT-015_Tributos.md", Descripcion = "Tributos" },
            new CatalogoMaestro { Codigo = "CAT019", Titulo = "CAT-019_Actividad_Economica.md", Descripcion = "Código de Actividad Económica" },
            new CatalogoMaestro { Codigo = "CAT020", Titulo = "CAT-020_Pais.md", Descripcion = "País" },
            new CatalogoMaestro { Codigo = "CAT022", Titulo = "CAT-022_Tipo_de_documento_de_identificacion.md", Descripcion = "Tipo de documento de identificación" },
            new CatalogoMaestro { Codigo = "CAT029", Titulo = "CAT-029_Tipo_de_persona.md", Descripcion = "Tipo de persona" },
            new CatalogoMaestro { Codigo = "CAT032", Titulo = "CAT-032_Domicilio_Fiscal.md", Descripcion = "Domicilio Fiscal" });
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
