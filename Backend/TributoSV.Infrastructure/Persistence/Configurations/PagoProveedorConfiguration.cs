using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TributoSV.Domain.Entities;
using TributoSV.Infrastructure.Identity;

namespace TributoSV.Infrastructure.Persistence.Configurations;

public sealed class PagoProveedorConfiguration : IEntityTypeConfiguration<PagoProveedor>,
    IEntityTypeConfiguration<AplicacionPagoProveedor>, IEntityTypeConfiguration<EventoPagoProveedor>
{
    private const string ImporteExacto = "scale(importe) BETWEEN 0 AND 2 AND importe > 0 AND importe < 10000000000000000";

    public void Configure(EntityTypeBuilder<PagoProveedor> b)
    {
        b.ToTable("pagos_proveedores", t =>
        {
            t.HasCheckConstraint("ck_pago_proveedor_importe", ImporteExacto);
            t.HasCheckConstraint("ck_pago_proveedor_moneda", "moneda ~ '^[A-Z]{3}$'");
            t.HasCheckConstraint("ck_pago_proveedor_respaldo", "(evidencia IS NULL OR evidencia ~ '[^[:space:]]') AND revision > 0");
            t.HasCheckConstraint("ck_pago_proveedor_referencia_compartida",
                "comentario_referencia_compartida IS NULL OR (institucion_bancaria_id IS NOT NULL AND movimiento_normalizado IS NOT NULL AND comentario_referencia_compartida ~ '[^[:space:]]')");
        });
        b.Property(x => x.Importe).HasColumnType("numeric");
        b.Property(x => x.Revision).IsConcurrencyToken();
        b.Property(x => x.Moneda).HasMaxLength(3);
        b.Property(x => x.ZonaHoraria).HasMaxLength(100);
        b.Property(x => x.CuentaOrigen).HasMaxLength(150);
        b.Property(x => x.Referencia).HasMaxLength(150);
        b.Property(x => x.ReferenciaNormalizada).HasMaxLength(150);
        b.Property(x => x.Evidencia).HasMaxLength(150);
        b.Property(x => x.EvidenciaNormalizada).HasMaxLength(150);
        b.Property(x => x.IdentificadorMovimiento).HasMaxLength(150);
        b.Property(x => x.MovimientoNormalizado).HasMaxLength(150);
        b.Property(x => x.ComentarioReferenciaCompartida).HasMaxLength(150);
        b.Property(x => x.OtroMedio).HasMaxLength(150);
        b.Property(x => x.Comentario).HasMaxLength(500);
        b.HasOne(x => x.Proveedor).WithMany().HasForeignKey(x => new { x.EmpresaId, x.ProveedorId })
            .HasPrincipalKey(x => new { x.EmpresaId, x.Id }).OnDelete(DeleteBehavior.Restrict);
        b.HasOne(x => x.FormaPago).WithMany().HasForeignKey(x => x.FormaPagoId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne(x => x.InstitucionBancaria).WithMany().HasForeignKey(x => x.InstitucionBancariaId).OnDelete(DeleteBehavior.Restrict);
        b.HasIndex(x => new { x.EmpresaId, x.InstitucionBancariaId, x.MovimientoNormalizado }).IsUnique()
            .HasFilter("institucion_bancaria_id IS NOT NULL AND movimiento_normalizado IS NOT NULL");
        b.HasIndex(x => new { x.EmpresaId, x.InstitucionBancariaId, x.ReferenciaNormalizada });
        b.HasIndex(x => new { x.EmpresaId, x.ProveedorId, x.EvidenciaNormalizada }).IsUnique()
            .HasFilter("institucion_bancaria_id IS NULL");
    }

    public void Configure(EntityTypeBuilder<AplicacionPagoProveedor> b)
    {
        b.ToTable("aplicaciones_pagos_proveedores", t => t.HasCheckConstraint("ck_aplicacion_pago_proveedor_importe", ImporteExacto));
        b.Property(x => x.Importe).HasColumnType("numeric");
        b.HasKey(x => new { x.EmpresaId, x.PagoId, x.CompraId });
        b.HasOne(x => x.Pago).WithMany(x => x.Aplicaciones).HasForeignKey(x => new { x.EmpresaId, x.PagoId })
            .HasPrincipalKey(x => new { x.EmpresaId, x.Id }).OnDelete(DeleteBehavior.Restrict);
        b.HasOne(x => x.Cuenta).WithMany().HasForeignKey(x => new { x.EmpresaId, x.CompraId }).OnDelete(DeleteBehavior.Restrict);
    }

    public void Configure(EntityTypeBuilder<EventoPagoProveedor> b)
    {
        b.ToTable("eventos_pagos_proveedores");
        b.HasIndex(x => new { x.EmpresaId, x.Clave }).IsUnique();
        b.HasOne(x => x.Pago).WithMany().HasForeignKey(x => new { x.EmpresaId, x.PagoId })
            .HasPrincipalKey(x => new { x.EmpresaId, x.Id }).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.ActorId).OnDelete(DeleteBehavior.Restrict);
        b.Property(x => x.Huella).HasMaxLength(64);
        b.Property(x => x.Motivo).HasMaxLength(150);
        b.Property(x => x.Accion).HasMaxLength(16);
        b.Property(x => x.Antes).HasColumnType("jsonb");
        b.Property(x => x.Despues).HasColumnType("jsonb");
    }
}
