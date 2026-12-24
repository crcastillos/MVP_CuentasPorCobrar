using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TributoSV.Domain.Entities;

namespace TributoSV.Infrastructure.Persistence.Configurations;

public sealed class AdquisicionBajoPedidoConfiguration : IEntityTypeConfiguration<AdquisicionBajoPedido>,
    IEntityTypeConfiguration<AsignacionBajoPedido>, IEntityTypeConfiguration<CambioAsignacionBajoPedido>,
    IEntityTypeConfiguration<DistribucionBajoPedido>
{
    public void Configure(EntityTypeBuilder<AdquisicionBajoPedido> b)
    {
        b.ToTable("adquisiciones_bajo_pedido");
        b.HasIndex(x => new { x.EmpresaId, x.AnticipoId }).IsUnique();
        b.HasOne(x => x.Presupuesto).WithMany().HasForeignKey(x => new { x.EmpresaId, x.PresupuestoId })
            .HasPrincipalKey(x => new { x.EmpresaId, x.Id }).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<AnticipoPresupuesto>().WithMany().HasForeignKey(x => new { x.EmpresaId, x.PresupuestoId, x.AnticipoId })
            .HasPrincipalKey(x => new { x.EmpresaId, x.PresupuestoId, x.Id }).OnDelete(DeleteBehavior.Restrict);
    }

    public void Configure(EntityTypeBuilder<AsignacionBajoPedido> b)
    {
        b.ToTable("asignaciones_bajo_pedido", t => t.HasCheckConstraint("ck_asignacion_cantidad",
            "scale(cantidad) BETWEEN 0 AND 4 AND cantidad >= 0 AND cantidad < 1000000000000"));
        b.Property(x => x.Unidad).HasMaxLength(60);
        b.HasIndex(x => new { x.EmpresaId, x.PresupuestoLineaId, x.CompraLineaId }).IsUnique();
        b.HasOne(x => x.Adquisicion).WithMany().HasForeignKey(x => new { x.EmpresaId, x.PresupuestoId, x.AdquisicionId })
            .HasPrincipalKey(x => new { x.EmpresaId, x.PresupuestoId, x.Id }).OnDelete(DeleteBehavior.Restrict);
        b.HasOne(x => x.PresupuestoLinea).WithMany().HasForeignKey(x => new { x.EmpresaId, x.PresupuestoId, x.PresupuestoLineaId })
            .HasPrincipalKey(x => new { x.EmpresaId, x.PresupuestoId, x.Id }).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<Compra>().WithMany().HasForeignKey(x => new { x.EmpresaId, x.CompraId })
            .HasPrincipalKey(x => new { x.EmpresaId, x.Id }).OnDelete(DeleteBehavior.Restrict);
        b.HasOne(x => x.CompraLinea).WithMany().HasForeignKey(x => new { x.CompraId, x.CompraLineaId })
            .HasPrincipalKey(x => new { x.CompraId, x.Id }).OnDelete(DeleteBehavior.Restrict);
    }

    public void Configure(EntityTypeBuilder<CambioAsignacionBajoPedido> b)
    {
        b.ToTable("cambios_asignacion_bajo_pedido");
        b.HasIndex(x => new { x.EmpresaId, x.Clave }).IsUnique();
        b.Property(x => x.Motivo).HasMaxLength(500);
        b.Property(x => x.EvidenciaUnidad).HasMaxLength(500);
        b.Property(x => x.Huella).HasMaxLength(64);
        b.HasOne(x => x.Asignacion).WithMany().HasForeignKey(x => new { x.EmpresaId, x.AsignacionId })
            .HasPrincipalKey(x => new { x.EmpresaId, x.Id }).OnDelete(DeleteBehavior.Restrict);
    }

    public void Configure(EntityTypeBuilder<DistribucionBajoPedido> b)
    {
        b.ToTable("distribuciones_bajo_pedido", t => t.HasCheckConstraint("ck_distribucion_cantidad",
            "scale(cantidad) BETWEEN 0 AND 4 AND cantidad > 0 AND cantidad < 1000000000000"));
        b.HasOne<AsignacionBajoPedido>().WithMany().HasForeignKey(x => new { x.EmpresaId, x.CompraLineaId, x.AsignacionId })
            .HasPrincipalKey(x => new { x.EmpresaId, x.CompraLineaId, x.Id }).OnDelete(DeleteBehavior.Restrict);
        b.HasOne(x => x.IngresoLinea).WithMany().HasForeignKey(x => new { x.EmpresaId, x.IngresoLineaId })
            .HasPrincipalKey(x => new { x.EmpresaId, x.Id }).OnDelete(DeleteBehavior.Restrict);
        b.HasOne(x => x.Conciliacion).WithMany().HasForeignKey(x => new { x.EmpresaId, x.ConciliacionId })
            .HasPrincipalKey(x => new { x.EmpresaId, x.Id }).OnDelete(DeleteBehavior.Restrict);
        b.HasIndex(x => new { x.EmpresaId, x.AsignacionId, x.IngresoLineaId, x.ConciliacionId })
            .AreNullsDistinct(false).IsUnique();
    }
}
