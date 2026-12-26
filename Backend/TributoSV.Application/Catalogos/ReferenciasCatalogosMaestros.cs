using Microsoft.EntityFrameworkCore;
using TributoSV.Application.Common.Interfaces;

namespace TributoSV.Application.Catalogos;

internal sealed class ReferenciasCatalogosMaestros(IAppDbContext db)
{
    public const string EnUso = "En uso: no se puede eliminar.";

    // El domicilio fiscal solo se referencia desde la ficha de cliente, con una FK RESTRICT.
    // El resto puede conservar dependencias sin FK en perfiles, territorio o DTE históricos.
    public static string? Motivo(string catalogo, bool enUso) => enUso ? EnUso : catalogo switch
    {
        "CAT032" => null,
        _ => "Este valor se conserva en el historial. Puedes desactivarlo desde Editar.",
    };

    public async Task<HashSet<(string Codigo, string? Departamento)>> ConsultarAsync(string catalogo, CancellationToken ct)
    {
        var referencias = new HashSet<(string Codigo, string? Departamento)>();

        async Task Agregar(IQueryable<string?> codigos)
        {
            foreach (var codigo in await codigos.Where(x => x != null).Distinct().ToListAsync(ct))
                referencias.Add((codigo!, null));
        }

        async Task AgregarTerritorio(IQueryable<Territorio> claves)
        {
            foreach (var clave in await claves.Where(x => x.Codigo != null && x.Departamento != null).Distinct().ToListAsync(ct))
                referencias.Add((clave.Codigo!, clave.Departamento));
        }

        // Consultas globales, incluidas filas inactivas, documentos antiguos y empresas ajenas.
        switch (catalogo)
        {
            case "CAT008":
                await AgregarTerritorio(db.Proveedores.Select(x => new Territorio { Codigo = x.Distrito, Departamento = x.Departamento }));
                await AgregarTerritorio(db.Clientes.Select(x => new Territorio { Codigo = x.Distrito, Departamento = x.Departamento }));
                await AgregarTerritorio(db.Empresas.Select(x => new Territorio { Codigo = x.Distrito, Departamento = x.Departamento }));
                await AgregarTerritorio(db.Emisores.Select(x => new Territorio { Codigo = x.DireccionDistrito, Departamento = x.DireccionDepartamento }));
                await AgregarTerritorio(db.Receptores.Select(x => new Territorio { Codigo = x.DireccionDistrito, Departamento = x.DireccionDepartamento }));
                break;
            case "CAT013":
                await AgregarTerritorio(db.Proveedores.Select(x => new Territorio { Codigo = x.Municipio, Departamento = x.Departamento }));
                await AgregarTerritorio(db.Clientes.Select(x => new Territorio { Codigo = x.Municipio, Departamento = x.Departamento }));
                await AgregarTerritorio(db.Empresas.Select(x => new Territorio { Codigo = x.Municipio, Departamento = x.Departamento }));
                await AgregarTerritorio(db.Emisores.Select(x => new Territorio { Codigo = x.DireccionMunicipio, Departamento = x.DireccionDepartamento }));
                await AgregarTerritorio(db.Receptores.Select(x => new Territorio { Codigo = x.DireccionMunicipio, Departamento = x.DireccionDepartamento }));
                break;
            case "CAT012":
                await Agregar(db.Proveedores.Select(x => x.Departamento));
                await Agregar(db.Clientes.Select(x => x.Departamento));
                await Agregar(db.Empresas.Select(x => x.Departamento));
                await Agregar(db.Emisores.Select(x => x.DireccionDepartamento));
                await Agregar(db.Receptores.Select(x => x.DireccionDepartamento));
                await Agregar(db.Municipios.Select(x => x.Departamento));
                await Agregar(db.Distritos.Select(x => x.Departamento));
                break;
            case "CAT011":
                await Agregar(db.DocumentoItems.Where(x => x.TipoItem != null).Select(x => x.TipoItem!.Value.ToString()));
                await Agregar(db.Productos.Select(x => x.TipoItemCodigo));
                break;
            case "CAT014":
                await Agregar(db.Productos.Select(x => x.UnidadCodigo));
                await Agregar(db.LineasPresupuesto.Select(x => x.UnidadCodigo));
                await Agregar(db.DocumentoItems.Select(x => x.UniMedida));
                // Las unidades numéricas se conservan en el JSON, aunque no se proyecten a UniMedida.
                foreach (var codigo in await db.CodigosDesdeJsonOriginalAsync("$.cuerpoDocumento[*].uniMedida", ct))
                    referencias.Add((codigo, null));
                break;
            case "CAT015":
                await Agregar(db.DocumentoItems.Select(x => x.CodTributo));
                await Agregar(db.DocumentoTributos.Select(x => x.Codigo));
                foreach (var codigo in await db.CodigosDesdeJsonOriginalAsync("$.cuerpoDocumento[*].tributos[*]", ct))
                    referencias.Add((codigo, null));
                break;
            case "CAT019":
                await Agregar(db.Proveedores.Select(x => x.Actividad));
                await Agregar(db.Clientes.Select(x => x.Actividad));
                await Agregar(db.Empresas.Select(x => x.Actividad));
                await Agregar(db.Emisores.Select(x => x.CodActividad));
                await Agregar(db.Receptores.Select(x => x.CodActividad));
                break;
            case "CAT020":
                await Agregar(db.Clientes.Select(x => x.Pais));
                await Agregar(db.LineasIngresoInventario.Select(x => x.PaisCodigo));
                break;
            case "CAT022":
                await Agregar(db.Clientes.Select(x => x.TipoDocumento));
                await Agregar(db.Receptores.Select(x => x.TipoDocumento));
                if (await db.Receptores.AnyAsync(x => x.Nit != null, ct))
                    referencias.Add(("36", null));
                break;
            case "CAT029":
                await Agregar(db.Proveedores.Select(x => x.TipoPersona));
                await Agregar(db.Clientes.Select(x => x.TipoPersona));
                await Agregar(db.Empresas.Select(x => x.TipoPersona));
                break;
            case "CAT032":
                await Agregar(db.Clientes.Select(x => x.DomicilioFiscal));
                break;
        }

        return referencias;
    }

    private sealed class Territorio
    {
        public string? Codigo { get; init; }
        public string? Departamento { get; init; }
    }
}
