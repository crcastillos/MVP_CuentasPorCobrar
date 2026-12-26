using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TributoSV.Domain.Entities;
using TributoSV.Infrastructure.Identity;

namespace TributoSV.Infrastructure.Persistence.Configurations;

public sealed class DevolucionClienteConfiguration : IEntityTypeConfiguration<DevolucionCliente>, IEntityTypeConfiguration<LineaDevolucionCliente>
{
    public void Configure(EntityTypeBuilder<DevolucionCliente> b)
    {
        b.ToTable("devoluciones_cliente");
        b.HasIndex(x => new { x.EmpresaId, x.Clave }).IsUnique();
        b.Property(x => x.Huella).HasMaxLength(64);
        b.Property(x => x.ReferenciaPropiedad).HasMaxLength(250);
        b.HasOne(x => x.Venta).WithMany().HasForeignKey(x => new { x.EmpresaId, x.VentaId })
            .HasPrincipalKey(x => new { x.EmpresaId, x.Id }).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.ConfirmadoPor).OnDelete(DeleteBehavior.Restrict);
    }

    public void Configure(EntityTypeBuilder<LineaDevolucionCliente> b)
    {
        b.ToTable("devolucion_cliente_lineas", t =>
        {
            t.HasCheckConstraint("ck_devolucion_cliente_cantidad", "cantidad > 0 AND cantidad < 100000000000000 AND scale(cantidad) <= 4");
            t.HasCheckConstraint("ck_devolucion_cliente_condicion", "condicion IN ('apta','danada','vencida')");
        });
        b.Property(x => x.Condicion).HasMaxLength(10);
        b.Property(x => x.Motivo).HasMaxLength(500);
        b.HasIndex(x => x.IngresoLineaId).IsUnique();
        b.HasIndex(x => new { x.DevolucionId, x.DespachoId, x.DescargoId }).IsUnique();
        b.HasOne(x => x.Devolucion).WithMany(x => x.Lineas).HasForeignKey(x => new { x.EmpresaId, x.VentaId, x.DevolucionId })
            .HasPrincipalKey(x => new { x.EmpresaId, x.VentaId, x.Id }).OnDelete(DeleteBehavior.Restrict);
        b.HasOne(x => x.Entrega).WithMany().HasForeignKey(x => new { x.EmpresaId, x.VentaId, x.DespachoId, x.DescargoId })
            .HasPrincipalKey(x => new { x.EmpresaId, x.VentaId, x.DespachoId, x.DescargoId })
            .OnDelete(DeleteBehavior.Restrict);
        b.HasOne(x => x.IngresoLinea).WithOne(x => x.DevolucionCliente).HasForeignKey<LineaDevolucionCliente>(x => new { x.EmpresaId, x.IngresoLineaId })
            .HasPrincipalKey<LineaIngresoInventario>(x => new { x.EmpresaId, x.Id }).OnDelete(DeleteBehavior.Restrict);
    }
}
