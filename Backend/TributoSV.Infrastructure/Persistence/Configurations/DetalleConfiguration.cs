using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TributoSV.Domain.Entities;

namespace TributoSV.Infrastructure.Persistence.Configurations;

public class DocumentoItemConfiguration : IEntityTypeConfiguration<DocumentoItem>
{
    public void Configure(EntityTypeBuilder<DocumentoItem> b)
    {
        b.ToTable("documento_items");
        b.HasKey(x => x.Id);

        b.Property(x => x.NumeroDocumento).HasMaxLength(50);
        b.Property(x => x.Codigo).HasMaxLength(100);
        b.Property(x => x.CodTributo).HasMaxLength(20);
        b.Property(x => x.Descripcion).HasMaxLength(1000).IsRequired();
        b.Property(x => x.UniMedida).HasMaxLength(10);
        b.Property(x => x.Cantidad).HasPrecision(18, 4);
        b.Property(x => x.PrecioUni).HasPrecision(18, 4);
        b.Property(x => x.MontoDescu).HasPrecision(18, 2);
        b.Property(x => x.VentaNoSuj).HasPrecision(18, 2);
        b.Property(x => x.VentaExenta).HasPrecision(18, 2);
        b.Property(x => x.VentaGravada).HasPrecision(18, 2);
        b.Property(x => x.Psv).HasPrecision(18, 4);
        b.Property(x => x.NoGravado).HasPrecision(18, 2);
        b.Property(x => x.IvaItem).HasPrecision(18, 4);
        b.Property(x => x.IvaPerci).HasPrecision(18, 2);
        b.Property(x => x.IvaRete).HasPrecision(18, 2);
        b.Property(x => x.TotalIva).HasPrecision(18, 2);
        b.Property(x => x.TributosJson).HasColumnType("jsonb");

        b.HasOne(x => x.Documento).WithMany(d => d.Items)
            .HasForeignKey(x => x.DocumentoId).OnDelete(DeleteBehavior.Cascade);

        b.HasIndex(x => x.DocumentoId);
        b.HasIndex(x => new { x.DocumentoId, x.Orden });
    }
}

public class DocumentoTributoConfiguration : IEntityTypeConfiguration<DocumentoTributo>
{
    public void Configure(EntityTypeBuilder<DocumentoTributo> b)
    {
        b.ToTable("documento_tributos");
        b.HasKey(x => x.Id);

        b.Property(x => x.Codigo).HasMaxLength(20).IsRequired();
        b.Property(x => x.Descripcion).HasMaxLength(250);
        b.Property(x => x.Valor).HasPrecision(18, 2);

        b.HasOne(x => x.Documento).WithMany(d => d.Tributos)
            .HasForeignKey(x => x.DocumentoId).OnDelete(DeleteBehavior.Cascade);

        b.HasIndex(x => x.DocumentoId);
    }
}

public class DocumentoPagoConfiguration : IEntityTypeConfiguration<DocumentoPago>
{
    public void Configure(EntityTypeBuilder<DocumentoPago> b)
    {
        b.ToTable("documento_pagos");
        b.HasKey(x => x.Id);

        b.Property(x => x.Codigo).HasMaxLength(20).IsRequired();
        b.Property(x => x.MontoPago).HasPrecision(18, 2);
        b.Property(x => x.Plazo).HasMaxLength(50);
        b.Property(x => x.Referencia).HasMaxLength(250);

        b.HasOne(x => x.Documento).WithMany(d => d.Pagos)
            .HasForeignKey(x => x.DocumentoId).OnDelete(DeleteBehavior.Cascade);

        b.HasIndex(x => x.DocumentoId);
    }
}

public class DocumentoRelacionadoConfiguration : IEntityTypeConfiguration<DocumentoRelacionado>
{
    public void Configure(EntityTypeBuilder<DocumentoRelacionado> b)
    {
        b.ToTable("documento_relacionados");
        b.HasKey(x => x.Id);

        b.Property(x => x.TipoDocumento).HasMaxLength(10).IsRequired();
        b.Property(x => x.NumeroDocumento).HasMaxLength(50).IsRequired();

        b.HasOne(x => x.Documento).WithMany(d => d.Relacionados)
            .HasForeignKey(x => x.DocumentoId).OnDelete(DeleteBehavior.Cascade);

        b.HasIndex(x => x.DocumentoId);
    }
}
