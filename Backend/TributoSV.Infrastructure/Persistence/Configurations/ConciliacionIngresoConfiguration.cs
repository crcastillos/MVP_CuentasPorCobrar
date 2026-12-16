using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TributoSV.Domain.Entities;
using TributoSV.Infrastructure.Identity;

namespace TributoSV.Infrastructure.Persistence.Configurations;

public sealed class ConciliacionIngresoConfiguration :
    IEntityTypeConfiguration<ConciliacionIngreso>, IEntityTypeConfiguration<AsignacionConciliacion>
{
    public void Configure(EntityTypeBuilder<ConciliacionIngreso> b)
    {
        b.ToTable("conciliaciones_ingreso", t => t.HasCheckConstraint("ck_conciliaciones_ingreso_estado",
            "estado IN ('conciliada', 'descartada', 'corregida', 'retirada')"));
        b.HasIndex(x => new { x.EmpresaId, x.Clave }).IsUnique();
        b.HasIndex(x => new { x.EmpresaId, x.CompraId, x.IngresoId, x.Id });
        b.Property(x => x.Huella).HasMaxLength(64);
        b.Property(x => x.Estado).HasMaxLength(12);
        b.Property(x => x.TipoRespaldo).HasMaxLength(60);
        b.Property(x => x.NumeroRespaldo).HasMaxLength(100);
        b.Property(x => x.Motivo).HasMaxLength(500);
        b.Property(x => x.Evidencia).HasMaxLength(500);
        b.HasOne<Compra>().WithMany().HasForeignKey(x => x.CompraId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<IngresoInventario>().WithMany().HasForeignKey(x => x.IngresoId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.Actor).OnDelete(DeleteBehavior.Restrict);
    }

    public void Configure(EntityTypeBuilder<AsignacionConciliacion> b)
    {
        b.ToTable("asignaciones_conciliacion", t => t.HasCheckConstraint("ck_asignaciones_conciliacion_cantidad", "cantidad > 0"));
        b.HasIndex(x => x.IngresoLineaId).IsUnique().HasFilter("activa");
        b.Property(x => x.Unidad).HasMaxLength(60);
        b.Property(x => x.Cantidad).HasPrecision(18, 4);
        b.HasOne(x => x.Conciliacion).WithMany(x => x.Asignaciones).HasForeignKey(x => x.ConciliacionId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<LineaIngresoInventario>().WithMany().HasForeignKey(x => x.IngresoLineaId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<LineaCompra>().WithMany().HasForeignKey(x => x.CompraLineaId).OnDelete(DeleteBehavior.Restrict);
    }
}
