using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TributoSV.Domain.Entities;
using TributoSV.Infrastructure.Identity;

namespace TributoSV.Infrastructure.Persistence.Configurations;

public sealed class VentaPresupuestoConfiguration : IEntityTypeConfiguration<VentaPresupuesto>,
    IEntityTypeConfiguration<DescargoVenta>
{
    public void Configure(EntityTypeBuilder<VentaPresupuesto> b)
    {
        b.ToTable("ventas_presupuesto", t => t.HasCheckConstraint("ck_venta_presupuesto_fiscal", """
            (contenido_pendiente IS NOT NULL AND registrado_fiscal_por IS NULL AND registrado_fiscal_en_utc IS NULL
                AND clave_fiscal IS NULL AND huella_fiscal IS NULL)
            OR (contenido_pendiente IS NULL AND registrado_fiscal_por IS NOT NULL AND registrado_fiscal_en_utc IS NOT NULL
                AND clave_fiscal IS NOT NULL AND huella_fiscal IS NOT NULL)
            """));
        b.HasAlternateKey(x => new { x.EmpresaId, x.Id }).HasName("ak_ventas_presupuesto_empresa_id_id");
        b.HasIndex(x => new { x.EmpresaId, x.GrupoVersion }).IsUnique();
        b.HasIndex(x => new { x.EmpresaId, x.Clave }).IsUnique();
        b.Property(x => x.Huella).HasMaxLength(64);
        b.Property(x => x.HuellaFiscal).HasMaxLength(64);
        b.Property(x => x.ContenidoPendiente).HasColumnType("jsonb");
        b.HasOne(x => x.Documento).WithOne(x => x.VentaPresupuesto)
            .HasForeignKey<VentaPresupuesto>(x => x.DocumentoId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<Presupuesto>().WithMany().HasForeignKey(x => new { x.EmpresaId, x.GrupoVersion, x.PresupuestoId })
            .HasPrincipalKey(x => new { x.EmpresaId, x.GrupoVersion, x.Id }).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.RegistradoFiscalPor).OnDelete(DeleteBehavior.Restrict);
    }

    public void Configure(EntityTypeBuilder<DescargoVenta> b)
    {
        b.HasAlternateKey(x => new { x.EmpresaId, x.VentaId, x.Id });
        b.ToTable("descargos_venta", t => t.HasCheckConstraint("ck_descargo_venta_cantidad",
            "cantidad > 0 AND cantidad < 100000000000000 AND scale(cantidad) <= 4"));
        b.HasIndex(x => new { x.EmpresaId, x.VentaId });
        b.HasIndex(x => new { x.VentaId, x.PresupuestoLineaId, x.IngresoLineaId }).IsUnique();
        b.HasOne(x => x.Venta).WithMany(x => x.Descargos).HasForeignKey(x => new { x.EmpresaId, x.VentaId })
            .HasPrincipalKey(x => new { x.EmpresaId, x.Id }).OnDelete(DeleteBehavior.Restrict);
        b.HasOne(x => x.IngresoLinea).WithMany(x => x.DescargosVenta).HasForeignKey(x => new { x.EmpresaId, x.IngresoLineaId })
            .HasPrincipalKey(x => new { x.EmpresaId, x.Id }).OnDelete(DeleteBehavior.Restrict);
        b.HasOne(x => x.PresupuestoLinea).WithMany().HasForeignKey(x => new { x.EmpresaId, x.PresupuestoLineaId })
            .HasPrincipalKey(x => new { x.EmpresaId, x.Id }).OnDelete(DeleteBehavior.Restrict);
    }
}
