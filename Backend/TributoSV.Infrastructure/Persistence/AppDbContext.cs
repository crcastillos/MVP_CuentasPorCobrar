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
    public DbSet<Empresa> Empresas { get; set; } = null!;
    public DbSet<Proveedor> Proveedores { get; set; } = null!;
    public DbSet<Compra> Compras { get; set; } = null!;
    public DbSet<Producto> Productos { get; set; } = null!;
    public DbSet<Presupuesto> Presupuestos { get; set; } = null!;
    public DbSet<EventoPresupuesto> EventosPresupuesto { get; set; } = null!;
    public DbSet<LineaPresupuesto> LineasPresupuesto { get; set; } = null!;
    public DbSet<Bodega> Bodegas { get; set; } = null!;
    public DbSet<Estante> Estantes { get; set; } = null!;
    public DbSet<IngresoInventario> IngresosInventario { get; set; } = null!;
    public DbSet<LineaIngresoInventario> LineasIngresoInventario { get; set; } = null!;
    public DbSet<InvitacionAdministrador> InvitacionesAdministrador { get; set; } = null!;
    public DbSet<PertenenciaEmpresa> PertenenciasEmpresa { get; set; } = null!;
    public DbSet<EstadoClienteAuditoria> AuditoriasEstadoCliente { get; set; } = null!;

    public DbSet<RefreshToken> RefreshTokens { get; set; } = null!;
    public DbSet<OneTimeCode> OneTimeCodes { get; set; } = null!;
    public DbSet<SmtpSettings> SmtpSettings { get; set; } = null!;
    public DbSet<PagoProveedor> PagosProveedores { get; set; } = null!;

    public long? EmpresaCarteraId { get; internal set; }

    public IQueryable<Documento> DocumentosDeCartera(string usuarioId) => EmpresaCarteraId is { } empresaId
        ? Documentos.Where(d => d.EmpresaId == empresaId)
        : Documentos.Where(d => d.EmpresaId == null && d.UsuarioId == usuarioId);

    public IQueryable<Cliente> ClientesDeCartera() => Clientes.Where(c => c.EmpresaId == EmpresaCarteraId);

    public Task BloquearCorreoCuentaAsync(string correoNormalizado, CancellationToken ct)
        => Database.ExecuteSqlInterpolatedAsync(
            $"SELECT pg_advisory_xact_lock(hashtextextended({"cuenta-correo:" + correoNormalizado}, 0))", ct);

    public Task<IDbContextTransaction> IniciarTransaccionAsync(CancellationToken ct, IsolationLevel aislamiento = IsolationLevel.ReadCommitted)
        => Database.BeginTransactionAsync(aislamiento, ct);

    public async Task<long?> ReservarNumeroPresupuestoAsync(long empresaId, CancellationToken ct)
    {
        var numeros = await Database.SqlQuery<long?>($"""
            UPDATE presupuesto_series SET siguiente_numero = siguiente_numero + 1
            WHERE empresa_id = {empresaId}
            RETURNING siguiente_numero - 1 AS "Value"
            """).ToListAsync(ct);
        return numeros.SingleOrDefault();
    }

    public async Task<Bodega?> BloquearBodegaAsync(long empresa, long id, CancellationToken ct) =>
        (await Bodegas.FromSqlInterpolated($"SELECT * FROM bodegas WHERE empresa_id = {empresa} AND id = {id} FOR UPDATE")
            .ToListAsync(ct)).SingleOrDefault();

    public async Task<Estante?> BloquearEstanteAsync(long bodega, long id, CancellationToken ct) =>
        (await Estantes.FromSqlInterpolated($"SELECT * FROM estantes WHERE bodega_id = {bodega} AND id = {id} FOR UPDATE")
            .ToListAsync(ct)).SingleOrDefault();

    public async Task<Producto?> BloquearProductoInventarioAsync(long empresa, long id, CancellationToken ct) =>
        (await Productos.FromSqlInterpolated($"SELECT * FROM productos WHERE empresa_id = {empresa} AND id = {id} FOR UPDATE")
            .ToListAsync(ct)).SingleOrDefault();

    public IQueryable<LineaIngresoInventario> Existencias(long empresa) =>
        LineasIngresoInventario.AsNoTracking().Where(x => x.EmpresaId == empresa && x.Compensacion == null);

    public IQueryable<LineaIngresoInventario> ConSaldoFisico(long empresa) =>
        Existencias(empresa).Where(x => x.Cantidad > x.SalidasInternas.Sum(s => s.Cantidad) + x.DescargosVenta.Sum(s => s.Cantidad));

    public IQueryable<LineaIngresoInventario> ConSaldo(long empresa) =>
        ConSaldoFisico(empresa).Where(x => !x.PendienteDisposicion);

    public async Task<bool> BloquearDocumentoAsync(long id, string usuarioId, CancellationToken ct)
    {
        var consulta = EmpresaCarteraId is { } empresaId
            ? Database.SqlQuery<long>($"SELECT id AS \"Value\" FROM documentos WHERE id = {id} AND empresa_id = {empresaId} FOR UPDATE")
            : Database.SqlQuery<long>($"SELECT id AS \"Value\" FROM documentos WHERE id = {id} AND empresa_id IS NULL AND usuario_id = {usuarioId} FOR UPDATE");
        return (await consulta.ToListAsync(ct)).Count != 0;
    }

    public Task BloquearGrupoPresupuestoAsync(long empresaId, Guid grupo, CancellationToken ct)
        => Database.ExecuteSqlInterpolatedAsync(
            $"SELECT pg_advisory_xact_lock(hashtextextended({$"presupuesto-version:{empresaId}:{grupo}"}, 0))", ct);

    public Task BloquearRespaldosFiscalesAsync(long empresaId, CancellationToken ct)
        => Database.ExecuteSqlInterpolatedAsync(
            $"SELECT pg_advisory_xact_lock(hashtextextended({$"respaldo-fiscal:{empresaId}"}, 0))", ct);

    public async Task BloquearCatalogoCobroAsync(long formaId, long? bancoId, CancellationToken ct)
    {
        await Database.ExecuteSqlInterpolatedAsync(
            $"SELECT id FROM formas_pago WHERE id = {formaId} FOR SHARE", ct);
        if (bancoId is { } id)
            await Database.ExecuteSqlInterpolatedAsync(
                $"SELECT id FROM instituciones_bancarias WHERE id = {id} FOR SHARE", ct);
    }

    public async Task<bool> BloquearCatalogoMaestroAsync(string codigo, CancellationToken ct)
    {
        var encabezados = await Database.SqlQuery<string>(
            $"SELECT codigo FROM catalogos_maestros WHERE codigo = {codigo} FOR UPDATE").ToListAsync(ct);
        return encabezados.Count != 0;
    }

    public Task<List<string>> CodigosDesdeJsonOriginalAsync(string rutaJson, CancellationToken ct)
        => Database.SqlQuery<string>($"""
            SELECT DISTINCT v.codigo #>> ARRAY[]::text[] AS "Value"
            FROM documentos d
            CROSS JOIN LATERAL jsonb_path_query(d.json_original, CAST({rutaJson} AS jsonpath)) AS v(codigo)
            WHERE jsonb_typeof(v.codigo) IN ('string', 'number')
            """).ToListAsync(ct);

    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);
        builder.ApplyConfigurationsFromAssembly(typeof(AppDbContext).Assembly);
        CatalogoConfigurations.Apply(builder);
    }
}
