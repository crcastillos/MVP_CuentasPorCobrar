using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TributoSV.Domain.Entities;
using TributoSV.Infrastructure.Identity;

namespace TributoSV.Infrastructure.Persistence.Configurations;

public sealed class DespachoVentaConfiguration : IEntityTypeConfiguration<DespachoVenta>,
    IEntityTypeConfiguration<LineaDespachoVenta>
{
    public void Configure(EntityTypeBuilder<DespachoVenta> b)
    {
        b.ToTable("despachos_venta");
        b.HasIndex(x => new { x.EmpresaId, x.Clave }).IsUnique();
        b.Property(x => x.Huella).HasMaxLength(64);
        b.HasOne(x => x.Venta).WithMany(x => x.Despachos).HasForeignKey(x => new { x.EmpresaId, x.VentaId })
            .HasPrincipalKey(x => new { x.EmpresaId, x.Id }).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.ActorId).OnDelete(DeleteBehavior.Restrict);
    }

    public void Configure(EntityTypeBuilder<LineaDespachoVenta> b)
    {
        b.ToTable("despacho_venta_lineas", t => t.HasCheckConstraint("ck_despacho_cantidad",
            "cantidad > 0 AND cantidad < 100000000000000 AND scale(cantidad) <= 4"));
        b.HasKey(x => new { x.DespachoId, x.DescargoId });
        b.HasAlternateKey(x => new { x.EmpresaId, x.VentaId, x.DespachoId, x.DescargoId });
        b.HasOne<DespachoVenta>().WithMany(x => x.Lineas).HasForeignKey(x => new { x.EmpresaId, x.VentaId, x.DespachoId })
            .HasPrincipalKey(x => new { x.EmpresaId, x.VentaId, x.Id }).OnDelete(DeleteBehavior.Restrict);
        b.HasOne(x => x.Descargo).WithMany(x => x.LineasDespacho).HasForeignKey(x => new { x.EmpresaId, x.VentaId, x.DescargoId })
            .HasPrincipalKey(x => new { x.EmpresaId, x.VentaId, x.Id }).OnDelete(DeleteBehavior.Restrict);
    }
}
