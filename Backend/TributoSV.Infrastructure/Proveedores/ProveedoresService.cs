using System.Net.Mail;
using System.Linq.Expressions;
using System.Text.Json.Serialization;
using FluentValidation;
using FluentValidation.Results;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using TributoSV.Application.Clientes;
using TributoSV.Domain.Entities;
using TributoSV.Domain.Exceptions;
using TributoSV.Infrastructure.Persistence;
using TributoSV.Infrastructure.Persistence.Configurations;

namespace TributoSV.Infrastructure.Proveedores;

public sealed record AltaProveedorRequest(string? TipoPersona, string? Nombre, string? NombreComercial,
    string? Nit, string? Dui, string? Nrc, string? Actividad, string? Departamento, string? Municipio,
    string? Distrito, string? Complemento, string? Telefono, string? Correo,
    string? PaisCodigo = null, string? NombreLegal = null, string? IdentificacionExtranjera = null);

public sealed record FichaProveedor(string? Nombre, string? NombreComercial, string? Actividad, string? Departamento,
    string? Municipio, string? Distrito, string? Complemento, string? Telefono, string? Correo);
public sealed record EditarProveedorRequest(FichaProveedor Ficha, [property: JsonRequired] long Revision);
public sealed record EstadoProveedorRequest([property: JsonRequired] bool Activo, [property: JsonRequired] long Revision);
public sealed record ProveedorDto(long Id, string? TipoPersona, string Nombre, string? Nit, string? Dui, string? Nrc,
    string? NombreComercial, bool Activo, long Revision, string? PaisCodigo, string? IdentificacionExtranjera);
public sealed record ProveedorDetalleDto(ProveedorDto Proveedor, FichaProveedor Ficha,
    string? ActividadNombre, string? DepartamentoNombre, string? MunicipioNombre, string? DistritoNombre);
public sealed record PaginaProveedores(IReadOnlyList<ProveedorDto> Items, int Total, int Page, int PageSize);

public sealed class ProveedoresService(AppDbContext db)
{
    private static readonly Expression<Func<Proveedor, ProveedorDto>> Resumen = p =>
        new(p.Id, p.TipoPersona, p.Nombre, p.Nit, p.Dui, p.Nrc, p.NombreComercial, p.Activo, p.Revision,
            p.PaisCodigo, p.IdentificacionExtranjera);
    private static readonly Func<Proveedor, ProveedorDto> MapearResumen = Resumen.Compile();

    private IQueryable<Proveedor> EnEmpresa(long empresaId) => db.Proveedores.Where(p => p.EmpresaId == empresaId);

    public static string? IdentificadorFiscal(string? valor, string campo = "nit")
    {
        var numero = Documento(valor, campo, 9, 14);
        if (numero is not null && numero.Length is not (9 or 14))
            throw Error(campo, "El identificador fiscal debe tener 9 o 14 dígitos.");
        return numero;
    }

    public static string? NormalizarNrc(string? valor, string campo = "nrc") => Documento(valor, campo, 2, 8);

    public async Task<ProveedorDto?> ResolverDesdeDteAsync(long empresaId, string identificador, string nrc, CancellationToken ct)
    {
        var candidatos = await EnEmpresa(empresaId).AsNoTracking().Where(p =>
            p.Nit == identificador || p.Dui == identificador || p.Nrc == nrc).ToListAsync(ct);
        if (candidatos.Count == 0) return null;
        var candidato = candidatos[0];
        if (candidatos.Count != 1 || candidato.Nrc != nrc ||
            (candidato.Nit != identificador && candidato.Dui != identificador))
            throw new ConflictException("Los identificadores fiscales requieren revisión. No se guardó una ficha.",
                "PROVEEDOR_IDENTIFICACION_EN_REVISION");
        return MapearResumen(candidato);
    }

    public async Task<PaginaProveedores> ListarAsync(long empresaId, string? buscar, bool? activo, int pagina, int tamano, CancellationToken ct)
    {
        if (tamano is not (10 or 20 or 25 or 50)) tamano = 25;
        pagina = Math.Clamp(pagina, 1, 100_000);
        var consulta = EnEmpresa(empresaId).AsNoTracking();
        if (activo.HasValue) consulta = consulta.Where(x => x.Activo == activo.Value);
        if (!string.IsNullOrWhiteSpace(buscar))
        {
            var termino = buscar.Trim().ToLowerInvariant();
            var identificador = termino.Replace("-", "").Replace(" ", "");
            consulta = consulta.Where(x => x.Nombre.ToLower().Contains(termino) ||
                (x.IdentificacionExtranjera != null && x.IdentificacionExtranjera.ToLower().Contains(termino)) ||
                (x.NombreComercial != null && x.NombreComercial.ToLower().Contains(termino)) || identificador != "" &&
                ((x.Nit != null && x.Nit.Contains(identificador)) ||
                 (x.Dui != null && x.Dui.Contains(identificador)) || (x.Nrc != null && x.Nrc.Contains(identificador))));
        }
        var total = await consulta.CountAsync(ct);
        pagina = Math.Min(pagina, Math.Max(1, (int)Math.Ceiling(total / (double)tamano)));
        var filas = await consulta.OrderBy(x => x.Nombre).ThenBy(x => x.Id).Skip((pagina - 1) * tamano).Take(tamano)
            .Select(Resumen).ToListAsync(ct);
        return new(filas, total, pagina, tamano);
    }

    public Task<ProveedorDetalleDto?> ConsultarAsync(long empresaId, long id, CancellationToken ct) =>
        EnEmpresa(empresaId).AsNoTracking().Where(p => p.Id == id).Select(p => new ProveedorDetalleDto(
            new(p.Id, p.TipoPersona, p.Nombre, p.Nit, p.Dui, p.Nrc, p.NombreComercial, p.Activo, p.Revision,
                p.PaisCodigo, p.IdentificacionExtranjera),
            new(p.Nombre, p.NombreComercial, p.Actividad, p.Departamento, p.Municipio, p.Distrito,
                p.Complemento, p.Telefono, p.Correo),
            db.ActividadesEconomicas.Where(x => x.Codigo == p.Actividad).Select(x => x.Nombre).FirstOrDefault(),
            db.Departamentos.Where(x => x.Codigo == p.Departamento).Select(x => x.Nombre).FirstOrDefault(),
            db.Municipios.Where(x => x.Departamento == p.Departamento && x.Codigo == p.Municipio).Select(x => x.Nombre).FirstOrDefault(),
            db.Distritos.Where(x => x.Departamento == p.Departamento && x.Codigo == p.Distrito).Select(x => x.Nombre).FirstOrDefault()))
        .SingleOrDefaultAsync(ct);

    public async Task<ProveedorDto?> EditarAsync(long empresaId, long id, EditarProveedorRequest request, CancellationToken ct)
    {
        var p = await EnEmpresa(empresaId).SingleOrDefaultAsync(x => x.Id == id, ct);
        if (p is null) return null;
        VerificarRevision(p, request.Revision);
        if (p.PaisCodigo is not null)
        {
            p.Nombre = Texto(request.Ficha.Nombre, "nombre", "el nombre legal", 250);
            await GuardarCambioAsync(p, ct);
            return MapearResumen(p);
        }
        var ficha = ValidarFicha(request.Ficha);
        await ValidarCatalogosAsync(ficha, ct, p);
        p.Nombre = ficha.Nombre!;
        p.NombreComercial = ficha.NombreComercial;
        p.Actividad = ficha.Actividad!;
        p.Departamento = ficha.Departamento!;
        p.Municipio = ficha.Municipio!;
        p.Distrito = ficha.Distrito!;
        p.Complemento = ficha.Complemento!;
        p.Telefono = ficha.Telefono!;
        p.Correo = ficha.Correo!;
        await GuardarCambioAsync(p, ct);
        return MapearResumen(p);
    }

    public async Task<ProveedorDto?> CambiarEstadoAsync(long empresaId, long id, string operador,
        EstadoProveedorRequest request, CancellationToken ct)
    {
        var p = await EnEmpresa(empresaId).SingleOrDefaultAsync(x => x.Id == id, ct);
        if (p is null) return null;
        if (p.Activo == request.Activo) return MapearResumen(p);
        VerificarRevision(p, request.Revision);
        p.Activo = request.Activo;
        db.Add(new EstadoProveedorAuditoria { ProveedorId = p.Id, Activo = p.Activo, UsuarioId = operador, FechaUtc = DateTime.UtcNow });
        await GuardarCambioAsync(p, ct);
        return MapearResumen(p);
    }

    private static void VerificarRevision(Proveedor p, long revision)
    {
        if (p.Revision != revision) throw FichaModificada();
    }

    private async Task GuardarCambioAsync(Proveedor p, CancellationToken ct)
    {
        p.Revision++;
        try { await db.SaveChangesAsync(ct); }
        catch (DbUpdateConcurrencyException) { throw FichaModificada(); }
    }

    private static ConflictException FichaModificada() =>
        new("La ficha cambió. Vuelve a abrirla para consultar los datos actuales.", "PROVEEDOR_FICHA_MODIFICADA");

    public async Task<ProveedorDto> CrearAsync(long empresaId, string operador, AltaProveedorRequest request, CancellationToken ct)
    {
        if (!string.IsNullOrWhiteSpace(request.PaisCodigo))
            return await CrearExtranjeroAsync(empresaId, operador, request, ct);
        var tipo = request.TipoPersona;
        if (tipo is not (Empresa.Natural or Empresa.Juridica))
            throw Error("tipoPersona", "Selecciona Natural o Jurídica.");

        var nit = Documento(request.Nit, "nit", 9, 14);
        if (nit is not null && nit.Length is not (9 or 14))
            throw Error("nit", "El NIT debe tener 9 o 14 dígitos.");
        var dui = Documento(request.Dui, "dui", 9, 9);
        if (tipo == Empresa.Juridica && dui is not null)
            throw Error("dui", "La persona jurídica se identifica con el NIT de la entidad.");
        if (nit is null && (tipo == Empresa.Juridica || dui is null))
            throw Error("nit", tipo == Empresa.Juridica ? "Ingresa el NIT de la entidad." : "Ingresa el NIT o el DUI.");
        var nrc = Documento(request.Nrc, "nrc", 2, 8) ?? throw Error("nrc", "Ingresa el NRC.");

        var ficha = ValidarFicha(new(request.Nombre, request.NombreComercial, request.Actividad, request.Departamento,
            request.Municipio, request.Distrito, request.Complemento, request.Telefono, request.Correo));
        var proveedor = new Proveedor
        {
            EmpresaId = empresaId, TipoPersona = tipo, Nit = nit, Dui = dui, Nrc = nrc,
            Nombre = ficha.Nombre!, NombreComercial = ficha.NombreComercial, Actividad = ficha.Actividad!,
            Departamento = ficha.Departamento!, Municipio = ficha.Municipio!, Distrito = ficha.Distrito!,
            Complemento = ficha.Complemento!, Telefono = ficha.Telefono!, Correo = ficha.Correo!,
            CreadoPor = operador, CreadoEnUtc = DateTime.UtcNow,
        };

        await using var transaccion = await db.Database.BeginTransactionAsync(ct);
        if (!await db.TiposPersona.AnyAsync(x => x.Codigo == tipo && x.Activo, ct))
            throw Error("tipoPersona", "Selecciona un tipo de persona activo.");
        await ValidarCatalogosAsync(ficha, ct);
        var identificadores = new[] { nit, dui }.OfType<string>().Distinct().Order(StringComparer.Ordinal).ToArray();
        foreach (var valor in identificadores)
            await db.Database.ExecuteSqlInterpolatedAsync(
                $"SELECT pg_advisory_xact_lock(hashtextextended({FormattableString.Invariant($"proveedor:{empresaId}:{valor}")}, 0))", ct);

        var empresa = db.Proveedores.Where(x => x.EmpresaId == empresaId);
        if (await empresa.AnyAsync(x => (x.Nit != null && identificadores.Contains(x.Nit)) ||
                                       (x.Dui != null && identificadores.Contains(x.Dui)), ct))
            throw IdentificacionDuplicada();

        db.Proveedores.Add(proveedor);
        try
        {
            await db.SaveChangesAsync(ct);
            await transaccion.CommitAsync(ct);
        }
        catch (DbUpdateException ex) when (ex.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation } pg)
        {
            switch (pg.ConstraintName)
            {
                case ProveedorConfiguration.NitUnico:
                case ProveedorConfiguration.DuiUnico:
                    throw IdentificacionDuplicada();
                case ProveedorConfiguration.NrcUnico:
                    throw new ConflictException("Ya existe un proveedor con ese NRC en esta empresa.", "PROVEEDOR_NRC_DUPLICADO");
                default:
                    throw;
            }
        }
        return MapearResumen(proveedor);
    }

    private async Task<ProveedorDto> CrearExtranjeroAsync(long empresaId, string operador, AltaProveedorRequest request, CancellationToken ct)
    {
        var codigo = Texto(request.PaisCodigo, "paisCodigo", "el país", 20).ToUpperInvariant();
        var nombre = Texto(request.NombreLegal ?? request.Nombre, "nombre", "el nombre legal", 250);
        var identificacion = string.IsNullOrWhiteSpace(request.IdentificacionExtranjera) ? null
            : Texto(request.IdentificacionExtranjera, "identificacionExtranjera", "la identificación extranjera", 100);
        await using var tx = await db.IniciarTransaccionAsync(ct);
        await db.BloquearCatalogoMaestroAsync("CAT020", ct);
        if (!await PaisesExtranjeros().AnyAsync(x => x.Codigo == codigo, ct))
            throw Error("paisCodigo", "Selecciona un país extranjero activo.");
        var proveedor = new Proveedor
        {
            EmpresaId = empresaId, PaisCodigo = codigo, Nombre = nombre,
            IdentificacionExtranjera = identificacion, IdentificacionExtranjeraNormalizada = identificacion?.ToUpperInvariant(),
            CreadoPor = operador, CreadoEnUtc = DateTime.UtcNow,
        };
        db.Add(proveedor);
        try
        {
            await db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);
        }
        catch (DbUpdateException ex) when (ex.InnerException is PostgresException
            { SqlState: PostgresErrorCodes.UniqueViolation, ConstraintName: ProveedorConfiguration.ExtranjeroUnico })
        {
            throw new ConflictException("Ya existe un proveedor con esa identificación en el mismo país.", "PROVEEDOR_IDENTIFICACION_DUPLICADA");
        }
        return MapearResumen(proveedor);
    }

    public IQueryable<Pais> PaisesExtranjeros() => db.Paises.AsNoTracking()
        .Where(x => x.Activo && x.Codigo != "SV" && x.Codigo != "SLV" && x.Nombre.Trim().ToUpper() != "EL SALVADOR");

    private static FichaProveedor ValidarFicha(FichaProveedor f)
    {
        var correo = Texto(f.Correo, "correo", "el correo", 100, 6);
        if (correo.Any(char.IsWhiteSpace) || !MailAddress.TryCreate(correo, out var email) ||
            email.DisplayName.Length != 0 || email.Address != correo)
            throw Error("correo", "Ingresa una sola dirección de correo válida.");
        return new(Texto(f.Nombre, "nombre", "el nombre", 250),
            string.IsNullOrWhiteSpace(f.NombreComercial) ? null
                : Texto(f.NombreComercial, "nombreComercial", "el nombre comercial", 150),
            Texto(f.Actividad, "actividad", "la actividad económica", 20),
            Texto(f.Departamento, "departamento", "el departamento", 10),
            Texto(f.Municipio, "municipio", "el municipio", 20),
            Texto(f.Distrito, "distrito", "el distrito", 20),
            Texto(f.Complemento, "complemento", "la dirección", 200, multilinea: true),
            Texto(f.Telefono, "telefono", "el teléfono", 30, 8), correo);
    }

    private async Task ValidarCatalogosAsync(FichaProveedor p, CancellationToken ct, Proveedor? anterior = null)
    {
        if (anterior?.Actividad != p.Actividad && !await db.ActividadesEconomicas.AnyAsync(x => x.Codigo == p.Actividad && x.Activo, ct))
            throw Error("actividad", "Selecciona una actividad económica activa.");
        var conservaTerritorio = anterior is not null && anterior.Departamento == p.Departamento &&
            anterior.Municipio == p.Municipio && anterior.Distrito == p.Distrito;
        if (!conservaTerritorio && !await db.Departamentos.AnyAsync(x => x.Codigo == p.Departamento && x.Activo, ct))
            throw Error("departamento", "Selecciona un departamento activo.");
        if (!conservaTerritorio && !await db.Municipios.AnyAsync(x => x.Departamento == p.Departamento && x.Codigo == p.Municipio && x.Activo, ct))
            throw Error("municipio", "Selecciona un municipio activo del departamento indicado.");
        if (!TerritorioClientes.Pertenece(p.Departamento!, p.Municipio!, p.Distrito!) ||
            (!conservaTerritorio && !await db.Distritos.AnyAsync(x => x.Departamento == p.Departamento && x.Codigo == p.Distrito && x.Activo, ct)))
            throw Error("distrito", "Selecciona un distrito activo que pertenezca al municipio indicado.");
    }

    private static string? Documento(string? valor, string campo, int min, int max)
    {
        if (string.IsNullOrWhiteSpace(valor)) return null;
        var etiqueta = campo.ToUpperInvariant();
        if (valor.Length > 32 || valor.Any(c => !char.IsAsciiDigit(c) && c is not ('-' or ' ')))
            throw Error(campo, $"Ingresa un {etiqueta} válido.");
        var digitos = valor.Replace("-", "").Replace(" ", "");
        if (digitos.Length < min || digitos.Length > max)
            throw Error(campo, min == max ? $"El {etiqueta} debe tener {min} dígitos." : $"El {etiqueta} debe tener entre {min} y {max} dígitos.");
        return digitos;
    }

    private static string Texto(string? valor, string campo, string etiqueta, int max, int min = 1, bool multilinea = false)
    {
        var texto = valor?.Trim();
        if (string.IsNullOrEmpty(texto))
            throw Error(campo, $"Ingresa {etiqueta}.");
        if (texto.Length < min || texto.Length > max || texto.Any(c => char.IsControl(c) && !(multilinea && c is '\r' or '\n')))
            throw Error(campo, $"El campo debe tener entre {min} y {max} caracteres válidos.");
        return texto;
    }

    private static ConflictException IdentificacionDuplicada() =>
        new("El NIT o DUI coincide con otro proveedor de esta empresa. Revisa la identificación.", "PROVEEDOR_IDENTIFICACION_DUPLICADA");

    private static ValidationException Error(string campo, string mensaje) => new([new ValidationFailure(campo, mensaje)]);
}
