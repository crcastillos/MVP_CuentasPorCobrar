using System.ComponentModel.DataAnnotations;
using System.Text.Json;
using FluentValidation.Results;
using Microsoft.EntityFrameworkCore;
using TributoSV.Application.Common.Interfaces;
using TributoSV.Application.Documents;
using TributoSV.Domain.Entities;
using TributoSV.Domain.Exceptions;

namespace TributoSV.Application.Clientes;

public sealed record DatosCliente(
    string? Nombre, string? NombreComercial, string? TipoDocumento, string? NumeroDocumento, string? Nrc,
    string? Actividad, string? Pais, string? TipoPersona, string? DomicilioFiscal,
    string? Departamento, string? Municipio, string? Distrito, string? Complemento, string? Telefono, string? Correo);
public sealed record ClienteDto(long Id, bool Activo, DatosCliente Datos);
public sealed record GuardarClienteRequest(DatosCliente Datos, long? DocumentoId);
public sealed record CoincidenciaCliente(long Id, string Nombre, bool Activo, bool Identificacion, bool Nrc);
public sealed record ClienteVentaDto(string TipoDte, DatosCliente Datos, IReadOnlyList<CoincidenciaCliente> Coincidencias, bool Existe);
public sealed record EstadoClienteRequest(bool Activo);
public sealed record ConsultarClientesVentasRequest(long[] Ids);

public sealed class ClientesService(IAppDbContext db)
{
    public async Task<PagedResult<ClienteDto>> ListarAsync(string? buscar, bool? activo, int pagina, int tamano, CancellationToken ct)
    {
        pagina = Math.Clamp(pagina, 1, 1_000_000);
        tamano = tamano is 10 or 20 or 50 ? tamano : 20;
        var query = db.ClientesDeCartera().AsNoTracking();
        if (activo is { } estado) query = query.Where(c => c.Activo == estado);
        if (!string.IsNullOrWhiteSpace(buscar))
        {
            var texto = buscar.Trim();
            var patron = texto.ToLowerInvariant();
            var id = Normalizar(texto);
            query = query.Where(c => c.Nombre.ToLower().Contains(patron) ||
                c.NombreComercial != null && c.NombreComercial.ToLower().Contains(patron) ||
                id.Length > 0 && (c.IdentificacionNormalizada.Contains(id) ||
                    c.NrcNormalizado != null && c.NrcNormalizado.Contains(id)));
        }
        var total = await query.CountAsync(ct);
        pagina = Math.Min(pagina, Math.Max(1, (total + tamano - 1) / tamano));
        var items = await query.OrderBy(x => x.Nombre).ThenBy(x => x.Id)
            .Skip((pagina - 1) * tamano).Take(tamano).ToListAsync(ct);
        return new(items.Select(Dto).ToList(), total, pagina, tamano);
    }

    /// <summary>
    /// Saldo abierto de las ventas de la cartera cuyo receptor corresponde a la ficha: mismo número de documento
    /// (NIT o DUI homologado, u otro documento del mismo tipo) o mismo NRC en crédito fiscal.
    /// </summary>
    public async Task<CarteraClienteDto> CarteraAsync(long id, string usuario, CancellationToken ct)
    {
        var c = await ObtenerAsync(id, ct);
        var tipo = c.TipoDocumento;
        var numero = c.IdentificacionNormalizada;
        var nit = tipo is "36" or "13" ? numero : null;
        var nrc = c.NrcNormalizado;
        var documentos = db.DocumentosDeCartera(usuario).AsNoTracking().Where(d =>
            nit != null && d.Receptor.Nit != null && d.Receptor.Nit.Replace("-", "").Replace(" ", "") == nit ||
            d.Receptor.TipoDocumento == tipo && d.Receptor.NumDocumento != null &&
                d.Receptor.NumDocumento.Replace("-", "").Replace(" ", "").ToUpper() == numero ||
            nrc != null && d.TipoDte == "03" && d.Receptor.Nrc != null &&
                d.Receptor.Nrc.Replace("-", "").Replace(" ", "") == nrc);
        var corte = SaldosCartera.FechaCorte();
        var grupos = await SaldosCartera.AgruparAsync(SaldosCartera.Filas(documentos, db), corte, ct);
        return new(corte, SaldosCartera.Totales(grupos));
    }

    public async Task<ClienteVentaDto> VentaAsync(long id, string usuario, CancellationToken ct)
    {
        var documento = await ObtenerVentaAsync(id, usuario, ct);
        return await RevisarAsync(DatosDesdeJson(documento.JsonOriginal ?? documento.VentaPresupuesto?.ContenidoPendiente), documento.TipoDte, ct);
    }

    public async Task<IReadOnlyList<long>> VentasSinClienteAsync(long[] ids, string usuario, CancellationToken ct)
    {
        if (ids.Length > 51) throw Error("ids", "Consulta hasta 51 documentos por solicitud.");
        var ventas = await db.DocumentosDeCartera(usuario).AsNoTracking()
            .Where(d => ids.Contains(d.Id) && (d.TipoDte == "01" || d.TipoDte == "03"))
            .Select(d => new { d.Id, d.TipoDte, JsonOriginal = d.JsonOriginal ?? (d.VentaPresupuesto != null ? d.VentaPresupuesto.ContenidoPendiente : null) }).ToListAsync(ct);
        var identidades = ventas.Select(v => new { v.Id, v.TipoDte, Clave = IdentidadVenta(DatosDesdeJson(v.JsonOriginal), v.TipoDte) }).ToList();
        var numeros = identidades.Select(x => x.Clave.Numero).Where(n => n != "").Distinct().ToArray();
        var registrados = await db.ClientesDeCartera().AsNoTracking().Where(c => numeros.Contains(c.IdentificacionNormalizada))
            .Select(c => new { c.TipoDocumento, c.IdentificacionNormalizada, c.NrcNormalizado }).ToListAsync(ct);
        var porIdentidad = registrados.ToLookup(c => (c.TipoDocumento, c.IdentificacionNormalizada));
        return identidades.Where(v => v.Clave.Tipo is not { } tipo ||
            !porIdentidad[(tipo, v.Clave.Numero)].Any(c => v.TipoDte == "01" ||
                v.Clave.Nrc is { Length: > 0 } nrc && c.NrcNormalizado == nrc))
            .Select(v => v.Id).ToList();
    }

    private static DatosCliente DatosDesdeJson(string? contenido)
    {
        if (contenido is null) throw new ConflictException("No hay contenido fiscal disponible para revisar el cliente.");
        using var json = JsonDocument.Parse(contenido);
        var r = Campo(json.RootElement, "receptor");
        var dir = Campo(r, "direccion");
        var nit = Texto(r, "nit");
        return new DatosCliente(Texto(r, "nombre"), Texto(r, "nombreComercial"),
            nit is not null ? "36" : Texto(r, "tipoDocumento"), nit ?? Texto(r, "numDocumento"), Texto(r, "nrc"),
            Texto(r, "codActividad"), null, null, null, Texto(dir, "departamento"), Texto(dir, "municipio"),
            Texto(dir, "distrito"), Texto(dir, "complemento"), Texto(r, "telefono"), Texto(r, "correo"));
    }

    public async Task<ClienteVentaDto> RevisarVentaAsync(long id, string usuario, DatosCliente datos, CancellationToken ct)
    {
        var venta = await ObtenerVentaAsync(id, usuario, ct);
        return await RevisarAsync(datos, venta.TipoDte, ct);
    }

    public async Task<ClienteDto> GuardarAsync(long? id, GuardarClienteRequest request, string usuario, CancellationToken ct)
    {
        var tipoDte = request.DocumentoId is { } venta ? (await ObtenerVentaAsync(venta, usuario, ct)).TipoDte : null;
        if (id.HasValue && tipoDte is not null) throw Error("documentoId", "La venta solo se usa para proponer una ficha nueva.");
        var anterior = id.HasValue ? await ObtenerAsync(id.Value, ct) : null;
        var d = Validar(request.Datos, tipoDte);
        await ValidarCatalogosAsync(d, anterior, ct);

        var identificacion = Normalizar(d.NumeroDocumento);
        var nrc = d.Nrc is null ? null : Normalizar(d.Nrc);
        var coincidencias = await CoincidenciasAsync(d.TipoDocumento, identificacion, nrc, id, ct);
        if (coincidencias.Count > 0)
            throw new ConflictException("Ya existe una ficha con esa identificación o NRC. Revisa el cliente existente antes de guardar.");

        var ahora = DateTime.UtcNow;
        var c = anterior ?? new Cliente { EmpresaId = db.EmpresaCarteraId, CreadoPor = usuario, CreatedAt = ahora };
        c.Nombre = d.Nombre!;
        c.NombreComercial = d.NombreComercial;
        c.TipoDocumento = d.TipoDocumento!;
        c.NumeroDocumento = d.NumeroDocumento!;
        c.IdentificacionNormalizada = identificacion;
        c.Nrc = d.Nrc;
        c.NrcNormalizado = nrc;
        c.Actividad = d.Actividad;
        c.Pais = d.Pais;
        c.TipoPersona = d.TipoPersona;
        c.DomicilioFiscal = d.DomicilioFiscal;
        c.Departamento = d.Departamento;
        c.Municipio = d.Municipio;
        c.Distrito = d.Distrito;
        c.Complemento = d.Complemento;
        c.Telefono = d.Telefono;
        c.Correo = d.Correo;
        c.ActualizadoPor = usuario;
        c.UpdatedAt = ahora;
        if (anterior is null) db.Clientes.Add(c);
        try { await db.SaveChangesAsync(ct); }
        catch (DbUpdateException e) when (e.InnerException?.GetType().GetProperty("SqlState")?.GetValue(e.InnerException) is "23505")
        {
            throw new ConflictException("El NIT, DUI, otro documento o NRC ya está registrado. Actualiza las coincidencias.");
        }
        return Dto(c);
    }

    public async Task<ClienteDto> EstadoAsync(long id, bool activo, string usuario, CancellationToken ct)
    {
        var c = await ObtenerAsync(id, ct);
        if (c.Activo == activo) return Dto(c);
        c.Activo = activo;
        c.ActualizadoPor = usuario;
        c.UpdatedAt = DateTime.UtcNow;
        db.AuditoriasEstadoCliente.Add(new() { ClienteId = id, Activo = activo, UsuarioId = usuario, Fecha = c.UpdatedAt });
        await db.SaveChangesAsync(ct);
        return Dto(c);
    }

    private async Task<ClienteVentaDto> RevisarAsync(DatosCliente d, string tipoDte, CancellationToken ct)
    {
        var (tipo, id, nrc) = IdentidadVenta(d, tipoDte);
        var coincidencias = await CoincidenciasAsync(tipo, id, nrc, null, ct);
        return new(tipoDte, d, coincidencias, coincidencias.Any(c => c.Identificacion && (tipoDte == "01" || c.Nrc)));
    }

    private static (string? Tipo, string Numero, string? Nrc) IdentidadVenta(DatosCliente d, string tipoDte)
        => (tipoDte == "01" && d.TipoDocumento is not ("13" or "36") ? null : d.TipoDocumento,
            Normalizar(d.NumeroDocumento), tipoDte == "03" && !string.IsNullOrWhiteSpace(d.Nrc) ? Normalizar(d.Nrc) : null);

    private async Task<List<CoincidenciaCliente>> CoincidenciasAsync(string? tipo, string id, string? nrc, long? excluir, CancellationToken ct)
    {
        var items = await db.ClientesDeCartera().AsNoTracking().Where(c => c.Id != excluir &&
            (tipo != null && id != "" && c.TipoDocumento == tipo && c.IdentificacionNormalizada == id ||
             nrc != null && nrc != "" && c.NrcNormalizado == nrc)).OrderBy(c => c.Id).ToListAsync(ct);
        return items.Select(c => new CoincidenciaCliente(c.Id, c.Nombre, c.Activo,
            c.TipoDocumento == tipo && c.IdentificacionNormalizada == id, nrc != null && c.NrcNormalizado == nrc)).ToList();
    }

    private async Task<Documento> ObtenerVentaAsync(long id, string usuario, CancellationToken ct)
        => await db.DocumentosDeCartera(usuario).AsNoTracking().Include(d => d.VentaPresupuesto).SingleOrDefaultAsync(d => d.Id == id &&
            (d.TipoDte == "01" || d.TipoDte == "03"), ct) ?? throw new NotFoundException("No se encontró la venta.");

    private async Task<Cliente> ObtenerAsync(long id, CancellationToken ct)
        => await db.ClientesDeCartera().SingleOrDefaultAsync(c => c.Id == id, ct) ?? throw new NotFoundException("No se encontró el cliente.");

    private static DatosCliente Validar(DatosCliente d, string? tipoDte)
    {
        d = new DatosCliente(Limpiar(d.Nombre, 250, "nombre"), Limpiar(d.NombreComercial, 150, "nombreComercial"),
            Limpiar(d.TipoDocumento, 20, "tipoDocumento"), Limpiar(d.NumeroDocumento, 20, "numeroDocumento"), Limpiar(d.Nrc, 8, "nrc"),
            Limpiar(d.Actividad, 20, "actividad"), Limpiar(d.Pais, 20, "pais"), Limpiar(d.TipoPersona, 20, "tipoPersona"),
            Limpiar(d.DomicilioFiscal, 20, "domicilioFiscal"), Limpiar(d.Departamento, 20, "departamento"),
            Limpiar(d.Municipio, 20, "municipio"), Limpiar(d.Distrito, 20, "distrito"), Limpiar(d.Complemento, 200, "complemento"),
            Limpiar(d.Telefono, 30, "telefono"), Limpiar(d.Correo, 100, "correo"));
        if (d.Nombre is null) throw Error("nombre", "Ingresa el nombre o razón social.");
        if (d.TipoDocumento is null) throw Error("tipoDocumento", "Selecciona el tipo de documento.");
        if (tipoDte == "01" && d.TipoDocumento is not ("13" or "36"))
            throw Error("tipoDocumento", "Para el alta desde DTE 01 se requiere NIT o DUI.");
        if (tipoDte == "03" && d.TipoDocumento != "36")
            throw Error("tipoDocumento", "Para el alta desde DTE 03 se requiere NIT.");
        var numero = Normalizar(d.NumeroDocumento);
        if (numero.Length == 0 || d.NumeroDocumento!.Any(ch => !char.IsAsciiLetterOrDigit(ch) && ch is not ('-' or ' ')))
            throw Error("numeroDocumento", "Ingresa un número de documento válido.");
        if ((d.TipoDocumento == "13" && numero.Length != 9) ||
            (d.TipoDocumento == "36" && numero.Length is not (9 or 14)) ||
            (d.TipoDocumento is "13" or "36" && !numero.All(char.IsAsciiDigit)))
            throw Error("numeroDocumento", "El DUI debe tener 9 dígitos y el NIT debe tener 9 o 14 dígitos.");
        if (tipoDte == "03" && d.Nrc is null) throw Error("nrc", "El NRC es obligatorio para el alta desde un DTE 03.");
        if (d.Nrc is not null && (Normalizar(d.Nrc).Length < 2 || !d.Nrc.All(c => char.IsAsciiDigit(c) || c == '-')))
            throw Error("nrc", "Ingresa un NRC válido de 2 a 8 caracteres.");
        if (d.Telefono is { Length: < 8 }) throw Error("telefono", "El teléfono debe tener al menos 8 caracteres.");
        if (d.Correo is not null && !new EmailAddressAttribute().IsValid(d.Correo))
            throw Error("correo", "Ingresa un correo electrónico válido.");
        return d;
    }

    private async Task ValidarCatalogosAsync(DatosCliente d, Cliente? previo, CancellationToken ct)
    {
        await CatalogoAsync(db.TiposDocumentoIdentificacion, d.TipoDocumento, previo?.TipoDocumento, "tipoDocumento", ct);
        await CatalogoAsync(db.ActividadesEconomicas, d.Actividad, previo?.Actividad, "actividad", ct);
        await CatalogoAsync(db.Paises, d.Pais, previo?.Pais, "pais", ct);
        await CatalogoAsync(db.TiposPersona, d.TipoPersona, previo?.TipoPersona, "tipoPersona", ct);
        await CatalogoAsync(db.DomiciliosFiscales, d.DomicilioFiscal, previo?.DomicilioFiscal, "domicilioFiscal", ct);
        await CatalogoAsync(db.Departamentos, d.Departamento, previo?.Departamento, "departamento", ct);

        if (d.Pais is not (null or "SV") && (d.Departamento is not (null or "00") || d.Municipio is not (null or "00") || d.Distrito is not (null or "00")))
            throw Error("departamento", "La dirección de un país extranjero no admite una ubicación nacional.");
        if (d.Municipio is not null && !await db.Municipios.AnyAsync(x => x.Departamento == d.Departamento && x.Codigo == d.Municipio &&
            (x.Activo || previo != null && previo.Departamento == d.Departamento && previo.Municipio == d.Municipio), ct))
            throw Error("municipio", "Selecciona un municipio del departamento indicado.");
        if (d.Distrito is not null && (!TerritorioClientes.Pertenece(d.Departamento, d.Municipio, d.Distrito) ||
            !await db.Distritos.AnyAsync(x => x.Departamento == d.Departamento && x.Codigo == d.Distrito &&
            (x.Activo || previo != null && previo.Departamento == d.Departamento && previo.Distrito == d.Distrito), ct)))
            throw Error("distrito", "Selecciona un distrito que pertenezca al municipio indicado.");
    }

    private static async Task CatalogoAsync<T>(DbSet<T> set, string? codigo, string? anterior, string campo, CancellationToken ct) where T : class, ICatalogo
    {
        if (codigo is not null && !await set.AnyAsync(x => x.Codigo == codigo && (x.Activo || x.Codigo == anterior), ct))
            throw Error(campo, "Selecciona un valor disponible en el catálogo.");
    }

    private static ClienteDto Dto(Cliente c) => new(c.Id, c.Activo, new(c.Nombre, c.NombreComercial, c.TipoDocumento,
        c.NumeroDocumento, c.Nrc, c.Actividad, c.Pais, c.TipoPersona, c.DomicilioFiscal, c.Departamento, c.Municipio,
        c.Distrito, c.Complemento, c.Telefono, c.Correo));
    private static string Normalizar(string? s) => new string((s ?? "").Where(char.IsAsciiLetterOrDigit).ToArray()).ToUpperInvariant();
    private static JsonElement Campo(JsonElement j, string campo) => j.ValueKind == JsonValueKind.Object && j.TryGetProperty(campo, out var v) ? v : default;
    private static string? Texto(JsonElement j, string campo) => Campo(j, campo) is { ValueKind: JsonValueKind.String } valor ? valor.GetString() : null;
    private static string? Limpiar(string? valor, int maximo, string campo)
    {
        var texto = valor?.Trim();
        if (string.IsNullOrEmpty(texto)) return null;
        if (texto.Length > maximo || texto.Any(char.IsControl)) throw Error(campo, $"El campo {campo} admite hasta {maximo} caracteres.");
        return texto;
    }
    private static FluentValidation.ValidationException Error(string campo, string mensaje) => new([new ValidationFailure(campo, mensaje)]);
}
