using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TributoSV.Domain.Entities;
using TributoSV.Infrastructure.Identity;

namespace TributoSV.Infrastructure.Persistence.Configurations;

public class DocumentoConfiguration : IEntityTypeConfiguration<Documento>
{
    public void Configure(EntityTypeBuilder<Documento> b)
    {
        b.ToTable("documentos", t => t.HasCheckConstraint("ck_documento_datos_fiscales", """
            (estado = 'PendienteFiscal' AND empresa_id IS NOT NULL AND numero_control IS NULL
                AND codigo_generacion IS NULL AND json_original IS NULL AND hash_sha256 IS NULL AND sello_recibido IS NULL)
            OR (estado <> 'PendienteFiscal' AND numero_control IS NOT NULL AND codigo_generacion IS NOT NULL
                AND json_original IS NOT NULL AND hash_sha256 IS NOT NULL)
            """));
        b.HasKey(x => x.Id);

        b.Property(x => x.TipoDte).HasMaxLength(2).IsRequired();
        b.Property(x => x.Ambiente).HasMaxLength(10).IsRequired();
        b.Property(x => x.NumeroControl).HasMaxLength(50);
        b.Property(x => x.CodigoGeneracion).HasMaxLength(50);
        b.Property(x => x.MotivoContin).HasMaxLength(500);
        b.Property(x => x.TipoMoneda).HasMaxLength(3);
        b.Property(x => x.TotalLetras).HasMaxLength(1000).IsRequired();
        b.Property(x => x.NumPagoElectronico).HasMaxLength(100);
        b.Property(x => x.CodigoRetencionMH).HasMaxLength(50);
        b.Property(x => x.Observaciones).HasColumnType("text");
        b.Property(x => x.SelloRecibido).HasColumnType("text");
        b.Property(x => x.HashSha256).HasMaxLength(64);

        // JSONB (texto JSON en bruto)
        b.Property(x => x.ExtensionJson).HasColumnType("jsonb");
        b.Property(x => x.ApendiceJson).HasColumnType("jsonb");
        b.Property(x => x.OtrosDocumentosJson).HasColumnType("jsonb");
        b.Property(x => x.VentaTerceroJson).HasColumnType("jsonb");
        b.Property(x => x.JsonOriginal).HasColumnType("jsonb");

        // Enum → string
        b.Property(x => x.Estado).HasConversion<string>().HasMaxLength(20);

        // Precisión de importes y cantidades
        b.Property(x => x.TotalNoSuj).HasPrecision(18, 2);
        b.Property(x => x.TotalExenta).HasPrecision(18, 2);
        b.Property(x => x.TotalGravada).HasPrecision(18, 2);
        b.Property(x => x.SubTotalVentas).HasPrecision(18, 2);
        b.Property(x => x.DescuNoSuj).HasPrecision(18, 2);
        b.Property(x => x.DescuExenta).HasPrecision(18, 2);
        b.Property(x => x.DescuGravada).HasPrecision(18, 2);
        b.Property(x => x.PorcentajeDescuento).HasPrecision(9, 4);
        b.Property(x => x.TotalDescu).HasPrecision(18, 2);
        b.Property(x => x.SubTotal).HasPrecision(18, 2);
        b.Property(x => x.IvaPerci).HasPrecision(18, 2);
        b.Property(x => x.IvaRete).HasPrecision(18, 2);
        b.Property(x => x.IvaPerci1).HasPrecision(18, 2);
        b.Property(x => x.IvaRete1).HasPrecision(18, 2);
        b.Property(x => x.ReteRenta).HasPrecision(18, 2);
        b.Property(x => x.TotalIva).HasPrecision(18, 2);
        b.Property(x => x.MontoTotalOperacion).HasPrecision(18, 2);
        b.Property(x => x.TotalNoGravado).HasPrecision(18, 2);
        b.Property(x => x.TotalPagar).HasPrecision(18, 2);
        b.Property(x => x.SaldoFavor).HasPrecision(18, 2);

        // Relaciones
        b.HasOne(x => x.Emisor).WithMany(e => e.Documentos)
            .HasForeignKey(x => x.EmisorId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne(x => x.Receptor).WithMany(r => r.Documentos)
            .HasForeignKey(x => x.ReceptorId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<ApplicationUser>().WithMany()
            .HasForeignKey(x => x.UsuarioId).OnDelete(DeleteBehavior.Restrict);

        // Índices
        b.HasOne<Empresa>().WithMany().HasForeignKey(x => x.EmpresaId).OnDelete(DeleteBehavior.Restrict);
        b.HasIndex(x => x.CodigoGeneracion).IsUnique().HasFilter("empresa_id IS NULL");
        b.HasIndex(x => new { x.EmpresaId, x.CodigoGeneracion }).IsUnique().HasFilter("empresa_id IS NOT NULL");
        b.HasIndex(x => new { x.EmpresaId, x.FechaEmision });
        b.HasIndex(x => x.UsuarioId);
        b.HasIndex(x => new { x.UsuarioId, x.FechaEmision });
        b.HasIndex(x => new { x.TipoDte, x.Version });
        b.HasIndex(x => x.EmisorId);
        b.HasIndex(x => x.ReceptorId);
        b.HasIndex(x => x.NumeroControl);
        b.HasIndex(x => x.HashSha256);
    }
}
