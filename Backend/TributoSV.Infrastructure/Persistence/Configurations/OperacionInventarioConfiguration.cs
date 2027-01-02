using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TributoSV.Domain.Entities;
using TributoSV.Infrastructure.Identity;

namespace TributoSV.Infrastructure.Persistence.Configurations;

public sealed class OperacionInventarioConfiguration : IEntityTypeConfiguration<OperacionInventario>, IEntityTypeConfiguration<LineaOperacionInventario>, IEntityTypeConfiguration<ResultadoConteoInventario>
{
    public void Configure(EntityTypeBuilder<OperacionInventario> b)
    {
        b.ToTable("operaciones_inventario", t => t.HasCheckConstraint("ck_operacion_inventario_tipo", "tipo IN ('conteo','baja','recuperacion','inverso')"));
        b.HasAlternateKey(x => new { x.EmpresaId, x.Id });
        b.HasIndex(x => new { x.EmpresaId, x.Clave }).IsUnique();
        b.HasIndex(x => new { x.EmpresaId, x.InversaDeId }).IsUnique().HasFilter("inversa_de_id IS NOT NULL");
        b.Property(x => x.Huella).HasMaxLength(64);
        b.Property(x => x.Tipo).HasMaxLength(20);
        b.Property(x => x.Motivo).HasMaxLength(500);
        b.Property(x => x.Responsable).HasMaxLength(120);
        b.Property(x => x.Evidencia).HasMaxLength(500);
        b.Property(x => x.RevisionInventario).HasMaxLength(64);
        b.Property(x => x.CapturaJson).HasColumnType("jsonb");
        b.HasOne<Empresa>().WithMany().HasForeignKey(x => x.EmpresaId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<Estante>().WithMany().HasForeignKey(x => x.EstanteId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne(x => x.InversaDe).WithMany().HasForeignKey(x => new { x.EmpresaId, x.InversaDeId })
            .HasPrincipalKey(x => new { x.EmpresaId, x.Id }).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.ActorId).OnDelete(DeleteBehavior.Restrict);
    }

    public void Configure(EntityTypeBuilder<LineaOperacionInventario> b)
    {
        b.ToTable("operacion_inventario_lineas", t => t.HasCheckConstraint("ck_operacion_inventario_cantidad", "cantidad > 0 AND cantidad < 100000000000000 AND (fisico_referencia IS NULL OR fisico_referencia >= 0) AND (contado IS NULL OR contado >= 0)"));
        b.Property(x => x.Cantidad).HasPrecision(18, 4);
        b.Property(x => x.FisicoReferencia).HasPrecision(18, 4);
        b.Property(x => x.Contado).HasPrecision(18, 4);
        b.HasIndex(x => new { x.OperacionId, x.IngresoLineaId }).IsUnique();
        b.HasIndex(x => new { x.EmpresaId, x.IngresoDerivadoLineaId }).IsUnique().HasFilter("ingreso_derivado_linea_id IS NOT NULL");
        b.HasOne(x => x.Operacion).WithMany(x => x.Lineas).HasForeignKey(x => new { x.EmpresaId, x.OperacionId })
            .HasPrincipalKey(x => new { x.EmpresaId, x.Id }).OnDelete(DeleteBehavior.Restrict);
        b.HasOne(x => x.IngresoLinea).WithMany(x => x.OperacionesInventario).HasForeignKey(x => new { x.EmpresaId, x.IngresoLineaId })
            .HasPrincipalKey(x => new { x.EmpresaId, x.Id }).OnDelete(DeleteBehavior.Restrict);
        b.HasOne(x => x.IngresoDerivadoLinea).WithMany().HasForeignKey(x => new { x.EmpresaId, x.IngresoDerivadoLineaId })
            .HasPrincipalKey(x => new { x.EmpresaId, x.Id }).OnDelete(DeleteBehavior.Restrict);
    }

    public void Configure(EntityTypeBuilder<ResultadoConteoInventario> b)
    {
        b.ToTable("conteo_inventario_resultados", t =>
        {
            t.HasCheckConstraint("ck_conteo_inventario_estado", "estado IN ('sin_contar','sin_diferencia','por_conciliar','ajustado')");
            t.HasCheckConstraint("ck_conteo_inventario_cantidades", "fisico_referencia >= 0 AND (contado IS NULL OR contado >= 0)");
            t.HasCheckConstraint("ck_conteo_inventario_estado_contado", "(estado = 'sin_contar' AND contado IS NULL) OR (estado <> 'sin_contar' AND contado IS NOT NULL)");
            t.HasCheckConstraint("ck_conteo_inventario_unidad", "unidad IS NULL OR btrim(unidad) <> ''");
        });
        b.Property(x => x.Unidad).HasMaxLength(60);
        b.Property(x => x.Estado).HasMaxLength(20);
        b.Property(x => x.FisicoReferencia).HasPrecision(18, 4);
        b.Property(x => x.Contado).HasPrecision(18, 4);
        b.HasOne(x => x.Operacion).WithMany(x => x.Conteos).HasForeignKey(x => new { x.EmpresaId, x.OperacionId })
            .HasPrincipalKey(x => new { x.EmpresaId, x.Id }).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<Producto>().WithMany().HasForeignKey(x => new { x.EmpresaId, x.ProductoId })
            .HasPrincipalKey(x => new { x.EmpresaId, x.Id }).OnDelete(DeleteBehavior.Restrict);
    }
}
