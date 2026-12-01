using Microsoft.EntityFrameworkCore;
using TributoSV.Application.Common.Interfaces;
using TributoSV.Domain.Entities;
using TributoSV.Domain.Exceptions;
using TributoSV.Domain.Payments;

namespace TributoSV.Application.Catalogos;

public class CatalogoService : ICatalogoService
{
    private static readonly string[] Nombres =
    [
        "departamentos", "municipios", "distritos", "unidades_medida", "tipos_item",
        "condiciones_operacion", "tipos_documento", "tributos", "tipos_documento_identificacion",
        "tipos_establecimiento", "formas_pago", "actividades_economicas",
    ];

    private readonly IAppDbContext _db;

    public CatalogoService(IAppDbContext db) => _db = db;

    public Task<IReadOnlyList<string>> ListarNombresAsync(CancellationToken cancellationToken = default)
        => Task.FromResult<IReadOnlyList<string>>(Nombres);

    public async Task<IReadOnlyList<CatalogoItemDto>> ListarAsync(string nombre, CancellationToken cancellationToken)
    {
        return nombre switch
        {
            "departamentos" => await ListarSimpleAsync(_db.Departamentos, cancellationToken),
            "municipios" => await ListarMunicipiosAsync(cancellationToken),
            "distritos" => await ListarDistritosAsync(cancellationToken),
            "unidades_medida" => await ListarSimpleAsync(_db.UnidadesMedida, cancellationToken),
            "tipos_item" => await ListarSimpleAsync(_db.TiposItem, cancellationToken),
            "condiciones_operacion" => await ListarSimpleAsync(_db.CondicionesOperacion, cancellationToken),
            "tipos_documento" => await ListarSimpleAsync(_db.TiposDocumento, cancellationToken),
            "tributos" => await ListarSimpleAsync(_db.Tributos, cancellationToken),
            "tipos_documento_identificacion" => await ListarSimpleAsync(_db.TiposDocumentoIdentificacion, cancellationToken),
            "tipos_establecimiento" => await ListarSimpleAsync(_db.TiposEstablecimiento, cancellationToken),
            "formas_pago" => await ListarSimpleAsync(_db.FormasPago, cancellationToken),
            "actividades_economicas" => await ListarSimpleAsync(_db.ActividadesEconomicas, cancellationToken),
            _ => throw new NotFoundException($"Catálogo '{nombre}' no existe."),
        };
    }

    public async Task ImportarAsync(ImportarCatalogoRequest request, string ejecutadoPor, CancellationToken cancellationToken)
    {
        switch (request.Nombre)
        {
            case "departamentos":
                await ImportarAsync(_db.Departamentos, "departamentos", request, ejecutadoPor, null, cancellationToken);
                break;
            case "municipios":
                await ImportarAsync(_db.Municipios, "municipios", request, ejecutadoPor,
                    (m, i) => m.Departamento = i.Departamento ?? string.Empty, cancellationToken);
                break;
            case "distritos":
                await ImportarAsync(_db.Distritos, "distritos", request, ejecutadoPor,
                    (m, i) => m.Departamento = i.Departamento ?? string.Empty, cancellationToken);
                break;
            case "unidades_medida":
                await ImportarAsync(_db.UnidadesMedida, "unidades_medida", request, ejecutadoPor, null, cancellationToken);
                break;
            case "tipos_item":
                await ImportarAsync(_db.TiposItem, "tipos_item", request, ejecutadoPor, null, cancellationToken);
                break;
            case "condiciones_operacion":
                await ImportarAsync(_db.CondicionesOperacion, "condiciones_operacion", request, ejecutadoPor, null, cancellationToken);
                break;
            case "tipos_documento":
                await ImportarAsync(_db.TiposDocumento, "tipos_documento", request, ejecutadoPor, null, cancellationToken);
                break;
            case "tributos":
                await ImportarAsync(_db.Tributos, "tributos", request, ejecutadoPor, null, cancellationToken);
                break;
            case "tipos_documento_identificacion":
                await ImportarAsync(_db.TiposDocumentoIdentificacion, "tipos_documento_identificacion", request, ejecutadoPor, null, cancellationToken);
                break;
            case "tipos_establecimiento":
                await ImportarAsync(_db.TiposEstablecimiento, "tipos_establecimiento", request, ejecutadoPor, null, cancellationToken);
                break;
            case "formas_pago":
                if (request.Items.Any(x => !FormasCobro.Oficiales.TryGetValue(x.Codigo, out var regla) || regla.Nombre != x.Nombre)
                    || request.Items.Select(x => x.Codigo).Distinct(StringComparer.Ordinal).Count() != request.Items.Count)
                    throw new ConflictException("Los códigos y nombres deben coincidir con la versión vigente del catálogo CAT-017.");
                await ImportarAsync(_db.FormasPago, "formas_pago", request, ejecutadoPor, null, cancellationToken,
                    protegerDisponibilidad: true);
                break;
            case "actividades_economicas":
                await ImportarAsync(_db.ActividadesEconomicas, "actividades_economicas", request, ejecutadoPor, null, cancellationToken);
                break;
            default:
                throw new NotFoundException($"Catálogo '{request.Nombre}' no existe.");
        }
    }

    // ---- helpers ----

    private static async Task<IReadOnlyList<CatalogoItemDto>> ListarSimpleAsync<T>(DbSet<T> set, CancellationToken ct)
        where T : class, ICatalogo
    {
        var items = await set.AsNoTracking().ToListAsync(ct);
        return items
            .Where(x => x.Activo)
            .OrderBy(x => x.Codigo, StringComparer.Ordinal)
            .Select(x => new CatalogoItemDto(x.Codigo, x.Nombre, x.Activo))
            .ToList();
    }

    private async Task<IReadOnlyList<CatalogoItemDto>> ListarMunicipiosAsync(CancellationToken ct)
    {
        var items = await _db.Municipios.AsNoTracking().ToListAsync(ct);
        return items
            .Where(x => x.Activo)
            .OrderBy(x => x.Departamento, StringComparer.Ordinal).ThenBy(x => x.Codigo, StringComparer.Ordinal)
            .Select(x => new CatalogoItemDto(x.Codigo, x.Nombre, x.Activo, x.Departamento))
            .ToList();
    }

    private async Task<IReadOnlyList<CatalogoItemDto>> ListarDistritosAsync(CancellationToken ct)
    {
        var items = await _db.Distritos.AsNoTracking().ToListAsync(ct);
        return items
            .Where(x => x.Activo)
            .OrderBy(x => x.Departamento, StringComparer.Ordinal).ThenBy(x => x.Codigo, StringComparer.Ordinal)
            .Select(x => new CatalogoItemDto(x.Codigo, x.Nombre, x.Activo, x.Departamento))
            .ToList();
    }

    private async Task ImportarAsync<T>(
        DbSet<T> set,
        string nombre,
        ImportarCatalogoRequest request,
        string ejecutadoPor,
        Action<T, CatalogoItemDto>? setExtra,
        CancellationToken ct,
        bool protegerDisponibilidad = false) where T : class, ICatalogo, new()
    {
        var existentes = await set.ToListAsync(ct);
        var porCodigo = existentes.ToDictionary(x => x.Codigo, StringComparer.Ordinal);
        var recibidos = request.Items.Select(i => i.Codigo).ToHashSet(StringComparer.Ordinal);

        var now = DateTime.UtcNow;
        var nuevos = 0;
        var modificados = 0;
        var inactivos = 0;

        foreach (var item in request.Items)
        {
            if (porCodigo.TryGetValue(item.Codigo, out var existente))
            {
                setExtra?.Invoke(existente, item);
                if (existente.Nombre != item.Nombre || (!protegerDisponibilidad && !existente.Activo))
                {
                    existente.Nombre = item.Nombre;
                    if (!protegerDisponibilidad) existente.Activo = true;
                    existente.Fuente = request.Fuente;
                    existente.VersionFuente = request.VersionFuente;
                    existente.UpdatedAt = now;
                    modificados++;
                }
            }
            else
            {
                var nuevo = new T();
                nuevo.Codigo = item.Codigo;
                nuevo.Nombre = item.Nombre;
                nuevo.Activo = true;
                nuevo.Fuente = request.Fuente;
                nuevo.VersionFuente = request.VersionFuente;
                nuevo.CreatedAt = now;
                nuevo.UpdatedAt = now;
                setExtra?.Invoke(nuevo, item);
                set.Add(nuevo);
                nuevos++;
            }
        }

        foreach (var existente in existentes.Where(x => !protegerDisponibilidad && x.Activo && !recibidos.Contains(x.Codigo)))
        {
            existente.Activo = false;
            existente.UpdatedAt = now;
            inactivos++;
        }

        _db.CatalogoImportaciones.Add(new CatalogoImportacion
        {
            Catalogo = nombre,
            Fuente = request.Fuente,
            VersionFuente = request.VersionFuente,
            FilasNuevas = nuevos,
            FilasModificadas = modificados,
            FilasInactivas = inactivos,
            EjecutadoPor = ejecutadoPor,
            EjecutadoEn = now,
        });

        await _db.SaveChangesAsync(ct);
    }
}
