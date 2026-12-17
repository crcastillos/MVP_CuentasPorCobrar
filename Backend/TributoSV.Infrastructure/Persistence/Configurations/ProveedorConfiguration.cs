using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TributoSV.Domain.Entities;

namespace TributoSV.Infrastructure.Persistence.Configurations;

public sealed class ProveedorConfiguration : IEntityTypeConfiguration<Proveedor>
{
    public const string NitUnico = "ux_proveedores_empresa_nit";
    public const string DuiUnico = "ux_proveedores_empresa_dui";
    public const string NrcUnico = "ux_proveedores_empresa_nrc";
    public const string ExtranjeroUnico = "ux_proveedores_empresa_pais_identificacion";

    public void Configure(EntityTypeBuilder<Proveedor> b)
    {
        b.ToTable("proveedores", t =>
        {
            t.HasCheckConstraint("ck_proveedores_identificacion",
                "(pais_codigo IS NULL AND tipo_persona IS NOT NULL AND ((tipo_persona = '1' AND (nit IS NOT NULL OR dui IS NOT NULL)) OR (tipo_persona = '2' AND nit IS NOT NULL AND dui IS NULL))) OR (pais_codigo IS NOT NULL AND tipo_persona IS NULL AND nit IS NULL AND dui IS NULL AND nrc IS NULL)");
            t.HasCheckConstraint("ck_proveedores_documentos",
                "(nit IS NULL OR nit ~ '^([0-9]{9}|[0-9]{14})$') AND (dui IS NULL OR dui ~ '^[0-9]{9}$') AND (pais_codigo IS NOT NULL OR (nrc IS NOT NULL AND nrc ~ '^[0-9]{2,8}$'))");
            t.HasCheckConstraint("ck_proveedores_datos",
                "length(btrim(nombre)) > 0 AND (pais_codigo IS NOT NULL OR (actividad IS NOT NULL AND departamento IS NOT NULL AND municipio IS NOT NULL AND distrito IS NOT NULL AND coalesce(length(btrim(complemento)), 0) > 0 AND coalesce(length(btrim(telefono)), 0) >= 8 AND coalesce(length(btrim(correo)), 0) >= 6))");
        });
        b.Property(x => x.TipoPersona).HasMaxLength(20);
        b.Property(x => x.PaisCodigo).HasMaxLength(20);
        b.Property(x => x.IdentificacionExtranjera).HasMaxLength(100);
        b.Property(x => x.IdentificacionExtranjeraNormalizada).HasMaxLength(100);
        b.Property(x => x.Nombre).HasMaxLength(250);
        b.Property(x => x.NombreComercial).HasMaxLength(150);
        b.Property(x => x.Nit).HasMaxLength(14);
        b.Property(x => x.Dui).HasMaxLength(9);
        b.Property(x => x.Nrc).HasMaxLength(8);
        b.Property(x => x.Actividad).HasMaxLength(20);
        b.Property(x => x.Departamento).HasMaxLength(10);
        b.Property(x => x.Municipio).HasMaxLength(20);
        b.Property(x => x.Distrito).HasMaxLength(20);
        b.Property(x => x.Complemento).HasMaxLength(200);
        b.Property(x => x.Telefono).HasMaxLength(30);
        b.Property(x => x.Correo).HasMaxLength(100);
        b.Property(x => x.Activo).HasDefaultValue(true);
        b.Property(x => x.Revision).HasDefaultValue(0L).IsConcurrencyToken();

        b.HasIndex(x => new { x.EmpresaId, x.Nombre, x.Id });
        b.HasIndex(x => new { x.EmpresaId, x.Nit }).IsUnique().HasDatabaseName(NitUnico).HasFilter("nit IS NOT NULL");
        b.HasIndex(x => new { x.EmpresaId, x.Dui }).IsUnique().HasDatabaseName(DuiUnico).HasFilter("dui IS NOT NULL");
        b.HasIndex(x => new { x.EmpresaId, x.Nrc }).IsUnique().HasDatabaseName(NrcUnico);
        b.HasIndex(x => new { x.EmpresaId, x.PaisCodigo, x.IdentificacionExtranjeraNormalizada })
            .IsUnique().HasDatabaseName(ExtranjeroUnico).HasFilter("identificacion_extranjera_normalizada IS NOT NULL");
        b.HasOne<Pais>().WithMany().HasForeignKey(x => x.PaisCodigo).HasPrincipalKey(x => x.Codigo).OnDelete(DeleteBehavior.Restrict);

        b.HasOne<Empresa>().WithMany().HasForeignKey(x => x.EmpresaId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<TipoPersona>().WithMany().HasForeignKey(x => x.TipoPersona).HasPrincipalKey(x => x.Codigo).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<ActividadEconomica>().WithMany().HasForeignKey(x => x.Actividad).HasPrincipalKey(x => x.Codigo).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<Departamento>().WithMany().HasForeignKey(x => x.Departamento).HasPrincipalKey(x => x.Codigo).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<Municipio>().WithMany().HasForeignKey(x => new { x.Departamento, x.Municipio })
            .HasPrincipalKey(x => new { x.Departamento, x.Codigo }).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<Distrito>().WithMany().HasForeignKey(x => new { x.Departamento, x.Distrito })
            .HasPrincipalKey(x => new { x.Departamento, x.Codigo }).OnDelete(DeleteBehavior.Restrict);
    }
}

public sealed class EstadoProveedorAuditoriaConfiguration : IEntityTypeConfiguration<EstadoProveedorAuditoria>
{
    public void Configure(EntityTypeBuilder<EstadoProveedorAuditoria> b)
    {
        b.ToTable("estados_proveedor_auditoria");
        b.Property(x => x.UsuarioId).HasMaxLength(450);
        b.HasOne<Proveedor>().WithMany().HasForeignKey(x => x.ProveedorId).OnDelete(DeleteBehavior.Restrict);
    }
}
