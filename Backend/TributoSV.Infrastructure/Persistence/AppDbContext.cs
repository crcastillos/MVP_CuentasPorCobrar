using System.Data;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using TributoSV.Application.Common.Interfaces;
using TributoSV.Domain.Entities;
using TributoSV.Infrastructure.Identity;
using TributoSV.Infrastructure.Persistence.Configurations;

namespace TributoSV.Infrastructure.Persistence;

public class AppDbContext : IdentityDbContext<ApplicationUser, ApplicationRole, string>, IAppDbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }

    public DbSet<Documento> Documentos { get; set; } = null!;
    public DbSet<DocumentoCondicionPago> DocumentoCondicionesPago { get; set; } = null!;
    public DbSet<Emisor> Emisores { get; set; } = null!;
    public DbSet<Receptor> Receptores { get; set; } = null!;
    public DbSet<DocumentoItem> DocumentoItems { get; set; } = null!;
    public DbSet<DocumentoTributo> DocumentoTributos { get; set; } = null!;
    public DbSet<DocumentoPago> DocumentoPagos { get; set; } = null!;
    public DbSet<DocumentoRelacionado> DocumentoRelacionados { get; set; } = null!;
    public DbSet<CobroDocumento> CobrosDocumentos { get; set; } = null!;
    public DbSet<InstitucionBancaria> InstitucionesBancarias { get; set; } = null!;
    public DbSet<RetencionDocumento> RetencionesDocumentos { get; set; } = null!;
    public DbSet<RetencionDocumentoItem> RetencionDocumentoItems { get; set; } = null!;
    public DbSet<AplicacionNotaCredito> AplicacionesNotasCredito { get; set; } = null!;
    public DbSet<AuditoriaFinanciera> AuditoriasFinancieras { get; set; } = null!;

    public DbSet<Departamento> Departamentos { get; set; } = null!;
    public DbSet<Municipio> Municipios { get; set; } = null!;
    public DbSet<Distrito> Distritos { get; set; } = null!;
    public DbSet<UnidadMedida> UnidadesMedida { get; set; } = null!;
    public DbSet<TipoItem> TiposItem { get; set; } = null!;
    public DbSet<CondicionOperacion> CondicionesOperacion { get; set; } = null!;
    public DbSet<TipoDocumento> TiposDocumento { get; set; } = null!;
    public DbSet<Tributo> Tributos { get; set; } = null!;
    public DbSet<TipoDocumentoIdentificacion> TiposDocumentoIdentificacion { get; set; } = null!;
    public DbSet<TipoEstablecimiento> TiposEstablecimiento { get; set; } = null!;
    public DbSet<FormaPago> FormasPago { get; set; } = null!;
    public DbSet<ActividadEconomica> ActividadesEconomicas { get; set; } = null!;
    public DbSet<CatalogoImportacion> CatalogoImportaciones { get; set; } = null!;
    public DbSet<Pais> Paises { get; set; } = null!;
    public DbSet<TipoPersona> TiposPersona { get; set; } = null!;
    public DbSet<DomicilioFiscal> DomiciliosFiscales { get; set; } = null!;
    public DbSet<CatalogoMaestro> CatalogosMaestros { get; set; } = null!;
    public DbSet<Cliente> Clientes { get; set; } = null!;
    public DbSet<EstadoClienteAuditoria> AuditoriasEstadoCliente { get; set; } = null!;

    public DbSet<RefreshToken> RefreshTokens { get; set; } = null!;
    public DbSet<OneTimeCode> OneTimeCodes { get; set; } = null!;
    public DbSet<SmtpSettings> SmtpSettings { get; set; } = null!;

    public Task<IDbContextTransaction> IniciarTransaccionAsync(CancellationToken ct, IsolationLevel aislamiento = IsolationLevel.ReadCommitted)
        => Database.BeginTransactionAsync(aislamiento, ct);

    public async Task<bool> BloquearDocumentoAsync(long id, string usuarioId, CancellationToken ct)
        => (await Database.SqlQuery<long>(
            $"SELECT id AS \"Value\" FROM documentos WHERE id = {id} AND usuario_id = {usuarioId} FOR UPDATE"
        ).ToListAsync(ct)).Count != 0;

    public async Task BloquearCatalogoCobroAsync(long formaId, long? bancoId, CancellationToken ct)
    {
        await Database.ExecuteSqlInterpolatedAsync(
            $"SELECT id FROM formas_pago WHERE id = {formaId} FOR SHARE", ct);
        if (bancoId is { } id)
            await Database.ExecuteSqlInterpolatedAsync(
                $"SELECT id FROM instituciones_bancarias WHERE id = {id} FOR SHARE", ct);
    }

    public async Task BloquearCatalogoMaestroAsync(string codigo, CancellationToken ct)
        => await Database.ExecuteSqlInterpolatedAsync(
            $"SELECT codigo FROM catalogos_maestros WHERE codigo = {codigo} FOR UPDATE", ct);

    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);
        builder.ApplyConfigurationsFromAssembly(typeof(AppDbContext).Assembly);
        CatalogoConfigurations.Apply(builder);
    }
}
