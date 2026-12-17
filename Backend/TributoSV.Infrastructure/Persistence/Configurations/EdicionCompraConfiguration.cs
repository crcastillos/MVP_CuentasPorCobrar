using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TributoSV.Domain.Entities;
using TributoSV.Infrastructure.Identity;

namespace TributoSV.Infrastructure.Persistence.Configurations;

public sealed class EdicionCompraConfiguration : IEntityTypeConfiguration<EdicionCompra>, IEntityTypeConfiguration<CompensacionCompra>
{
    public void Configure(EntityTypeBuilder<EdicionCompra> b)
    {
        b.ToTable("ediciones_compra");
        b.HasIndex(x => new { x.EmpresaId, x.Clave }).IsUnique();
        b.HasOne<Compra>().WithMany().HasForeignKey(x => new { x.EmpresaId, x.CompraId })
            .HasPrincipalKey(x => new { x.EmpresaId, x.Id }).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.Actor).OnDelete(DeleteBehavior.Restrict);
        b.Property(x => x.Huella).HasMaxLength(64);
        b.Property(x => x.RevisionResultante).HasMaxLength(64);
        b.Property(x => x.Motivo).HasMaxLength(500);
        b.Property(x => x.Antes).HasColumnType("jsonb");
        b.Property(x => x.Despues).HasColumnType("jsonb");
    }

    public void Configure(EntityTypeBuilder<CompensacionCompra> b)
    {
        b.ToTable("compensaciones_compra");
        b.HasOne(x => x.EdicionCompra).WithMany(x => x.Compensaciones).HasForeignKey(x => x.EdicionCompraId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne(x => x.IngresoLinea).WithOne(x => x.Compensacion).HasForeignKey<CompensacionCompra>(x => x.IngresoLineaId)
            .OnDelete(DeleteBehavior.Restrict);
        b.HasOne<LineaCompra>().WithMany().HasForeignKey(x => x.CompraLineaId).OnDelete(DeleteBehavior.Restrict);
    }
}
