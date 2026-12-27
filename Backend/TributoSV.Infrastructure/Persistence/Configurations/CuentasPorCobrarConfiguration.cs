using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TributoSV.Domain.Entities;

namespace TributoSV.Infrastructure.Persistence.Configurations;

internal sealed class CuentasPorCobrarConfiguration :
    IEntityTypeConfiguration<CobroDocumento>,
    IEntityTypeConfiguration<InstitucionBancaria>,
    IEntityTypeConfiguration<RetencionDocumento>,
    IEntityTypeConfiguration<RetencionDocumentoItem>,
    IEntityTypeConfiguration<AplicacionNotaCredito>,
    IEntityTypeConfiguration<AuditoriaFinanciera>
{
    public void Configure(EntityTypeBuilder<CobroDocumento> b)
    {
        b.ToTable("cobros_documentos", t =>
        {
            t.HasCheckConstraint("ck_cobros_importe", "importe > 0");
            t.HasCheckConstraint("ck_cobros_desfase", "desfase_minutos BETWEEN -840 AND 840");
        });
        b.Property(x => x.Importe).HasPrecision(18, 2);
        b.Property(x => x.ZonaHoraria).HasMaxLength(100);
        b.Property(x => x.CuentaOrigen).HasMaxLength(150);
        b.Property(x => x.Referencia).HasMaxLength(150);
        b.Property(x => x.OtroMedio).HasMaxLength(150);
        b.Property(x => x.Comentario).HasMaxLength(500);
        b.Property(x => x.MotivoAnulacion).HasMaxLength(500);
        b.HasOne<Documento>().WithMany().HasForeignKey(x => x.DocumentoId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<AnticipoPresupuesto>().WithMany().HasForeignKey(x => x.AnticipoId).OnDelete(DeleteBehavior.Restrict);
        b.HasIndex(x => x.AnticipoId).IsUnique().HasFilter("anticipo_id IS NOT NULL");
        b.HasOne(x => x.FormaPago).WithMany().HasForeignKey(x => x.FormaPagoId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne(x => x.InstitucionBancaria).WithMany().HasForeignKey(x => x.InstitucionBancariaId).OnDelete(DeleteBehavior.Restrict);
        b.HasIndex(x => new { x.DocumentoId, x.FechaUtc, x.Id }).IsDescending(false, true, true);
    }

    public void Configure(EntityTypeBuilder<InstitucionBancaria> b)
    {
        b.ToTable("instituciones_bancarias");
        b.Property(x => x.Nombre).HasMaxLength(150);
        b.Property(x => x.NombreNormalizado).HasMaxLength(300);
        b.HasIndex(x => x.NombreNormalizado).IsUnique();
    }

    public void Configure(EntityTypeBuilder<RetencionDocumento> b)
    {
        b.ToTable("retenciones_documentos");
        b.HasOne<Documento>().WithMany().HasForeignKey(x => x.DocumentoId).OnDelete(DeleteBehavior.Restrict);
        b.HasIndex(x => x.DocumentoId).IsUnique();
        b.HasAlternateKey(x => new { x.Id, x.DocumentoId });
    }

    public void Configure(EntityTypeBuilder<RetencionDocumentoItem> b)
    {
        b.ToTable("retencion_documento_items", t =>
            t.HasCheckConstraint("ck_retencion_items_importes", "\"base\" > 0 AND tasa = 0.10 AND importe >= 0"));
        b.HasKey(x => new { x.RetencionDocumentoId, x.DocumentoItemId });
        b.Property(x => x.Base).HasPrecision(19, 8);
        b.Property(x => x.Tasa).HasPrecision(5, 4);
        b.Property(x => x.Importe).HasPrecision(18, 2);
        b.HasOne<RetencionDocumento>().WithMany(x => x.Items)
            .HasForeignKey(x => new { x.RetencionDocumentoId, x.DocumentoId })
            .HasPrincipalKey(x => new { x.Id, x.DocumentoId }).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<DocumentoItem>().WithMany()
            .HasForeignKey(x => new { x.DocumentoItemId, x.DocumentoId })
            .HasPrincipalKey(x => new { x.Id, x.DocumentoId }).OnDelete(DeleteBehavior.Restrict);
    }

    public void Configure(EntityTypeBuilder<AplicacionNotaCredito> b)
    {
        b.ToTable("aplicaciones_notas_credito", t =>
            t.HasCheckConstraint("ck_aplicacion_nota_importe", "importe > 0 AND nota_id <> documento_id"));
        b.Property(x => x.Importe).HasPrecision(18, 2);
        b.Property(x => x.Moneda).HasMaxLength(3);
        b.Property(x => x.MotivoRetiro).HasMaxLength(500);
        b.HasOne<Documento>().WithMany().HasForeignKey(x => x.NotaId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<Documento>().WithMany().HasForeignKey(x => x.DocumentoId).OnDelete(DeleteBehavior.Restrict);
        b.HasIndex(x => x.NotaId).IsUnique();
        b.HasIndex(x => new { x.DocumentoId, x.RetiradaEn });
    }

    public void Configure(EntityTypeBuilder<AuditoriaFinanciera> b)
    {
        b.ToTable("auditoria_financiera");
        b.Property(x => x.Huella).HasMaxLength(64);
        b.Property(x => x.Operacion).HasMaxLength(40);
        b.Property(x => x.Motivo).HasMaxLength(500);
        b.Property(x => x.AntesJson).HasColumnType("jsonb");
        b.Property(x => x.DespuesJson).HasColumnType("jsonb");
        b.Property(x => x.ResultadoJson).HasColumnType("jsonb");
        b.HasOne<Documento>().WithMany().HasForeignKey(x => x.DocumentoId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<Documento>().WithMany().HasForeignKey(x => x.NotaId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<CobroDocumento>().WithMany().HasForeignKey(x => x.CobroId).OnDelete(DeleteBehavior.Restrict);
        b.HasIndex(x => new { x.DocumentoId, x.Clave }).IsUnique();
        b.HasIndex(x => new { x.DocumentoId, x.Revision }).IsUnique();
    }
}
