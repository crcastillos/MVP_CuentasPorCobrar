using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TributoSV.Domain.Entities;
using TributoSV.Infrastructure.Identity;

namespace TributoSV.Infrastructure.Persistence.Configurations;

public sealed class CompraConfiguration : IEntityTypeConfiguration<Compra>
{
    public const string CodigoUnico = "ux_compras_empresa_codigo_generacion";

    public void Configure(EntityTypeBuilder<Compra> b)
    {
        b.ToTable("compras");
        b.HasIndex(x => new { x.EmpresaId, x.CodigoGeneracion }).IsUnique().HasDatabaseName(CodigoUnico);
        b.HasOne<Empresa>().WithMany().HasForeignKey(x => x.EmpresaId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne(x => x.Proveedor).WithMany().HasForeignKey(x => new { x.EmpresaId, x.ProveedorId })
            .HasPrincipalKey(x => new { x.EmpresaId, x.Id }).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.ConfirmadoPor).OnDelete(DeleteBehavior.Restrict);
        b.Property(x => x.Tipo).HasMaxLength(2);
        b.Property(x => x.Ambiente).HasMaxLength(2);
        b.Property(x => x.NumeroControl).HasMaxLength(31);
        b.Property(x => x.Moneda).HasMaxLength(3);
        b.Property(x => x.IdentificadorEmisor).HasMaxLength(14);
        b.Property(x => x.NrcEmisor).HasMaxLength(8);
        b.Property(x => x.Total).HasPrecision(18, 2);
    }
}
