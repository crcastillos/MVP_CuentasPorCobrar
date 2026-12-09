using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TributoSV.Domain.Entities;

namespace TributoSV.Infrastructure.Persistence.Configurations;

public sealed class BodegaConfiguration : IEntityTypeConfiguration<Bodega>
{
    public const string CodigoUnico = "ux_bodegas_empresa_codigo";
    public const int LongitudCodigo = 100;
    public const int LongitudNombre = 200;
    internal const string CodigoValido = "codigo <> '' AND codigo !~ '(^[[:space:]]|[[:space:]]$)'";

    public void Configure(EntityTypeBuilder<Bodega> b)
    {
        b.ToTable("bodegas", t => t.HasCheckConstraint("ck_bodegas_codigo", CodigoValido));
        b.Property(x => x.Codigo).HasMaxLength(LongitudCodigo);
        b.Property(x => x.Nombre).HasMaxLength(LongitudNombre);
        b.Property(x => x.Activo).HasDefaultValue(true);
        b.HasOne<Empresa>().WithMany().HasForeignKey(x => x.EmpresaId).OnDelete(DeleteBehavior.Restrict);
    }
}

public sealed class EstanteConfiguration : IEntityTypeConfiguration<Estante>
{
    public const string CodigoUnico = "ux_estantes_bodega_codigo";

    public void Configure(EntityTypeBuilder<Estante> b)
    {
        b.ToTable("estantes", t => t.HasCheckConstraint("ck_estantes_codigo", BodegaConfiguration.CodigoValido));
        b.Property(x => x.Codigo).HasMaxLength(BodegaConfiguration.LongitudCodigo);
        b.Property(x => x.Nombre).HasMaxLength(BodegaConfiguration.LongitudNombre);
        b.Property(x => x.Activo).HasDefaultValue(true);
        b.HasOne(x => x.Bodega).WithMany().HasForeignKey(x => x.BodegaId).OnDelete(DeleteBehavior.Restrict);
    }
}
