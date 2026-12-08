using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TributoSV.Domain.Entities;

namespace TributoSV.Infrastructure.Persistence.Configurations;

public class EmisorConfiguration : IEntityTypeConfiguration<Emisor>
{
    public void Configure(EntityTypeBuilder<Emisor> b)
    {
        b.ToTable("emisores");
        b.HasKey(x => x.Id);

        b.Property(x => x.Nit).HasMaxLength(20);
        b.Property(x => x.Nrc).HasMaxLength(20);
        b.Property(x => x.Nombre).HasMaxLength(500).IsRequired();
        b.Property(x => x.CodActividad).HasMaxLength(20);
        b.Property(x => x.DescActividad).HasMaxLength(500);
        b.Property(x => x.NombreComercial).HasMaxLength(500);
        b.Property(x => x.TipoEstablecimiento).HasMaxLength(10);
        b.Property(x => x.Telefono).HasMaxLength(50);
        b.Property(x => x.Correo).HasMaxLength(250);
        b.Property(x => x.CodEstable).HasMaxLength(50);
        b.Property(x => x.CodPuntoVenta).HasMaxLength(50);
        b.Property(x => x.CodEstableMH).HasMaxLength(50);
        b.Property(x => x.CodPuntoVentaMH).HasMaxLength(50);
        b.Property(x => x.DireccionDepartamento).HasMaxLength(10);
        b.Property(x => x.DireccionMunicipio).HasMaxLength(10);
        b.Property(x => x.DireccionDistrito).HasMaxLength(10);
        b.Property(x => x.DireccionComplemento).HasMaxLength(500);

        b.HasOne<Empresa>().WithMany().HasForeignKey(x => x.EmpresaId).OnDelete(DeleteBehavior.Restrict);
        b.HasIndex(x => x.Nit).IsUnique().HasFilter("empresa_id IS NULL AND nit IS NOT NULL");
        b.HasIndex(x => new { x.EmpresaId, x.Nit }).IsUnique().HasFilter("empresa_id IS NOT NULL AND nit IS NOT NULL");
    }
}

public class ReceptorConfiguration : IEntityTypeConfiguration<Receptor>
{
    public void Configure(EntityTypeBuilder<Receptor> b)
    {
        b.ToTable("receptores");
        b.HasKey(x => x.Id);

        b.Property(x => x.TipoDocumento).HasMaxLength(10);
        b.Property(x => x.NumDocumento).HasMaxLength(50);
        b.Property(x => x.Nit).HasMaxLength(20);
        b.Property(x => x.Nrc).HasMaxLength(20);
        b.Property(x => x.Nombre).HasMaxLength(500).IsRequired();
        b.Property(x => x.CodActividad).HasMaxLength(20);
        b.Property(x => x.DescActividad).HasMaxLength(500);
        b.Property(x => x.NombreComercial).HasMaxLength(500);
        b.Property(x => x.Telefono).HasMaxLength(50);
        b.Property(x => x.Correo).HasMaxLength(250);
        b.Property(x => x.DireccionDepartamento).HasMaxLength(10);
        b.Property(x => x.DireccionMunicipio).HasMaxLength(10);
        b.Property(x => x.DireccionDistrito).HasMaxLength(10);
        b.Property(x => x.DireccionComplemento).HasMaxLength(500);

        b.HasOne<Empresa>().WithMany().HasForeignKey(x => x.EmpresaId).OnDelete(DeleteBehavior.Restrict);
        b.HasIndex(x => x.Nit).IsUnique().HasFilter("empresa_id IS NULL AND nit IS NOT NULL");
        b.HasIndex(x => new { x.EmpresaId, x.Nit }).IsUnique().HasFilter("empresa_id IS NOT NULL AND nit IS NOT NULL");
        b.HasIndex(x => new { x.TipoDocumento, x.NumDocumento })
            .IsUnique()
            .HasFilter("empresa_id IS NULL AND tipo_documento IS NOT NULL AND num_documento IS NOT NULL");
        b.HasIndex(x => new { x.EmpresaId, x.TipoDocumento, x.NumDocumento }).IsUnique()
            .HasFilter("empresa_id IS NOT NULL AND tipo_documento IS NOT NULL AND num_documento IS NOT NULL");
    }
}
