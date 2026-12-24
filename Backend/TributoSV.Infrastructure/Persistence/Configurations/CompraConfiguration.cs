using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TributoSV.Domain.Entities;
using TributoSV.Infrastructure.Identity;

namespace TributoSV.Infrastructure.Persistence.Configurations;

public sealed class CompraConfiguration : IEntityTypeConfiguration<Compra>, IEntityTypeConfiguration<LineaCompra>
{
    public const string CodigoUnico = "ux_compras_empresa_codigo_generacion";

    public void Configure(EntityTypeBuilder<Compra> b)
    {
        b.ToTable("compras", t => t.HasCheckConstraint("ck_compra_total_finito", "scale(total) IS NOT NULL AND total >= 0"));
        b.HasIndex(x => new { x.EmpresaId, x.CodigoGeneracion }).IsUnique().HasDatabaseName(CodigoUnico);
        b.HasOne<Empresa>().WithMany().HasForeignKey(x => x.EmpresaId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne(x => x.Proveedor).WithMany().HasForeignKey(x => new { x.EmpresaId, x.ProveedorId })
            .HasPrincipalKey(x => new { x.EmpresaId, x.Id }).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.ConfirmadoPor).OnDelete(DeleteBehavior.Restrict);
        b.HasIndex(x => new { x.EmpresaId, x.ClaveRevision }).IsUnique().HasFilter("clave_revision IS NOT NULL");
        b.HasIndex(x => new { x.EmpresaId, x.ProveedorId, x.Tipo, x.NumeroNormalizado, x.SerieNormalizada })
            .IsUnique().HasFilter("origen = 'manual'");
        b.Property(x => x.Origen).HasMaxLength(6).HasDefaultValue(Compra.Json);
        b.Property(x => x.Tipo).HasMaxLength(60);
        b.Property(x => x.Ambiente).HasMaxLength(2);
        b.Property(x => x.NumeroControl).HasMaxLength(100);
        b.Property(x => x.NumeroNormalizado).HasMaxLength(100);
        b.Property(x => x.SeriePeriodo).HasMaxLength(60);
        b.Property(x => x.SerieNormalizada).HasMaxLength(60);
        b.Property(x => x.EvidenciaDistincion).HasMaxLength(500);
        b.Property(x => x.ObservacionInterna).HasMaxLength(500);
        b.Property(x => x.Moneda).HasMaxLength(3);
        b.Property(x => x.IdentificadorEmisor).HasMaxLength(14);
        b.Property(x => x.NrcEmisor).HasMaxLength(8);
        b.Property(x => x.Total).HasPrecision(18, 2);
        b.Property(x => x.Impuestos).HasPrecision(18, 2);
        b.Property(x => x.Descuentos).HasPrecision(18, 2);
        b.Property(x => x.Cargos).HasPrecision(18, 2);
    }

    public void Configure(EntityTypeBuilder<LineaCompra> b)
    {
        b.ToTable("compra_lineas", t => t.HasCheckConstraint("ck_compra_lineas_destino",
            "destino IN ('inventario', 'gasto')"));
        b.HasIndex(x => new { x.CompraId, x.Numero }).IsUnique();
        b.HasOne<Compra>().WithMany(x => x.Lineas).HasForeignKey(x => x.CompraId).OnDelete(DeleteBehavior.Restrict);
        b.Property(x => x.Destino).HasMaxLength(10);
        b.Property(x => x.Unidad).HasMaxLength(60);
    }
}
