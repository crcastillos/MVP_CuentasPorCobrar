using System.Net.Mail;
using FluentValidation.Results;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using TributoSV.Application.Clientes;
using TributoSV.Domain.Entities;
using TributoSV.Domain.Exceptions;
using TributoSV.Infrastructure.Persistence;
using TributoSV.Infrastructure.Persistence.Configurations;

namespace TributoSV.Infrastructure.Identity;

public sealed record BuscarAdministradorRequest(string? Email);
public sealed record AdministradorElegible(string Id, string Email, string? NombreCompleto);
public sealed record CrearEmpresaRequest(string? Nit, string? RazonSocial, string? AdministradorId,
    string? TipoPersona, string? Dui, string? Nrc, string? IdentificadorFiscal, string? Actividad,
    string? Departamento, string? Municipio, string? Distrito, string? Complemento, string? Telefono,
    string? CorreoFiscal, string? NombreComercial, string? CodEstable, string? CodPuntoVenta, string? AdministradorEmail);
public sealed record EmpresaDto(long Id, string? Nit, string RazonSocial,
    string? AdministradorInicialId, string CreadaPorId, DateTime CreadaEnUtc, EstadoInvitacion? Invitacion,
    IReadOnlyList<string> AdministradoresActuales);

public sealed class EmpresasService(AppDbContext db, UserManager<ApplicationUser> identity, InvitacionesAdministradorService invitaciones)
{
    public async Task<List<EmpresaDto>> ListarAsync(CancellationToken ct)
    {
        var ahora = DateTime.UtcNow;
        var filas = await db.Empresas.AsNoTracking().OrderBy(x => x.RazonSocial).ThenBy(x => x.Id)
            .Select(x => new
            {
                x.Id, x.NitNormalizado, x.RazonSocial, x.AdministradorInicialId, x.CreadaPorId, x.CreadaEnUtc,
                Administradores = (from p in db.PertenenciasEmpresa
                                    join u in db.Users on p.UsuarioId equals u.Id
                                    where p.EmpresaId == x.Id && !p.SoloRevisionPresupuestos
                                    orderby u.Email
                                    select u.Email ?? u.UserName ?? u.Id).ToList(),
                Invitacion = x.InvitacionAdministrador == null ? null : new EstadoInvitacion(
                    x.InvitacionAdministrador.Email,
                    x.InvitacionAdministrador.AceptadaEnUtc != null ? "aceptada" :
                    x.InvitacionAdministrador.VenceEnUtc <= ahora ? "vencida" :
                    x.InvitacionAdministrador.FalloEnvio ? "falloEnvio" :
                    x.InvitacionAdministrador.EnviadaEnUtc != null ? "pendiente" : "envioSinConfirmar",
                    x.InvitacionAdministrador.VenceEnUtc),
            }).ToListAsync(ct);
        return filas.Select(x => new EmpresaDto(x.Id, x.NitNormalizado, x.RazonSocial, x.AdministradorInicialId,
            x.CreadaPorId, x.CreadaEnUtc, x.Invitacion, x.Administradores)).ToList();
    }

    public async Task<AdministradorElegible> BuscarAdministradorAsync(string? email, CancellationToken ct)
    {
        var destino = await invitaciones.ResolverAsync(email, ct);
        if (destino.Id is null) throw new NotFoundException("No se encontró una cuenta elegible para ese correo.");
        return new(destino.Id, destino.Email, destino.NombreCompleto);
    }

    public async Task<DestinoAdministrador> PrevisualizarAsync(CrearEmpresaRequest request, string operadorId, CancellationToken ct)
    {
        await ValidarFichaAsync(request, operadorId, ct);
        return await invitaciones.ResolverAsync(request.AdministradorEmail, ct);
    }

    private async Task<Empresa> ValidarFichaAsync(CrearEmpresaRequest request, string operadorId, CancellationToken ct)
    {
        var tipo = request.TipoPersona;
        if (tipo is not (Empresa.Natural or Empresa.Juridica) ||
            !await db.TiposPersona.AnyAsync(x => x.Codigo == tipo && x.Activo, ct))
            throw Error("tipoPersona", "Selecciona un tipo de persona disponible.");
        var juridica = tipo == Empresa.Juridica;
        var nit = NormalizarDocumento(request.Nit, "nit", "NIT", 9, 14);
        var dui = NormalizarDocumento(request.Dui, "dui", "DUI", 9, 9);
        var nrc = NormalizarDocumento(request.Nrc, "nrc", "NRC", 2, 8);
        if (juridica && (nit is null || nrc is null))
            throw Error(nit is null ? "nit" : "nrc", "La empresa jurídica requiere NIT y NRC.");
        if (juridica && dui is not null)
            throw Error("dui", "El DUI corresponde únicamente a una persona natural.");
        if (nit is null && dui is null)
            throw Error("nit", "Ingresa el NIT o DUI de la persona natural.");
        var identificador = Texto(request.IdentificadorFiscal, "identificadorFiscal", 3);
        if (identificador is not null && !(identificador == "NIT" && nit is not null ||
            identificador == "DUI" && dui is not null))
            throw Error("identificadorFiscal", "Selecciona un identificador fiscal que hayas ingresado.");
        var razonSocial = Requerido(request.RazonSocial, "razonSocial", 250);
        var actividad = Requerido(request.Actividad, "actividad", 20);
        var departamento = Requerido(request.Departamento, "departamento", 10);
        var municipio = Requerido(request.Municipio, "municipio", 10);
        var distrito = Requerido(request.Distrito, "distrito", 10);
        var correoFiscal = Requerido(request.CorreoFiscal, "correoFiscal", 250);
        if (correoFiscal.Any(char.IsWhiteSpace) || !MailAddress.TryCreate(correoFiscal, out var direccionCorreo) ||
            direccionCorreo.DisplayName.Length != 0 || direccionCorreo.Address != correoFiscal)
            throw Error("correoFiscal", "Ingresa una sola dirección de correo válida, por ejemplo nombre@empresa.com.");
        if (!await db.ActividadesEconomicas.AnyAsync(x => x.Codigo == actividad && x.Activo, ct))
            throw Error("actividad", "Selecciona una actividad económica activa.");
        if (!await db.Departamentos.AnyAsync(x => x.Codigo == departamento && x.Activo, ct) ||
            !await db.Municipios.AnyAsync(x => x.Departamento == departamento && x.Codigo == municipio && x.Activo, ct) ||
            !TerritorioClientes.Pertenece(departamento, municipio, distrito) ||
            !await db.Distritos.AnyAsync(x => x.Departamento == departamento && x.Codigo == distrito && x.Activo, ct))
            throw Error("distrito", "Selecciona departamento, municipio y distrito compatibles y activos.");

        return new Empresa
        {
            NitNormalizado = nit,
            DuiNormalizado = dui,
            NrcNormalizado = nrc,
            TipoPersona = tipo,
            IdentificadorFiscal = identificador,
            RazonSocial = razonSocial,
            Actividad = actividad,
            Departamento = departamento,
            Municipio = municipio,
            Distrito = distrito,
            Complemento = Requerido(request.Complemento, "complemento", 500, multilinea: true),
            Telefono = Requerido(request.Telefono, "telefono", 50),
            CorreoFiscal = correoFiscal,
            NombreComercial = Texto(request.NombreComercial, "nombreComercial", 500),
            CodEstable = Texto(request.CodEstable, "codEstable", 50),
            CodPuntoVenta = Texto(request.CodPuntoVenta, "codPuntoVenta", 50),
            CreadaPorId = operadorId,
            CreadaEnUtc = DateTime.UtcNow,
        };
    }

    public async Task<EmpresaDto> CrearAsync(CrearEmpresaRequest request, string operadorId, CancellationToken ct)
    {
        var empresa = await ValidarFichaAsync(request, operadorId, ct);
        var email = InvitacionesAdministradorService.ValidarCorreo(request.AdministradorEmail);
        await using var transaccion = await db.Database.BeginTransactionAsync(ct);
        await db.BloquearCorreoCuentaAsync(identity.NormalizeEmail(email)!, ct);
        if (request.AdministradorId is { } id)
        {
            await db.Database.SqlQuery<string>(
                $"""SELECT id AS "Value" FROM "AspNetUsers" WHERE id = {id} FOR UPDATE""").ToListAsync(ct);
        }
        var destino = await invitaciones.ResolverAsync(email, ct);
        if (destino.Id != request.AdministradorId) throw InvitacionesAdministradorService.CuentaNoDisponible();

        // El mismo valor se bloquea para ambos tipos antes de cotejar el cruce.
        var nit = empresa.NitNormalizado;
        var dui = empresa.DuiNormalizado;
        foreach (var valor in new[] { nit, dui }.OfType<string>().Distinct().Order(StringComparer.Ordinal))
        {
            await db.Database.ExecuteSqlInterpolatedAsync(
                $"SELECT pg_advisory_xact_lock(hashtextextended({"empresa-identificacion:" + valor}, 0))", ct);
        }
        if (await db.Empresas.AnyAsync(x => (nit != null && x.DuiNormalizado == nit) ||
            (dui != null && x.NitNormalizado == dui), ct))
            throw new ConflictException("El identificador coincide con otro tipo de documento registrado. Revisa el alta.",
                "EMPRESA_IDENTIFICACION_EN_CONFLICTO");
        db.Empresas.Add(empresa);
        string? token = null;
        if (destino.Id is null)
            token = invitaciones.Preparar(empresa, destino.Email, operadorId);
        else
        {
            empresa.AdministradorInicialId = destino.Id;
            db.PertenenciasEmpresa.Add(new PertenenciaEmpresa { UsuarioId = destino.Id, Empresa = empresa });
        }

        try
        {
            await db.SaveChangesAsync(ct);
            await transaccion.CommitAsync(ct);
        }
        catch (DbUpdateException exception) when (exception.InnerException is PostgresException
               { SqlState: PostgresErrorCodes.UniqueViolation } postgres)
        {
            switch (postgres.ConstraintName)
            {
                case EmpresaConfiguration.NitUnico:
                    throw new ConflictException("Ya existe una empresa con ese NIT.", "EMPRESA_NIT_DUPLICADO");
                case EmpresaConfiguration.DuiUnico:
                    throw new ConflictException("Ya existe una empresa con ese DUI.", "EMPRESA_DUI_DUPLICADO");
                case EmpresaConfiguration.NrcJuridicoUnico:
                    throw new ConflictException("Ya existe una empresa jurídica con ese NRC.", "EMPRESA_NRC_DUPLICADO");
                case PertenenciaEmpresaConfiguration.CuentaUnica:
                    throw InvitacionesAdministradorService.CuentaNoDisponible();
                default:
                    throw;
            }
        }

        var estado = token is null ? null
            : await invitaciones.EnviarAsync(empresa.InvitacionAdministrador!, empresa.RazonSocial, token);
        return new EmpresaDto(empresa.Id, nit, empresa.RazonSocial, empresa.AdministradorInicialId, operadorId,
            empresa.CreadaEnUtc, estado, destino.Id is null ? [] : [destino.Email]);
    }

    private static string? NormalizarDocumento(string? valor, string campo, string etiqueta, int minimo, int maximo)
    {
        if (string.IsNullOrWhiteSpace(valor)) return null;
        if (valor.Length > 32 || valor.Any(c => !char.IsAsciiDigit(c) && c is not ('-' or ' ')))
            throw Error(campo, $"Ingresa un {etiqueta} válido.");
        var normalizado = new string(valor.Where(char.IsAsciiDigit).ToArray());
        if (normalizado.Length < minimo || normalizado.Length > maximo ||
            (campo == "nit" && normalizado.Length is not (9 or 14)))
            throw Error(campo, $"Ingresa un {etiqueta} válido.");
        return normalizado;
    }

    private static string Requerido(string? valor, string campo, int maximo, bool multilinea = false)
        => Texto(valor, campo, maximo, multilinea) ?? throw Error(campo, $"Completa el campo {campo}.");

    private static string? Texto(string? valor, string campo, int maximo, bool multilinea = false)
    {
        if (string.IsNullOrWhiteSpace(valor)) return null;
        var limpio = valor.Trim();
        if (limpio.Length > maximo || limpio.Any(c => char.IsControl(c) && !(multilinea && c is '\r' or '\n')))
            throw Error(campo, $"Ingresa un valor de hasta {maximo} caracteres para {campo}.");
        return limpio;
    }

    private static FluentValidation.ValidationException Error(string campo, string mensaje)
        => new([new ValidationFailure(campo, mensaje)]);

}
