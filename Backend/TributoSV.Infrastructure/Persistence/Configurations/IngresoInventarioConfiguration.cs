using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TributoSV.Domain.Entities;
using TributoSV.Infrastructure.Identity;

namespace TributoSV.Infrastructure.Persistence.Configurations;

public sealed class IngresoInventarioConfiguration : IEntityTypeConfiguration<IngresoInventario>
{
    public void Configure(EntityTypeBuilder<IngresoInventario> b)
    {
        b.ToTable("ingresos_inventario", t =>
        {
            t.HasCheckConstraint("ck_ingreso_origen", "compra_id IS NULL OR proveedor_id IS NULL");
            t.HasCheckConstraint("ck_ingreso_respaldo_manual", """
                (tipo_documento_respaldo IS NULL AND numero_documento_respaldo IS NULL)
                OR (compra_id IS NULL
                    AND tipo_documento_respaldo IS NOT NULL AND btrim(tipo_documento_respaldo) <> ''
                    AND numero_documento_respaldo IS NOT NULL AND btrim(numero_documento_respaldo) <> '')
                """);
        });
        b.HasIndex(x => new { x.EmpresaId, x.Clave }).IsUnique();
        b.Property(x => x.Huella).HasMaxLength(64);
        b.Property(x => x.TipoDocumentoRespaldo).HasMaxLength(60);
        b.Property(x => x.NumeroDocumentoRespaldo).HasMaxLength(100);
        b.Property(x => x.Observacion).HasMaxLength(250);
        b.Property(x => x.DiscrepanciasAprobadas).HasColumnType("jsonb");
        b.HasOne<Empresa>().WithMany().HasForeignKey(x => x.EmpresaId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.ConfirmadoPor).OnDelete(DeleteBehavior.Restrict);
        b.HasOne(x => x.Compra).WithMany().HasForeignKey(x => new { x.EmpresaId, x.CompraId })
            .HasPrincipalKey(x => new { x.EmpresaId, x.Id }).OnDelete(DeleteBehavior.Restrict);
        b.HasOne(x => x.Proveedor).WithMany().HasForeignKey(x => new { x.EmpresaId, x.ProveedorId })
            .HasPrincipalKey(x => new { x.EmpresaId, x.Id }).OnDelete(DeleteBehavior.Restrict);
    }
}

public sealed class LineaIngresoInventarioConfiguration : IEntityTypeConfiguration<LineaIngresoInventario>
{
    public const string SerieUnica = "ux_ingreso_series_empresa_producto";

    public void Configure(EntityTypeBuilder<LineaIngresoInventario> b)
    {
        b.HasOne(x => x.CompraLinea).WithMany().HasForeignKey(x => x.CompraLineaId).OnDelete(DeleteBehavior.Restrict);
        b.ToTable("lineas_ingreso_inventario", t =>
        {
            t.HasCheckConstraint("ck_ingreso_cantidad", "cantidad > 0 AND cantidad < 100000000000000 AND scale(cantidad) <= 4");
            t.HasCheckConstraint("ck_ingreso_costo", "costo_unitario > 0 AND costo_unitario < 1000000000000 AND scale(costo_unitario) <= 8");
            t.HasCheckConstraint("ck_ingreso_disposicion", "NOT pendiente_disposicion OR es_devolucion_cliente OR es_reintegro_invalidacion");
            t.HasCheckConstraint("ck_ingreso_recuperacion", "NOT es_recuperacion OR (NOT pendiente_disposicion AND NOT es_devolucion_cliente AND NOT es_reintegro_invalidacion)");
            t.HasCheckConstraint("ck_ingreso_devolucion_origen", "(es_devolucion_cliente OR es_reintegro_invalidacion OR es_recuperacion) = (fecha_ingreso_original IS NOT NULL) AND NOT (es_devolucion_cliente AND es_reintegro_invalidacion)");
            t.HasCheckConstraint("ck_ingreso_trazabilidad", """
                (control = 'NINGUNO' AND lote IS NULL AND caducidad IS NULL AND serie IS NULL AND pais_codigo IS NULL)
                OR (control = 'LOTE' AND lote IS NOT NULL AND lote <> '' AND caducidad IS NOT NULL AND serie IS NULL)
                OR (control = 'SERIE' AND serie IS NOT NULL AND serie <> '' AND cantidad = 1 AND lote IS NULL AND caducidad IS NULL)
                """);
        });
        b.Property(x => x.Control).HasMaxLength(10);
        b.Property(x => x.Unidad).HasMaxLength(60);
        b.Property(x => x.Lote).HasMaxLength(100);
        b.Property(x => x.Serie).HasMaxLength(100);
        b.Property(x => x.PaisCodigo).HasMaxLength(20);
        b.HasOne(x => x.Ingreso).WithMany(x => x.Lineas).HasForeignKey(x => new { x.EmpresaId, x.IngresoId })
            .HasPrincipalKey(x => new { x.EmpresaId, x.Id }).OnDelete(DeleteBehavior.Restrict);
        b.HasOne(x => x.Producto).WithMany().HasForeignKey(x => new { x.EmpresaId, x.ProductoId })
            .HasPrincipalKey(x => new { x.EmpresaId, x.Id }).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<Bodega>().WithMany().HasForeignKey(x => new { x.EmpresaId, x.BodegaId })
            .HasPrincipalKey(x => new { x.EmpresaId, x.Id }).OnDelete(DeleteBehavior.Restrict);
        b.HasOne(x => x.Estante).WithMany().HasForeignKey(x => new { x.BodegaId, x.EstanteId })
            .HasPrincipalKey(x => new { x.BodegaId, x.Id }).OnDelete(DeleteBehavior.Restrict);
        b.HasOne(x => x.Pais).WithMany().HasForeignKey(x => x.PaisCodigo)
            .HasPrincipalKey(x => x.Codigo).OnDelete(DeleteBehavior.Restrict);
    }
}
