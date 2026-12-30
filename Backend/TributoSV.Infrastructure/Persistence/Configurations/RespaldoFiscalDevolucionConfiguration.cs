using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TributoSV.Domain.Entities;
using TributoSV.Infrastructure.Identity;

namespace TributoSV.Infrastructure.Persistence.Configurations;

public sealed class RespaldoFiscalDevolucionConfiguration :
    IEntityTypeConfiguration<RespaldoFiscalDevolucion>,
    IEntityTypeConfiguration<CoberturaFiscalDevolucion>,
    IEntityTypeConfiguration<EventoRespaldoFiscalDevolucion>,
    IEntityTypeConfiguration<InvalidacionDocumento>
{
    public void Configure(EntityTypeBuilder<InvalidacionDocumento> b)
    {
        b.ToTable("invalidaciones_documentos");
        b.HasIndex(x => new { x.EmpresaId, x.DocumentoId }).IsUnique();
        b.HasIndex(x => new { x.EmpresaId, x.RespaldoId }).IsUnique();
        b.HasOne<Documento>().WithMany().HasForeignKey(x => x.DocumentoId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne(x => x.Respaldo).WithMany().HasForeignKey(x => new { x.EmpresaId, x.RespaldoId })
            .HasPrincipalKey(x => new { x.EmpresaId, x.Id }).OnDelete(DeleteBehavior.Restrict);
    }
    public void Configure(EntityTypeBuilder<RespaldoFiscalDevolucion> b)
    {
        b.ToTable("respaldos_fiscales_devolucion", t =>
        {
            t.HasCheckConstraint("ck_respaldo_fiscal_tipo", "tipo IN ('nota_credito', 'retorno', 'invalidacion')");
            t.HasCheckConstraint("ck_respaldo_fiscal_verificacion", "tipo_verificacion IN ('constancia', 'consulta_manual') AND length(btrim(referencia_verificacion)) > 0 AND length(btrim(sello_recibido)) > 0");
        });
        b.HasAlternateKey(x => new { x.EmpresaId, x.Id }).HasName("ak_respaldos_fiscales_devolucion_empresa_id_id");
        b.HasIndex(x => new { x.EmpresaId, x.Ambiente, x.CodigoGeneracion }).IsUnique();
        b.Property(x => x.Ambiente).HasMaxLength(2);
        b.Property(x => x.Tipo).HasMaxLength(20);
        b.Property(x => x.NumeroControl).HasMaxLength(100);
        b.Property(x => x.Contenido).HasColumnType("jsonb");
        b.Property(x => x.SelloRecibido).HasMaxLength(250);
        b.Property(x => x.TipoVerificacion).HasMaxLength(20);
        b.Property(x => x.ReferenciaVerificacion).HasMaxLength(500);
        b.HasOne<Empresa>().WithMany().HasForeignKey(x => x.EmpresaId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne(x => x.Documento).WithMany().HasForeignKey(x => x.DocumentoId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.ConfirmadoPor).OnDelete(DeleteBehavior.Restrict);
    }

    public void Configure(EntityTypeBuilder<CoberturaFiscalDevolucion> b)
    {
        b.ToTable("coberturas_fiscales_devolucion", t => t.HasCheckConstraint("ck_cobertura_fiscal_cantidad", """
            (linea_devolucion_id IS NULL AND documento_item_original_id IS NULL AND numero_item_fiscal IS NULL AND cantidad IS NULL)
            OR (linea_devolucion_id IS NOT NULL AND documento_item_original_id IS NOT NULL
                AND numero_item_fiscal IS NOT NULL AND numero_item_fiscal > 0
                AND cantidad IS NOT NULL AND cantidad > 0 AND cantidad < 100000000000000 AND scale(cantidad) <= 4)
            """));
        b.HasIndex(x => new { x.RespaldoId, x.DevolucionId, x.LineaDevolucionId, x.NumeroItemFiscal })
            .IsUnique().HasFilter("activa AND linea_devolucion_id IS NOT NULL");
        b.HasIndex(x => new { x.RespaldoId, x.DevolucionId }).IsUnique()
            .HasFilter("activa AND linea_devolucion_id IS NULL");
        b.HasOne(x => x.Respaldo).WithMany(x => x.Coberturas).HasForeignKey(x => new { x.EmpresaId, x.RespaldoId })
            .HasPrincipalKey(x => new { x.EmpresaId, x.Id }).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<DevolucionCliente>().WithMany().HasForeignKey(x => new { x.EmpresaId, x.VentaId, x.DevolucionId })
            .HasPrincipalKey(x => new { x.EmpresaId, x.VentaId, x.Id }).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<LineaDevolucionCliente>().WithMany().HasForeignKey(x => new { x.EmpresaId, x.VentaId, x.DevolucionId, x.LineaDevolucionId })
            .HasPrincipalKey(x => new { x.EmpresaId, x.VentaId, x.DevolucionId, x.Id }).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<Documento>().WithMany().HasForeignKey(x => x.DocumentoOriginalId).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<DocumentoItem>().WithMany().HasForeignKey(x => new { x.DocumentoOriginalId, x.DocumentoItemOriginalId })
            .HasPrincipalKey(x => new { x.DocumentoId, x.Id }).OnDelete(DeleteBehavior.Restrict);
    }

    public void Configure(EntityTypeBuilder<EventoRespaldoFiscalDevolucion> b)
    {
        b.ToTable("eventos_respaldo_fiscal_devolucion", t =>
            t.HasCheckConstraint("ck_evento_respaldo_fiscal_accion", "accion IN ('confirmar', 'corregir') AND (accion <> 'corregir' OR (motivo IS NOT NULL AND length(btrim(motivo)) > 0))"));
        b.HasIndex(x => new { x.EmpresaId, x.Clave }).IsUnique();
        b.Property(x => x.Huella).HasMaxLength(64);
        b.Property(x => x.Accion).HasMaxLength(15);
        b.Property(x => x.Motivo).HasMaxLength(500);
        b.Property(x => x.Antes).HasColumnType("jsonb");
        b.Property(x => x.Despues).HasColumnType("jsonb");
        b.HasOne<RespaldoFiscalDevolucion>().WithMany().HasForeignKey(x => new { x.EmpresaId, x.RespaldoId })
            .HasPrincipalKey(x => new { x.EmpresaId, x.Id }).OnDelete(DeleteBehavior.Restrict);
        b.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.ActorId).OnDelete(DeleteBehavior.Restrict);
    }
}
