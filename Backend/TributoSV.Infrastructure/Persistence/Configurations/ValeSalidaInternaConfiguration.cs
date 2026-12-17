using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TributoSV.Domain.Entities;
using TributoSV.Infrastructure.Identity;

namespace TributoSV.Infrastructure.Persistence.Configurations;

public sealed class ValeSalidaInternaConfiguration : IEntityTypeConfiguration<ValeSalidaInterna>, IEntityTypeConfiguration<LineaSalidaInterna>
{
    public void Configure(EntityTypeBuilder<ValeSalidaInterna> b)
    {
        b.ToTable("vales_salida_interna");
        b.HasIndex(x => new { x.EmpresaId, x.Clave }).IsUnique();
        b.HasOne<Empresa>().WithMany().HasForeignKey(x => x.EmpresaId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.ConfirmadoPor).OnDelete(DeleteBehavior.Restrict);
        b.Property(x => x.Huella).HasMaxLength(64);
        b.Property(x => x.Equipo).HasMaxLength(120);
        b.Property(x => x.OrdenTrabajo).HasMaxLength(120);
        b.Property(x => x.Motivo).HasMaxLength(500);
        b.Property(x => x.Responsable).HasMaxLength(120);
    }

    public void Configure(EntityTypeBuilder<LineaSalidaInterna> b)
    {
        b.ToTable("lineas_salida_interna", t => t.HasCheckConstraint("ck_salida_interna_cantidad",
            "cantidad > 0 AND cantidad < 100000000000000 AND scale(cantidad) <= 4"));
        b.HasIndex(x => new { x.ValeId, x.IngresoLineaId }).IsUnique();
        b.HasOne(x => x.Vale).WithMany(x => x.Lineas).HasForeignKey(x => new { x.EmpresaId, x.ValeId })
            .HasPrincipalKey(x => new { x.EmpresaId, x.Id }).OnDelete(DeleteBehavior.Restrict);
        b.HasOne(x => x.IngresoLinea).WithMany(x => x.SalidasInternas).HasForeignKey(x => new { x.EmpresaId, x.IngresoLineaId })
            .HasPrincipalKey(x => new { x.EmpresaId, x.Id }).OnDelete(DeleteBehavior.Restrict);
    }
}
