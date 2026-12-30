using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TributoSV.Domain.Entities;
using TributoSV.Infrastructure.Identity;

namespace TributoSV.Infrastructure.Persistence.Configurations;

public sealed class ReintegroInvalidacionConfiguration : IEntityTypeConfiguration<ReintegroInvalidacion>, IEntityTypeConfiguration<LineaReintegroInvalidacion>
{
    public void Configure(EntityTypeBuilder<ReintegroInvalidacion> b)
    {
        b.ToTable("reintegros_invalidacion");
        b.HasAlternateKey(x => new { x.EmpresaId, x.VentaId, x.Id });
        b.HasIndex(x => new { x.EmpresaId, x.Clave }).IsUnique();
        b.Property(x => x.Huella).HasMaxLength(64);
        b.Property(x => x.Motivo).HasMaxLength(500);
        b.Property(x => x.ReferenciaVerificacion).HasMaxLength(250);
        b.HasOne(x => x.Venta).WithMany().HasForeignKey(x => new { x.EmpresaId, x.VentaId })
            .HasPrincipalKey(x => new { x.EmpresaId, x.Id }).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<RespaldoFiscalDevolucion>().WithMany().HasForeignKey(x => new { x.EmpresaId, x.RespaldoId })
            .HasPrincipalKey(x => new { x.EmpresaId, x.Id }).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.ActorId).OnDelete(DeleteBehavior.Restrict);
    }

    public void Configure(EntityTypeBuilder<LineaReintegroInvalidacion> b)
    {
        b.ToTable("reintegro_invalidacion_lineas", t =>
        {
            t.HasCheckConstraint("ck_reintegro_cantidad", "cantidad > 0 AND cantidad < 100000000000000 AND scale(cantidad) <= 4");
            t.HasCheckConstraint("ck_reintegro_condicion", "condicion IN ('apta','danada','vencida')");
        });
        b.Property(x => x.Cantidad).HasPrecision(18, 4);
        b.Property(x => x.Condicion).HasMaxLength(10);
        b.HasIndex(x => new { x.ReintegroId, x.DescargoId }).IsUnique();
        b.HasIndex(x => x.IngresoLineaId).IsUnique();
        b.HasOne(x => x.Reintegro).WithMany(x => x.Lineas).HasForeignKey(x => new { x.EmpresaId, x.VentaId, x.ReintegroId })
            .HasPrincipalKey(x => new { x.EmpresaId, x.VentaId, x.Id }).OnDelete(DeleteBehavior.Restrict);
        b.HasOne(x => x.Descargo).WithMany().HasForeignKey(x => new { x.EmpresaId, x.VentaId, x.DescargoId })
            .HasPrincipalKey(x => new { x.EmpresaId, x.VentaId, x.Id }).OnDelete(DeleteBehavior.Restrict);
        b.HasOne(x => x.IngresoLinea).WithOne(x => x.ReintegroInvalidacion).HasForeignKey<LineaReintegroInvalidacion>(x => new { x.EmpresaId, x.IngresoLineaId })
            .HasPrincipalKey<LineaIngresoInventario>(x => new { x.EmpresaId, x.Id }).OnDelete(DeleteBehavior.Restrict);
    }
}
