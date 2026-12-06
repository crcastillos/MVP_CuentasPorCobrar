using System.Text;
using FluentValidation;
using FluentValidation.Results;
using Microsoft.EntityFrameworkCore;
using TributoSV.Application.Common.Interfaces;
using TributoSV.Domain.Entities;
using TributoSV.Domain.Exceptions;

namespace TributoSV.Application.Catalogos;

public sealed record CatalogoMaestroDto(string Codigo, string Titulo, string Descripcion, bool Territorial);
public sealed record EncabezadoCatalogoRequest(string Titulo, string Descripcion);
public sealed record AltaCatalogoRequest(string Codigo, string Nombre, string? Departamento);
public sealed record MarkdownCatalogoRequest(string Archivo, string Contenido, Dictionary<int, string>? Departamentos);
public sealed record FilaCatalogoPreview(int Linea, string Codigo, string Nombre, string? Departamento, string Estado);
public sealed record ImportacionCatalogoPreview(IReadOnlyList<FilaCatalogoPreview> Filas, int Omitidas);
public sealed record ImportacionCatalogoResultado(int Nuevos, int Actualizados, int SinCambios, int Omitidos);
public sealed record DetalleCatalogoMaestro(IReadOnlyList<CatalogoItemDto> Registros, IReadOnlyList<CatalogoItemDto> Departamentos);

public sealed class CatalogosMaestrosService(IAppDbContext db)
{
    public async Task<IReadOnlyList<CatalogoMaestroDto>> ListarAsync(CancellationToken ct)
    {
        var catalogos = await db.CatalogosMaestros.AsNoTracking().OrderBy(x => x.Codigo).ToListAsync(ct);
        return catalogos.Select(Dto).ToList();
    }

    public async Task<DetalleCatalogoMaestro> DetalleAsync(string catalogo, CancellationToken ct)
    {
        var registros = await ObtenerRegistrosAsync(catalogo, false, ct);
        var departamentos = Territorial(catalogo) ? await DepartamentosAsync(ct) : [];
        return new DetalleCatalogoMaestro(
            registros.OrderBy(Departamento).ThenBy(x => x.Codigo, StringComparer.Ordinal).Select(Registro).ToList(),
            departamentos);
    }

    public async Task<CatalogoMaestroDto> EditarAsync(string codigo, EncabezadoCatalogoRequest request, CancellationToken ct)
    {
        var titulo = Texto(request.Titulo, 150, "El título");
        var descripcion = Texto(request.Descripcion, 500, "La descripción");
        var catalogo = await db.CatalogosMaestros.SingleOrDefaultAsync(x => x.Codigo == codigo, ct)
            ?? throw Desconocido(codigo);
        catalogo.Titulo = titulo;
        catalogo.Descripcion = descripcion;
        await db.SaveChangesAsync(ct);
        return Dto(catalogo);
    }

    public async Task<CatalogoItemDto> CrearAsync(string catalogo, AltaCatalogoRequest request, CancellationToken ct)
    {
        var codigo = request.Codigo.Trim();
        if (!CatalogoMarkdown.CodigoValido(codigo))
            throw Invalido("El código debe contener de 1 a 20 letras o números.");

        var nombre = Texto(request.Nombre, 250, "El valor");
        var departamento = request.Departamento?.Trim();
        await using var transaccion = await db.IniciarTransaccionAsync(ct);
        await db.BloquearCatalogoMaestroAsync(catalogo, ct);
        var registros = await ObtenerRegistrosAsync(catalogo, false, ct);
        if (Territorial(catalogo))
        {
            var departamentos = await DepartamentosAsync(ct);
            if (!departamentos.Any(x => x.Codigo == departamento))
                throw Invalido("Selecciona un departamento válido.");
        }
        else if (!string.IsNullOrEmpty(departamento))
            throw Invalido("Este catálogo no admite un departamento.");

        if (registros.Any(x => x.Codigo == codigo && Departamento(x) == (Territorial(catalogo) ? departamento : null)))
            throw new ConflictException("Ya existe un registro con ese código en el catálogo o departamento seleccionado.");

        var nuevo = Agregar(catalogo, codigo, nombre, departamento, "Formulario web", DateTime.UtcNow);
        await db.SaveChangesAsync(ct);
        await transaccion.CommitAsync(ct);
        return Registro(nuevo);
    }

    public async Task<ImportacionCatalogoPreview> PrevisualizarAsync(string catalogo, MarkdownCatalogoRequest request, CancellationToken ct)
    {
        var datos = LeerArchivo(catalogo, request);
        var registros = await ObtenerRegistrosAsync(catalogo, false, ct);
        return await PrepararAsync(catalogo, datos, request.Departamentos, registros, ct);
    }

    public async Task<ImportacionCatalogoResultado> ImportarAsync(
        string catalogo, MarkdownCatalogoRequest request, string usuario, CancellationToken ct)
    {
        var datos = LeerArchivo(catalogo, request);
        await using var transaccion = await db.IniciarTransaccionAsync(ct);
        await db.BloquearCatalogoMaestroAsync(catalogo, ct);
        var registros = await ObtenerRegistrosAsync(catalogo, true, ct);
        var vista = await PrepararAsync(catalogo, datos, request.Departamentos, registros, ct);
        if (vista.Filas.FirstOrDefault(x => x.Estado == "pendiente") is { } pendiente)
            throw CatalogoMarkdown.Error(pendiente.Linea, "Selecciona el departamento antes de confirmar.");

        var porClave = registros.ToDictionary(x => (Departamento(x), x.Codigo));
        var ahora = DateTime.UtcNow;
        var fuente = request.Archivo.Trim();
        var nuevos = 0;
        var actualizados = 0;
        foreach (var fila in vista.Filas)
        {
            if (fila.Estado == "nuevo")
            {
                Agregar(catalogo, fila.Codigo, fila.Nombre, fila.Departamento, fuente, ahora);
                nuevos++;
            }
            else if (fila.Estado == "actualizar")
            {
                var existente = porClave[(fila.Departamento, fila.Codigo)];
                existente.Nombre = fila.Nombre;
                existente.Fuente = fuente;
                existente.VersionFuente = null;
                existente.UpdatedAt = ahora;
                actualizados++;
            }
        }

        if (nuevos + actualizados > 0)
        {
            db.CatalogoImportaciones.Add(new CatalogoImportacion
            {
                Catalogo = catalogo,
                Fuente = fuente,
                FilasNuevas = nuevos,
                FilasModificadas = actualizados,
                EjecutadoPor = usuario,
                EjecutadoEn = ahora,
            });
            await db.SaveChangesAsync(ct);
        }

        await transaccion.CommitAsync(ct);
        return new ImportacionCatalogoResultado(nuevos, actualizados, vista.Filas.Count - nuevos - actualizados, vista.Omitidas);
    }

    private async Task<ImportacionCatalogoPreview> PrepararAsync(
        string catalogo, (List<CatalogoMarkdown.FilaMarkdown> Filas, int Omitidas) datos,
        Dictionary<int, string>? seleccion, List<ICatalogo> registros, CancellationToken ct)
    {
        var territorial = Territorial(catalogo);
        var departamentos = territorial ? await DepartamentosAsync(ct) : [];
        var disponibles = departamentos.Select(x => x.Codigo).ToHashSet(StringComparer.Ordinal);
        var porCodigo = registros.ToLookup(x => x.Codigo, StringComparer.Ordinal);
        var claves = new Dictionary<(string?, string), int>();
        var filas = new List<FilaCatalogoPreview>(datos.Filas.Count);

        foreach (var fila in datos.Filas)
        {
            var candidatos = porCodigo[fila.Codigo];
            string? departamento = null;
            if (territorial)
            {
                if (seleccion?.TryGetValue(fila.Linea, out var elegido) == true)
                {
                    if (elegido is null || !disponibles.Contains(elegido))
                        throw CatalogoMarkdown.Error(fila.Linea, "Selecciona un departamento válido.");
                    departamento = elegido;
                }
                else
                {
                    var coincidencias = candidatos
                        .Where(x => x.Nombre.Equals(fila.Nombre, StringComparison.OrdinalIgnoreCase))
                        .Take(2).ToArray();
                    if (coincidencias.Length == 1 && Departamento(coincidencias[0]) is { } inferido && disponibles.Contains(inferido))
                        departamento = inferido;
                }
            }

            if (territorial && departamento is null)
            {
                filas.Add(new(fila.Linea, fila.Codigo, fila.Nombre, null, "pendiente"));
                continue;
            }

            if (!claves.TryAdd((departamento, fila.Codigo), fila.Linea))
                throw CatalogoMarkdown.Error(fila.Linea, $"El código ya aparece en la línea {claves[(departamento, fila.Codigo)]} para la misma clave.");

            var existente = candidatos.FirstOrDefault(x => Departamento(x) == departamento);
            var estado = existente is null ? "nuevo" : existente.Nombre == fila.Nombre ? "sinCambios" : "actualizar";
            filas.Add(new(fila.Linea, fila.Codigo, fila.Nombre, departamento, estado));
        }

        return new ImportacionCatalogoPreview(filas, datos.Omitidas);
    }

    private static (List<CatalogoMarkdown.FilaMarkdown> Filas, int Omitidas) LeerArchivo(string catalogo, MarkdownCatalogoRequest request)
    {
        var archivo = Texto(request.Archivo, 250, "El nombre del archivo");
        if (!archivo.EndsWith(".md", StringComparison.OrdinalIgnoreCase) || archivo.IndexOfAny(['/', '\\']) >= 0)
            throw Invalido("Selecciona un archivo Markdown (.md).");
        if (Encoding.UTF8.GetByteCount(request.Contenido) > CatalogoMarkdown.MaximoBytes)
            throw Invalido("El archivo Markdown debe pesar como máximo 512 KB.");
        return CatalogoMarkdown.Leer(catalogo, request.Contenido);
    }

    private async Task<List<ICatalogo>> ObtenerRegistrosAsync(string catalogo, bool tracking, CancellationToken ct)
    {
        async Task<List<ICatalogo>> Leer<T>(DbSet<T> set) where T : class, ICatalogo
            => [.. await (tracking ? set.AsQueryable() : set.AsNoTracking()).ToListAsync(ct)];

        return catalogo switch
        {
            "CAT008" => await Leer(db.Distritos),
            "CAT011" => await Leer(db.TiposItem),
            "CAT012" => await Leer(db.Departamentos),
            "CAT013" => await Leer(db.Municipios),
            "CAT014" => await Leer(db.UnidadesMedida),
            "CAT015" => await Leer(db.Tributos),
            "CAT019" => await Leer(db.ActividadesEconomicas),
            "CAT020" => await Leer(db.Paises),
            "CAT022" => await Leer(db.TiposDocumentoIdentificacion),
            "CAT029" => await Leer(db.TiposPersona),
            "CAT032" => await Leer(db.DomiciliosFiscales),
            _ => throw Desconocido(catalogo),
        };
    }

    private ICatalogo Agregar(string catalogo, string codigo, string nombre, string? departamento, string fuente, DateTime ahora)
    {
        T AgregarA<T>(DbSet<T> set) where T : class, ICatalogo, new()
        {
            var item = new T
            {
                Codigo = codigo, Nombre = nombre, Activo = true, Fuente = fuente, CreatedAt = ahora, UpdatedAt = ahora,
            };
            if (item is ICatalogoTerritorial territorial) territorial.Departamento = departamento!;
            set.Add(item);
            return item;
        }

        return catalogo switch
        {
            "CAT008" => AgregarA(db.Distritos),
            "CAT011" => AgregarA(db.TiposItem),
            "CAT012" => AgregarA(db.Departamentos),
            "CAT013" => AgregarA(db.Municipios),
            "CAT014" => AgregarA(db.UnidadesMedida),
            "CAT015" => AgregarA(db.Tributos),
            "CAT019" => AgregarA(db.ActividadesEconomicas),
            "CAT020" => AgregarA(db.Paises),
            "CAT022" => AgregarA(db.TiposDocumentoIdentificacion),
            "CAT029" => AgregarA(db.TiposPersona),
            "CAT032" => AgregarA(db.DomiciliosFiscales),
            _ => throw Desconocido(catalogo),
        };
    }

    private Task<List<CatalogoItemDto>> DepartamentosAsync(CancellationToken ct)
        => db.Departamentos.AsNoTracking().OrderBy(x => x.Codigo)
            .Select(x => new CatalogoItemDto(x.Codigo, x.Nombre, x.Activo, null)).ToListAsync(ct);

    private static bool Territorial(string codigo) => codigo is "CAT008" or "CAT013";
    private static string? Departamento(ICatalogo item) => (item as ICatalogoTerritorial)?.Departamento;
    private static CatalogoItemDto Registro(ICatalogo item) => new(item.Codigo, item.Nombre, item.Activo, Departamento(item));
    private static CatalogoMaestroDto Dto(CatalogoMaestro item) => new(item.Codigo, item.Titulo, item.Descripcion, Territorial(item.Codigo));
    private static NotFoundException Desconocido(string codigo) => new($"El catálogo '{codigo}' no existe.");
    private static ValidationException Invalido(string detalle) => new([new ValidationFailure("catalogo", detalle)]);

    private static string Texto(string valor, int maximo, string etiqueta)
    {
        var texto = valor.Trim();
        if (texto.Length == 0 || texto.Length > maximo || texto.Any(char.IsControl))
            throw Invalido($"{etiqueta} debe contener de 1 a {maximo} caracteres válidos.");
        return texto;
    }
}
