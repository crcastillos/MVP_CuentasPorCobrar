using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TributoSV.Domain.Entities;
using TributoSV.Infrastructure.Identity;

namespace TributoSV.Infrastructure.Persistence.Configurations;

public sealed class CorteCarteraEmpresaConfiguration : IEntityTypeConfiguration<CorteCarteraEmpresa>
{
    public void Configure(EntityTypeBuilder<CorteCarteraEmpresa> builder)
    {
        builder.ToTable("cortes_cartera_empresa");
        builder.HasKey(x => x.Id);
        builder.HasOne<Empresa>().WithMany().HasForeignKey(x => x.EmpresaId).OnDelete(DeleteBehavior.Restrict);
        builder.HasIndex(x => x.EmpresaId).IsUnique().HasFilter("revertido_en_utc IS NULL");
    }
}

public sealed class EmpresaConfiguration : IEntityTypeConfiguration<Empresa>
{
    public const string NitUnico = "ux_empresas_nit_normalizado";
    public const string DuiUnico = "ux_empresas_dui_normalizado";
    public const string NrcJuridicoUnico = "ux_empresas_nrc_juridico";

    public void Configure(EntityTypeBuilder<Empresa> builder)
    {
        builder.ToTable("empresas", table =>
            table.HasCheckConstraint("ck_empresas_nit_normalizado", "nit_normalizado ~ '^([0-9]{9}|[0-9]{14})$'"));
        builder.HasKey(empresa => empresa.Id);
        builder.Property(empresa => empresa.NitNormalizado).HasMaxLength(14);
        builder.Property(empresa => empresa.DuiNormalizado).HasMaxLength(9);
        builder.Property(empresa => empresa.NrcNormalizado).HasMaxLength(8);
        builder.Property(empresa => empresa.TipoPersona).HasMaxLength(1);
        builder.Property(empresa => empresa.IdentificadorFiscal).HasMaxLength(3);
        builder.Property(empresa => empresa.Actividad).HasMaxLength(20);
        builder.Property(empresa => empresa.Departamento).HasMaxLength(10);
        builder.Property(empresa => empresa.Municipio).HasMaxLength(10);
        builder.Property(empresa => empresa.Distrito).HasMaxLength(10);
        builder.Property(empresa => empresa.Complemento).HasMaxLength(500);
        builder.Property(empresa => empresa.Telefono).HasMaxLength(50);
        builder.Property(empresa => empresa.CorreoFiscal).HasMaxLength(250);
        builder.Property(empresa => empresa.NombreComercial).HasMaxLength(500);
        builder.Property(empresa => empresa.CodEstable).HasMaxLength(50);
        builder.Property(empresa => empresa.CodPuntoVenta).HasMaxLength(50);
        builder.Property(empresa => empresa.RazonSocial).HasMaxLength(250);
        builder.HasIndex(empresa => empresa.NitNormalizado).HasDatabaseName(NitUnico).IsUnique();
        builder.HasIndex(empresa => empresa.DuiNormalizado).HasDatabaseName(DuiUnico).IsUnique();
        builder.HasIndex(empresa => empresa.NrcNormalizado).HasDatabaseName(NrcJuridicoUnico).IsUnique()
            .HasFilter($"tipo_persona = '{Empresa.Juridica}' AND nrc_normalizado IS NOT NULL");
        builder.HasOne<ApplicationUser>().WithMany().HasForeignKey(empresa => empresa.CreadaPorId)
            .OnDelete(DeleteBehavior.Restrict);
        builder.HasOne<ApplicationUser>().WithMany().HasForeignKey(empresa => empresa.AdministradorInicialId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

public sealed class InvitacionAdministradorConfiguration : IEntityTypeConfiguration<InvitacionAdministrador>
{
    public void Configure(EntityTypeBuilder<InvitacionAdministrador> builder)
    {
        builder.ToTable("invitaciones_administrador");
        builder.HasKey(invitacion => invitacion.EmpresaId);
        builder.HasOne(invitacion => invitacion.Empresa).WithOne(empresa => empresa.InvitacionAdministrador)
            .HasForeignKey<InvitacionAdministrador>(invitacion => invitacion.EmpresaId).OnDelete(DeleteBehavior.Restrict);
        builder.HasOne<ApplicationUser>().WithMany().HasForeignKey(invitacion => invitacion.SolicitadaPorId)
            .OnDelete(DeleteBehavior.Restrict);
        builder.Property(invitacion => invitacion.Email).HasMaxLength(256);
        builder.Property(invitacion => invitacion.EmailNormalizado).HasMaxLength(256);
        builder.Property(invitacion => invitacion.TokenHash).HasMaxLength(64);
        builder.HasIndex(invitacion => invitacion.EmailNormalizado).IsUnique();
        builder.HasIndex(invitacion => invitacion.TokenHash).IsUnique();
    }
}

public sealed class PertenenciaEmpresaConfiguration : IEntityTypeConfiguration<PertenenciaEmpresa>
{
    public const string CuentaUnica = "pk_pertenencias_empresa";

    public void Configure(EntityTypeBuilder<PertenenciaEmpresa> builder)
    {
        builder.ToTable("pertenencias_empresa");
        builder.HasKey(pertenencia => pertenencia.UsuarioId).HasName(CuentaUnica);
        builder.HasOne<ApplicationUser>().WithMany().HasForeignKey(pertenencia => pertenencia.UsuarioId)
            .OnDelete(DeleteBehavior.Restrict);
        builder.HasOne(pertenencia => pertenencia.Empresa).WithMany().HasForeignKey(pertenencia => pertenencia.EmpresaId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
