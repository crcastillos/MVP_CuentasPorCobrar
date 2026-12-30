using System.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using TributoSV.Domain.Entities;

namespace TributoSV.Application.Common.Interfaces;

/// <summary>Contrato de acceso a datos de la aplicación (sin dependencias de Identity).</summary>
public interface IAppDbContext
{
    long? EmpresaCarteraId { get; }
    IQueryable<Documento> DocumentosDeCartera(string usuarioId);
    IQueryable<Cliente> ClientesDeCartera();
    DbSet<Documento> Documentos { get; }
    DbSet<DocumentoCondicionPago> DocumentoCondicionesPago { get; }
    DbSet<Emisor> Emisores { get; }
    DbSet<Receptor> Receptores { get; }
    DbSet<DocumentoItem> DocumentoItems { get; }
    DbSet<DocumentoTributo> DocumentoTributos { get; }
    DbSet<DocumentoPago> DocumentoPagos { get; }
    DbSet<DocumentoRelacionado> DocumentoRelacionados { get; }
    DbSet<CobroDocumento> CobrosDocumentos { get; }
    DbSet<InstitucionBancaria> InstitucionesBancarias { get; }
    DbSet<RetencionDocumento> RetencionesDocumentos { get; }
    DbSet<RetencionDocumentoItem> RetencionDocumentoItems { get; }
    DbSet<AplicacionNotaCredito> AplicacionesNotasCredito { get; }
    DbSet<AuditoriaFinanciera> AuditoriasFinancieras { get; }
    DbSet<TEntity> Set<TEntity>() where TEntity : class;
    DbSet<Presupuesto> Presupuestos { get; }

    DbSet<Departamento> Departamentos { get; }
    DbSet<Municipio> Municipios { get; }
    DbSet<Distrito> Distritos { get; }
    DbSet<UnidadMedida> UnidadesMedida { get; }
    DbSet<TipoItem> TiposItem { get; }
    DbSet<CondicionOperacion> CondicionesOperacion { get; }
    DbSet<TipoDocumento> TiposDocumento { get; }
    DbSet<Tributo> Tributos { get; }
    DbSet<TipoDocumentoIdentificacion> TiposDocumentoIdentificacion { get; }
    DbSet<TipoEstablecimiento> TiposEstablecimiento { get; }
    DbSet<FormaPago> FormasPago { get; }
    DbSet<PagoProveedor> PagosProveedores { get; }
    DbSet<ActividadEconomica> ActividadesEconomicas { get; }
    DbSet<CatalogoImportacion> CatalogoImportaciones { get; }
    DbSet<Pais> Paises { get; }
    DbSet<TipoPersona> TiposPersona { get; }
    DbSet<DomicilioFiscal> DomiciliosFiscales { get; }
    DbSet<CatalogoMaestro> CatalogosMaestros { get; }
    DbSet<Cliente> Clientes { get; }
    DbSet<Empresa> Empresas { get; }
    DbSet<Proveedor> Proveedores { get; }
    DbSet<Producto> Productos { get; }
    DbSet<LineaPresupuesto> LineasPresupuesto { get; }
    DbSet<LineaIngresoInventario> LineasIngresoInventario { get; }
    DbSet<EstadoClienteAuditoria> AuditoriasEstadoCliente { get; }

    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
    Task<IDbContextTransaction> IniciarTransaccionAsync(CancellationToken ct, IsolationLevel aislamiento = IsolationLevel.ReadCommitted);
    Task<bool> BloquearDocumentoAsync(long id, string usuarioId, CancellationToken ct);
    Task BloquearGrupoPresupuestoAsync(long empresaId, Guid grupo, CancellationToken ct);
    Task BloquearRespaldosFiscalesAsync(long empresaId, CancellationToken ct);
    Task BloquearCatalogoCobroAsync(long formaId, long? bancoId, CancellationToken ct);
    Task<bool> BloquearCatalogoMaestroAsync(string codigo, CancellationToken ct);
    Task<List<string>> CodigosDesdeJsonOriginalAsync(string rutaJson, CancellationToken ct);
}
