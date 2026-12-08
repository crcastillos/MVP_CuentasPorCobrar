using System.Net.Mail;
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
    string? Distrito, string? Complemento, string? Telefono, string? Correo);

public sealed record ProveedorDto(long Id, string TipoPersona, string Nombre, string? Nit, string? Dui, string Nrc);
public sealed record PaginaProveedores(IReadOnlyList<ProveedorDto> Items, int Total, int Page, int PageSize);

public sealed class ProveedoresService(AppDbContext db)
{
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
        var candidatos = await db.Proveedores.AsNoTracking().Where(p => p.EmpresaId == empresaId &&
            (p.Nit == identificador || p.Dui == identificador || p.Nrc == nrc)).ToListAsync(ct);
        if (candidatos.Count == 0) return null;
        var candidato = candidatos[0];
        if (candidatos.Count != 1 || candidato.Nrc != nrc ||
            (candidato.Nit != identificador && candidato.Dui != identificador))
            throw new ConflictException("Los identificadores fiscales requieren revisión. No se guardó una ficha.",
                "PROVEEDOR_IDENTIFICACION_EN_REVISION");
        return new(candidato.Id, candidato.TipoPersona, candidato.Nombre, candidato.Nit, candidato.Dui, candidato.Nrc);
    }

    public async Task<PaginaProveedores> ListarAsync(long empresaId, string? buscar, int pagina, CancellationToken ct)
    {
        const int tamano = 25;
        pagina = Math.Clamp(pagina, 1, 100_000);
        var consulta = db.Proveedores.AsNoTracking().Where(x => x.EmpresaId == empresaId);
        if (!string.IsNullOrWhiteSpace(buscar))
        {
            var termino = buscar.Trim().ToLowerInvariant();
            var identificador = termino.Replace("-", "").Replace(" ", "");
            consulta = consulta.Where(x => x.Nombre.ToLower().Contains(termino) || identificador != "" &&
                ((x.Nit != null && x.Nit.Contains(identificador)) ||
                 (x.Dui != null && x.Dui.Contains(identificador)) || x.Nrc.Contains(identificador)));
        }
        var total = await consulta.CountAsync(ct);
        var filas = await consulta.OrderBy(x => x.Nombre).ThenBy(x => x.Id).Skip((pagina - 1) * tamano).Take(tamano)
            .Select(x => new ProveedorDto(x.Id, x.TipoPersona, x.Nombre, x.Nit, x.Dui, x.Nrc)).ToListAsync(ct);
        return new(filas, total, pagina, tamano);
    }

    public async Task<ProveedorDto> CrearAsync(long empresaId, string operador, AltaProveedorRequest request, CancellationToken ct)
    {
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

        var correo = Texto(request.Correo, "correo", "el correo", 100, 6);
        if (correo.Any(char.IsWhiteSpace) || !MailAddress.TryCreate(correo, out var email) ||
            email.DisplayName.Length != 0 || email.Address != correo)
            throw Error("correo", "Ingresa una sola dirección de correo válida.");

        var proveedor = new Proveedor
        {
            EmpresaId = empresaId, TipoPersona = tipo, Nit = nit, Dui = dui, Nrc = nrc,
            Nombre = Texto(request.Nombre, "nombre", "el nombre", 250),
            NombreComercial = string.IsNullOrWhiteSpace(request.NombreComercial) ? null
                : Texto(request.NombreComercial, "nombreComercial", "el nombre comercial", 150),
            Actividad = Texto(request.Actividad, "actividad", "la actividad económica", 20),
            Departamento = Texto(request.Departamento, "departamento", "el departamento", 10),
            Municipio = Texto(request.Municipio, "municipio", "el municipio", 20),
            Distrito = Texto(request.Distrito, "distrito", "el distrito", 20),
            Complemento = Texto(request.Complemento, "complemento", "la dirección", 200, multilinea: true),
            Telefono = Texto(request.Telefono, "telefono", "el teléfono", 30, 8),
            Correo = correo, CreadoPor = operador, CreadoEnUtc = DateTime.UtcNow,
        };

        await using var transaccion = await db.Database.BeginTransactionAsync(ct);
        await ValidarCatalogosAsync(proveedor, ct);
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
        return new(proveedor.Id, tipo, proveedor.Nombre, nit, dui, nrc);
    }

    private async Task ValidarCatalogosAsync(Proveedor p, CancellationToken ct)
    {
        if (!await db.TiposPersona.AnyAsync(x => x.Codigo == p.TipoPersona && x.Activo, ct))
            throw Error("tipoPersona", "Selecciona un tipo de persona activo.");
        if (!await db.ActividadesEconomicas.AnyAsync(x => x.Codigo == p.Actividad && x.Activo, ct))
            throw Error("actividad", "Selecciona una actividad económica activa.");
        if (!await db.Departamentos.AnyAsync(x => x.Codigo == p.Departamento && x.Activo, ct))
            throw Error("departamento", "Selecciona un departamento activo.");
        if (!await db.Municipios.AnyAsync(x => x.Departamento == p.Departamento && x.Codigo == p.Municipio && x.Activo, ct))
            throw Error("municipio", "Selecciona un municipio activo del departamento indicado.");
        if (!TerritorioClientes.Pertenece(p.Departamento, p.Municipio, p.Distrito) ||
            !await db.Distritos.AnyAsync(x => x.Departamento == p.Departamento && x.Codigo == p.Distrito && x.Activo, ct))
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
