using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TributoSV.Domain.Entities;
using TributoSV.Infrastructure.Identity;

namespace TributoSV.Infrastructure.Persistence.Configurations;

public sealed class AnticipoPresupuestoConfiguration : IEntityTypeConfiguration<AnticipoPresupuesto>,
    IEntityTypeConfiguration<EdicionAnticipoPresupuesto>
{
    public const string ReferenciaUnica = "ux_anticipos_empresa_ambito_referencia";

    public void Configure(EntityTypeBuilder<AnticipoPresupuesto> b)
    {
        b.ToTable("anticipos_presupuesto", t =>
        {
            t.HasCheckConstraint("ck_anticipo_importe", "importe > 0 AND scale(importe) <= 2 AND moneda = 'USD'");
            t.HasCheckConstraint("ck_anticipo_importe_finito", "scale(importe) IS NOT NULL");
            t.HasCheckConstraint("ck_anticipo_referencia_compartida",
                "comentario_referencia_compartida IS NULL OR (institucion_bancaria_id IS NOT NULL AND comentario_referencia_compartida ~ '[^[:space:]]')");
        });
        b.HasIndex(x => new { x.EmpresaId, x.GrupoVersion }).IsUnique();
        b.HasIndex(x => new { x.EmpresaId, x.Clave }).IsUnique();
        b.Property(x => x.Revision).HasDefaultValueSql("gen_random_uuid()").IsConcurrencyToken();
        b.HasIndex(x => new { x.EmpresaId, x.AmbitoReferencia, x.ReferenciaNormalizada }, ReferenciaUnica)
            .IsUnique().HasFilter("comentario_referencia_compartida IS NULL").HasDatabaseName(ReferenciaUnica);
        b.HasIndex(x => new { x.EmpresaId, x.AmbitoReferencia, x.ReferenciaNormalizada }, "ix_anticipos_empresa_ambito_referencia")
            .HasDatabaseName("ix_anticipos_empresa_ambito_referencia");
        b.HasOne(x => x.Presupuesto).WithMany().HasForeignKey(x => new { x.EmpresaId, x.PresupuestoId })
            .HasPrincipalKey(x => new { x.EmpresaId, x.Id }).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<Cliente>().WithMany().HasForeignKey(x => x.ClienteId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne(x => x.FormaPago).WithMany().HasForeignKey(x => x.FormaPagoId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne(x => x.InstitucionBancaria).WithMany().HasForeignKey(x => x.InstitucionBancariaId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.ConfirmadoPor).OnDelete(DeleteBehavior.Restrict);
        b.Property(x => x.Huella).HasMaxLength(64);
        b.Property(x => x.Moneda).HasMaxLength(3);
        b.Property(x => x.Referencia).HasMaxLength(150);
        b.Property(x => x.ReferenciaNormalizada).HasMaxLength(150);
        b.Property(x => x.AmbitoReferencia).HasMaxLength(40);
        b.Property(x => x.ComentarioReferenciaCompartida).HasMaxLength(150);
        b.Property(x => x.CuentaOrigen).HasMaxLength(150);
        b.Property(x => x.OtroMedio).HasMaxLength(150);
    }

    public void Configure(EntityTypeBuilder<EdicionAnticipoPresupuesto> b)
    {
        b.ToTable("ediciones_anticipo_presupuesto", t =>
            t.HasCheckConstraint("ck_edicion_anticipo_motivo", "motivo ~ '[^[:space:]]'"));
        b.HasIndex(x => new { x.EmpresaId, x.AnticipoId, x.Clave }).IsUnique();
        b.HasOne<AnticipoPresupuesto>().WithMany().HasForeignKey(x => new { x.EmpresaId, x.AnticipoId })
            .HasPrincipalKey(x => new { x.EmpresaId, x.Id }).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.ActorId).OnDelete(DeleteBehavior.Restrict);
        b.Property(x => x.Huella).HasMaxLength(64);
        b.Property(x => x.Motivo).HasMaxLength(150);
        b.Property(x => x.Antes).HasColumnType("jsonb");
        b.Property(x => x.Despues).HasColumnType("jsonb");
    }
}
