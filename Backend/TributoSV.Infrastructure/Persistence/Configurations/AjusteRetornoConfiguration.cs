using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TributoSV.Domain.Entities;
using TributoSV.Infrastructure.Identity;

namespace TributoSV.Infrastructure.Persistence.Configurations;

public sealed class AjusteRetornoConfiguration : IEntityTypeConfiguration<AjusteRetorno>
{
    public void Configure(EntityTypeBuilder<AjusteRetorno> b)
    {
        b.ToTable("ajustes_retorno", t =>
        {
            t.HasCheckConstraint("ck_ajuste_retorno_importe", "importe > 0 AND importe < 10000000000000000 AND scale(importe) <= 2 AND excedente_inicial >= 0 AND excedente_inicial <= importe");
            t.HasCheckConstraint("ck_ajuste_retorno_estado", "estado IN ('aplicado','por_conciliar') AND (estado <> 'aplicado' OR excedente_inicial = 0)");
        });
        b.Property(x => x.Importe).HasPrecision(18, 2);
        b.Property(x => x.ExcedenteInicial).HasPrecision(18, 2);
        b.Property(x => x.Estado).HasMaxLength(20);
        b.Property(x => x.Evidencia).HasMaxLength(500);
        b.HasIndex(x => new { x.EmpresaId, x.RespaldoId, x.DocumentoId }).IsUnique();
        b.HasOne<Documento>().WithMany().HasForeignKey(x => x.DocumentoId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<RespaldoFiscalDevolucion>().WithMany().HasForeignKey(x => new { x.EmpresaId, x.RespaldoId })
            .HasPrincipalKey(x => new { x.EmpresaId, x.Id }).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.ActorId).OnDelete(DeleteBehavior.Restrict);
    }
}
