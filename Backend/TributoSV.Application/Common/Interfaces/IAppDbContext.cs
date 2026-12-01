using Microsoft.EntityFrameworkCore;
using TributoSV.Domain.Entities;

namespace TributoSV.Application.Common.Interfaces;

/// <summary>Contrato de acceso a datos de la aplicación (sin dependencias de Identity).</summary>
public interface IAppDbContext
{
    DbSet<Documento> Documentos { get; }
    DbSet<DocumentoCondicionPago> DocumentoCondicionesPago { get; }
    DbSet<Emisor> Emisores { get; }
    DbSet<Receptor> Receptores { get; }
    DbSet<DocumentoItem> DocumentoItems { get; }
    DbSet<DocumentoTributo> DocumentoTributos { get; }
    DbSet<DocumentoPago> DocumentoPagos { get; }
    DbSet<DocumentoRelacionado> DocumentoRelacionados { get; }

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
    DbSet<ActividadEconomica> ActividadesEconomicas { get; }
    DbSet<CatalogoImportacion> CatalogoImportaciones { get; }

    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
}
