using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TributoSV.Domain.Entities;

namespace TributoSV.Infrastructure.Persistence.Configurations;

public sealed class ProductoConfiguration : IEntityTypeConfiguration<Producto>
{
    public const int LongitudCodigo = 100;
    public const string IndiceCodigoUnico = "ux_productos_empresa_codigo";

    public void Configure(EntityTypeBuilder<Producto> b)
    {
        b.ToTable("productos", t =>
        {
            t.HasCheckConstraint("ck_productos_codigo", "codigo <> '' AND codigo !~ '(^[[:space:]]|[[:space:]]$)'");
            t.HasCheckConstraint("ck_productos_tipo_item", "tipo_item_codigo IN ('1', '2')");
            t.HasCheckConstraint("ck_productos_control_inventario",
                "tipo_control_inventario IS NULL OR (tipo_item_codigo = '1' AND tipo_control_inventario IN ('NINGUNO', 'SERIE', 'LOTE', 'KIT')) OR (tipo_item_codigo = '2' AND tipo_control_inventario = 'SERVICIO')");
        });
        b.Property(x => x.Nombre).HasMaxLength(250);
        b.Property(x => x.Codigo).HasMaxLength(LongitudCodigo);
        b.Property(x => x.UnidadCodigo).HasMaxLength(20);
        b.HasOne(x => x.Unidad).WithMany().HasForeignKey(x => x.UnidadCodigo)
            .HasPrincipalKey(x => x.Codigo).OnDelete(DeleteBehavior.Restrict);
        b.Property(x => x.TipoItemCodigo).HasMaxLength(20);
        b.Property(x => x.TipoControlInventario).HasMaxLength(20);
        b.HasOne<Empresa>().WithMany().HasForeignKey(x => x.EmpresaId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne(x => x.TipoItem).WithMany().HasForeignKey(x => x.TipoItemCodigo)
            .HasPrincipalKey(x => x.Codigo).OnDelete(DeleteBehavior.Restrict);
    }
}
