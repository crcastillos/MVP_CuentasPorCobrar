using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TributoSV.Domain.Entities;
using TributoSV.Domain.Enums;

namespace TributoSV.Infrastructure.Persistence.Configurations;

/// <summary>
/// Configuración de la condición de pago administrativa (1:1 con documentos).
/// Los días de crédito no se persisten: se derivan de fecha_vencimiento - documentos.fecha_emision.
/// </summary>
public class DocumentoCondicionPagoConfiguration : IEntityTypeConfiguration<DocumentoCondicionPago>
{
    public void Configure(EntityTypeBuilder<DocumentoCondicionPago> b)
    {
        b.ToTable("documento_condiciones_pago", t =>
        {
            t.HasCheckConstraint(
                "ck_documento_condiciones_pago_fechas",
                "(condicion = 'CONTADO' AND fecha_vencimiento IS NULL) OR (condicion = 'CREDITO' AND fecha_vencimiento IS NOT NULL)");
        });

        b.HasKey(x => x.Id);

        b.Property(x => x.DocumentoId).HasColumnName("documento_id").IsRequired();

        b.Property(x => x.Condicion)
            .HasColumnName("condicion")
            .HasConversion(
                v => v == CondicionPago.Credito ? CondicionPagoCodigos.Credito : CondicionPagoCodigos.Contado,
                v => v == CondicionPagoCodigos.Credito ? CondicionPago.Credito : CondicionPago.Contado)
            .HasMaxLength(10)
            .IsRequired();

        b.Property(x => x.FechaVencimiento).HasColumnName("fecha_vencimiento");
        b.Property(x => x.CreatedAt).HasColumnName("created_at").IsRequired();
        b.Property(x => x.UpdatedAt).HasColumnName("updated_at").IsRequired();

        b.HasOne(x => x.Documento)
            .WithOne(d => d.CondicionPago)
            .HasForeignKey<DocumentoCondicionPago>(x => x.DocumentoId)
            .OnDelete(DeleteBehavior.Cascade);

        // La relación 1:1 exige un único registro por documento.
        b.HasIndex(x => x.DocumentoId)
            .IsUnique()
            .HasDatabaseName("ix_documento_condiciones_pago_documento_id");

        // Índices justificados por los filtros de consulta.
        b.HasIndex(x => x.Condicion)
            .HasDatabaseName("ix_documento_condiciones_pago_condicion");
        b.HasIndex(x => x.FechaVencimiento)
            .HasDatabaseName("ix_documento_condiciones_pago_fecha_vencimiento");
    }
}
