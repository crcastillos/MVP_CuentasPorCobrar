using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TributoSV.Domain.Entities;
using TributoSV.Infrastructure.Identity;

namespace TributoSV.Infrastructure.Persistence.Configurations;

public sealed class CuentaPorPagarConfiguration : IEntityTypeConfiguration<CuentaPorPagar>,
    IEntityTypeConfiguration<RevisionCuentaPorPagar>
{
    public void Configure(EntityTypeBuilder<CuentaPorPagar> b)
    {
        b.ToTable("cuentas_por_pagar", t =>
        {
            t.HasCheckConstraint("ck_cxp_estado", "estado IN ('pago_por_comprobar','pendiente_confirmado','por_conciliar','sin_importe','excluida_pruebas')");
            t.HasCheckConstraint("ck_cxp_revision", "revision >= 0");
        });
        b.HasKey(x => new { x.EmpresaId, x.CompraId });
        b.HasOne(x => x.Compra).WithOne(x => x.CuentaPorPagar).HasForeignKey<CuentaPorPagar>(x => new { x.EmpresaId, x.CompraId })
            .HasPrincipalKey<Compra>(x => new { x.EmpresaId, x.Id }).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<CondicionOperacion>().WithMany().HasForeignKey(x => x.CondicionOperacionId).OnDelete(DeleteBehavior.Restrict);
        b.HasIndex(x => new { x.EmpresaId, x.Estado, x.Vencimiento });
        b.Property(x => x.Revision).IsConcurrencyToken();
        b.Property(x => x.Estado).HasMaxLength(24);
        b.Property(x => x.CondicionDocumentada).HasMaxLength(20);
    }

    public void Configure(EntityTypeBuilder<RevisionCuentaPorPagar> b)
    {
        b.ToTable("revisiones_cuenta_por_pagar", t =>
            t.HasCheckConstraint("ck_revision_cxp_motivo", "motivo ~ '[^[:space:]]'"));
        b.HasIndex(x => new { x.EmpresaId, x.CompraId, x.Clave }).IsUnique();
        b.HasOne<CuentaPorPagar>().WithMany().HasForeignKey(x => new { x.EmpresaId, x.CompraId }).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.ActorId).OnDelete(DeleteBehavior.Restrict);
        b.Property(x => x.Huella).HasMaxLength(64);
        b.Property(x => x.Motivo).HasMaxLength(150);
        b.Property(x => x.Evidencia).HasMaxLength(150);
        b.Property(x => x.Antes).HasColumnType("jsonb");
        b.Property(x => x.Despues).HasColumnType("jsonb");
    }
}
