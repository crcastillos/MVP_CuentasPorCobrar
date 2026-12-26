using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TributoSV.Domain.Entities;
using TributoSV.Infrastructure.Identity;

namespace TributoSV.Infrastructure.Persistence.Configurations;

public sealed class PresupuestoConfiguration : IEntityTypeConfiguration<Presupuesto>, IEntityTypeConfiguration<LineaPresupuesto>,
    IEntityTypeConfiguration<EventoPresupuesto>, IEntityTypeConfiguration<SeriePresupuesto>
{
    public void Configure(EntityTypeBuilder<Presupuesto> b)
    {
        b.ToTable("presupuestos", t =>
        {
            t.HasCheckConstraint("ck_presupuesto_tipo", "tipo IN ('01','03')");
            t.HasCheckConstraint("ck_presupuesto_estado", "numero_version > 0 AND estado IN ('borrador','enRevision','observado','aprobado','rechazado')");
            t.HasCheckConstraint("ck_presupuesto_numero_comercial", "numero_comercial IS NULL OR (numero_version = 1 AND numero_comercial > 0)");
        });
        b.HasIndex(x => new { x.EmpresaId, x.ClaveCreacion }).IsUnique();
        b.HasIndex(x => new { x.EmpresaId, x.GrupoVersion, x.NumeroVersion }).IsUnique();
        b.HasIndex(x => new { x.EmpresaId, x.GrupoVersion }).IsUnique().HasFilter("estado IN ('borrador','enRevision')");
        b.HasIndex(x => new { x.EmpresaId, x.ActualizadoEn, x.Id });
        b.Property(x => x.Tipo).HasMaxLength(2);
        b.Property(x => x.Estado).HasMaxLength(12).HasDefaultValue(Presupuesto.Borrador);
        b.Property(x => x.NumeroVersion).HasDefaultValue(1);
        b.Property(x => x.NombreClienteRevisado).HasMaxLength(250);
        b.Property(x => x.HuellaCreacion).HasMaxLength(64);
        b.Property(x => x.Comentarios).HasColumnType("jsonb");
        b.HasOne<Empresa>().WithMany().HasForeignKey(x => x.EmpresaId).OnDelete(DeleteBehavior.Restrict);
        // Clientes legados tienen EmpresaId nullable. La pertenencia se comprueba al seleccionar y guardar.
        b.HasOne(x => x.Cliente).WithMany().HasForeignKey(x => x.ClienteId).OnDelete(DeleteBehavior.Restrict);
        b.HasMany(x => x.Lineas).WithOne().HasForeignKey(x => new { x.EmpresaId, x.PresupuestoId })
            .HasPrincipalKey(x => new { x.EmpresaId, x.Id }).OnDelete(DeleteBehavior.Restrict);
        b.Property(x => x.Revision).IsConcurrencyToken();
    }

    public void Configure(EntityTypeBuilder<SeriePresupuesto> b)
    {
        b.ToTable("presupuesto_series", t => t.HasCheckConstraint("ck_presupuesto_serie_siguiente", "siguiente_numero > 0"));
        b.HasKey(x => x.EmpresaId);
        b.Property(x => x.EmpresaId).ValueGeneratedNever();
        b.HasOne<Empresa>().WithMany().HasForeignKey(x => x.EmpresaId).OnDelete(DeleteBehavior.Restrict);
    }

    public void Configure(EntityTypeBuilder<EventoPresupuesto> b)
    {
        b.ToTable("presupuesto_eventos");
        b.HasIndex(x => new { x.EmpresaId, x.PresupuestoId, x.Clave }).IsUnique();
        b.Property(x => x.Accion).HasMaxLength(20);
        b.Property(x => x.Texto).HasMaxLength(1000);
        b.HasOne(x => x.Presupuesto).WithMany().HasForeignKey(x => new { x.EmpresaId, x.PresupuestoId })
            .HasPrincipalKey(x => new { x.EmpresaId, x.Id }).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<Presupuesto>().WithMany().HasForeignKey(x => new { x.EmpresaId, x.ResultadoId })
            .HasPrincipalKey(x => new { x.EmpresaId, x.Id }).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.ActorId).OnDelete(DeleteBehavior.Restrict);
    }

    public void Configure(EntityTypeBuilder<LineaPresupuesto> b)
    {
        b.ToTable("presupuesto_lineas", t => t.HasCheckConstraint("ck_presupuesto_linea", """
            (producto_id IS NULL AND cantidad IS NULL AND precio_unitario IS NULL AND comentario <> '' AND subtotal = 0 AND iva = 0)
            OR (producto_id IS NOT NULL AND cantidad IS NOT NULL AND cantidad > 0 AND scale(cantidad) <= 8
                AND precio_unitario IS NOT NULL AND precio_unitario >= 0 AND scale(precio_unitario) <= 8)
            """));
        b.HasIndex(x => new { x.PresupuestoId, x.Posicion }).IsUnique();
        b.Property(x => x.Comentario).HasMaxLength(550);
        b.Property(x => x.UnidadCodigo).HasMaxLength(20);
        b.HasOne(x => x.Unidad).WithMany().HasForeignKey(x => x.UnidadCodigo)
            .HasPrincipalKey(x => x.Codigo).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<Producto>().WithMany().HasForeignKey(x => new { x.EmpresaId, x.ProductoId })
            .HasPrincipalKey(x => new { x.EmpresaId, x.Id }).OnDelete(DeleteBehavior.Restrict);
    }
}
