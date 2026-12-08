using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TributoSV.Domain.Entities;

namespace TributoSV.Infrastructure.Persistence.Configurations;

public sealed class ClienteConfiguration : IEntityTypeConfiguration<Cliente>
{
    public void Configure(EntityTypeBuilder<Cliente> b)
    {
        b.ToTable("clientes");
        b.Property(x => x.Nombre).HasMaxLength(250);
        b.Property(x => x.NombreComercial).HasMaxLength(150);
        b.Property(x => x.NumeroDocumento).HasMaxLength(20);
        b.Property(x => x.IdentificacionNormalizada).HasMaxLength(20);
        b.Property(x => x.Nrc).HasMaxLength(8);
        b.Property(x => x.NrcNormalizado).HasMaxLength(8);
        b.Property(x => x.Complemento).HasMaxLength(200);
        b.Property(x => x.Telefono).HasMaxLength(30);
        b.Property(x => x.Correo).HasMaxLength(100);
        b.HasIndex(x => x.Nombre);
        b.HasOne<Empresa>().WithMany().HasForeignKey(x => x.EmpresaId);
        b.HasIndex(x => new { x.TipoDocumento, x.IdentificacionNormalizada }).IsUnique().HasFilter("empresa_id IS NULL");
        b.HasIndex(x => x.NrcNormalizado).IsUnique().HasFilter("empresa_id IS NULL");
        b.HasIndex(x => new { x.EmpresaId, x.TipoDocumento, x.IdentificacionNormalizada }).IsUnique()
            .HasFilter("empresa_id IS NOT NULL");
        b.HasIndex(x => new { x.EmpresaId, x.NrcNormalizado }).IsUnique().HasFilter("empresa_id IS NOT NULL");
        b.HasOne<TipoDocumentoIdentificacion>().WithMany().HasForeignKey(x => x.TipoDocumento).HasPrincipalKey(x => x.Codigo);
        b.HasOne<ActividadEconomica>().WithMany().HasForeignKey(x => x.Actividad).HasPrincipalKey(x => x.Codigo);
        b.HasOne<Pais>().WithMany().HasForeignKey(x => x.Pais).HasPrincipalKey(x => x.Codigo);
        b.HasOne<TipoPersona>().WithMany().HasForeignKey(x => x.TipoPersona).HasPrincipalKey(x => x.Codigo);
        b.HasOne<DomicilioFiscal>().WithMany().HasForeignKey(x => x.DomicilioFiscal).HasPrincipalKey(x => x.Codigo);
        b.HasOne<Departamento>().WithMany().HasForeignKey(x => x.Departamento).HasPrincipalKey(x => x.Codigo);
        b.HasOne<Municipio>().WithMany().HasForeignKey(x => new { x.Departamento, x.Municipio }).HasPrincipalKey(x => new { x.Departamento, x.Codigo });
        b.HasOne<Distrito>().WithMany().HasForeignKey(x => new { x.Departamento, x.Distrito }).HasPrincipalKey(x => new { x.Departamento, x.Codigo });
        foreach (var fk in b.Metadata.GetForeignKeys()) fk.DeleteBehavior = DeleteBehavior.Restrict;
    }
}

public sealed class EstadoClienteAuditoriaConfiguration : IEntityTypeConfiguration<EstadoClienteAuditoria>
{
    public void Configure(EntityTypeBuilder<EstadoClienteAuditoria> b)
    {
        b.ToTable("clientes_estado_auditoria");
        b.HasOne<Cliente>().WithMany().HasForeignKey(x => x.ClienteId).OnDelete(DeleteBehavior.Restrict);
        b.HasIndex(x => new { x.ClienteId, x.Fecha });
    }
}
