using System.Net;
using System.Net.Mail;
using System.Security.Cryptography;
using System.Text;
using FluentValidation.Results;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using TributoSV.Application.Common.Interfaces;
using TributoSV.Domain.Entities;
using TributoSV.Domain.Exceptions;
using TributoSV.Infrastructure.Persistence;

namespace TributoSV.Infrastructure.Identity;

public sealed record DestinoAdministrador(string? Id, string Email, string? NombreCompleto);
public sealed record EstadoInvitacion(string Email, string Estado, DateTime VenceEnUtc);
public sealed record DetalleInvitacion(string Email, string Empresa);

public sealed class InvitacionesAdministradorService(
    AppDbContext db, UserManager<ApplicationUser> identity, IConfiguration configuration,
    IEmailSender correo, ILogger<InvitacionesAdministradorService> logger)
{
    public async Task<DestinoAdministrador> ResolverAsync(string? email, CancellationToken ct)
    {
        var direccion = ValidarCorreo(email);
        var normalizado = identity.NormalizeEmail(direccion)!;
        if (normalizado == identity.NormalizeEmail(configuration["Admin:Email"]))
            throw CuentaNoDisponible();

        var cuentas = await db.Users.AsNoTracking()
            .Where(x => x.NormalizedEmail == normalizado || x.NormalizedUserName == normalizado)
            .Take(2).ToListAsync(ct);
        if (cuentas.Count == 0)
        {
            if (await db.InvitacionesAdministrador.AnyAsync(x => x.EmailNormalizado == normalizado, ct))
                throw new ConflictException("Ese correo ya tiene una invitación. Revisa la empresa registrada.",
                    "EMPRESA_INVITACION_EXISTENTE");
            return new(null, direccion, null);
        }

        var cuenta = cuentas[0];
        if (cuentas.Count != 1 || cuenta.NormalizedEmail != normalizado || cuenta.Email is null ||
            !cuenta.EmailConfirmed || cuenta.LockoutEnd > DateTimeOffset.UtcNow || !cuenta.ReservadaParaEmpresa ||
            cuenta.AdministracionEmpresasInnovasal is not null ||
            await db.PertenenciasEmpresa.AnyAsync(x => x.UsuarioId == cuenta.Id, ct) ||
            await db.Documentos.AnyAsync(x => x.UsuarioId == cuenta.Id, ct) ||
            await db.Clientes.AnyAsync(x => x.CreadoPor == cuenta.Id || x.ActualizadoPor == cuenta.Id, ct) ||
            await db.AuditoriasFinancieras.AnyAsync(x => x.UsuarioId == cuenta.Id, ct) ||
            (await identity.GetRolesAsync(cuenta)).Any(x => x != "Usuario"))
            throw CuentaNoDisponible();

        return new(cuenta.Id, cuenta.Email, cuenta.NombreCompleto);
    }

    public static string ValidarCorreo(string? email)
    {
        var direccion = email?.Trim();
        if (string.IsNullOrEmpty(direccion) || direccion.Length > 256 || direccion.Any(char.IsWhiteSpace) ||
            !MailAddress.TryCreate(direccion, out var parsed) || parsed.DisplayName.Length != 0 ||
            parsed.Address != direccion)
            throw new FluentValidation.ValidationException(
                [new ValidationFailure("administradorEmail", "Ingresa un correo válido para el administrador.")]);
        return direccion;
    }

    public string Preparar(Empresa empresa, string email, string operadorId)
    {
        var invitacion = new InvitacionAdministrador
        {
            Empresa = empresa, Email = email, EmailNormalizado = identity.NormalizeEmail(email)!,
            TokenHash = string.Empty, SolicitadaPorId = operadorId,
        };
        empresa.InvitacionAdministrador = invitacion;
        db.InvitacionesAdministrador.Add(invitacion);
        return Renovar(invitacion, operadorId);
    }

    public async Task<EstadoInvitacion> ReenviarAsync(long empresaId, string operadorId, CancellationToken ct)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        var invitacion = (await db.InvitacionesAdministrador.FromSqlInterpolated(
            $"SELECT * FROM invitaciones_administrador WHERE empresa_id = {empresaId} FOR UPDATE")
            .ToListAsync(ct)).SingleOrDefault() ?? throw new NotFoundException("La empresa no tiene una invitación.");
        if (invitacion.AceptadaEnUtc is not null)
            throw new ConflictException("La invitación ya fue aceptada.");
        if (!invitacion.FalloEnvio && invitacion.SolicitadaEnUtc > DateTime.UtcNow.AddSeconds(-45))
            throw new ConflictException("La invitación acaba de solicitarse. Espera unos segundos antes de reenviar.");

        await db.BloquearCorreoCuentaAsync(invitacion.EmailNormalizado, ct);
        await ExigirCorreoLibreAsync(invitacion, ct);
        var empresa = await db.Empresas.SingleAsync(x => x.Id == empresaId, ct);
        var token = Renovar(invitacion, operadorId);
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return await EnviarAsync(invitacion, empresa.RazonSocial, token);
    }

    public async Task<EstadoInvitacion> EnviarAsync(InvitacionAdministrador invitacion, string empresa, string token)
    {
        logger.LogInformation("Envío solicitado para la empresa {EmpresaId} por la cuenta {UsuarioId}.",
            invitacion.EmpresaId, invitacion.SolicitadaPorId);
        var fallo = false;
        var ahora = DateTime.UtcNow;
        using var limite = new CancellationTokenSource(TimeSpan.FromSeconds(30));
        try
        {
            var origen = ObtenerOrigen();
            var enlace = new Uri(origen, "/aceptar-invitacion#token=" + token);
            var html = $"<p>Recibiste una invitación para administrar {WebUtility.HtmlEncode(empresa)}.</p>" +
                $"<p><a href=\"{WebUtility.HtmlEncode(enlace.AbsoluteUri)}\">Revisar invitación</a></p>" +
                "<p>El enlace vence en 48 horas y se usa una sola vez.</p>";
            await correo.SendAsync(invitacion.Email, invitacion.Email, "Invitación de administrador de empresa", html, limite.Token);
            ahora = DateTime.UtcNow;
        }
        catch (Exception)
        {
            fallo = true;
            logger.LogWarning("Falló el envío de la invitación de la empresa {EmpresaId}.", invitacion.EmpresaId);
        }

        await db.InvitacionesAdministrador
            .Where(x => x.EmpresaId == invitacion.EmpresaId && x.TokenHash == invitacion.TokenHash)
            .ExecuteUpdateAsync(set => set.SetProperty(x => x.FalloEnvio, fallo)
                .SetProperty(x => x.EnviadaEnUtc, fallo ? (DateTime?)null : ahora));
        var actual = await db.InvitacionesAdministrador.AsNoTracking().SingleAsync(x => x.EmpresaId == invitacion.EmpresaId);
        return Resumir(actual, DateTime.UtcNow);
    }

    public async Task<DetalleInvitacion> ConsultarAsync(string? token, CancellationToken ct)
    {
        var hash = HashToken(token);
        var ahora = DateTime.UtcNow;
        return await db.InvitacionesAdministrador.AsNoTracking()
            .Where(x => x.TokenHash == hash && x.AceptadaEnUtc == null && x.VenceEnUtc > ahora)
            .Select(x => new DetalleInvitacion(x.Email, x.Empresa.RazonSocial)).SingleOrDefaultAsync(ct)
            ?? throw EnlaceNoDisponible();
    }

    public async Task<DetalleInvitacion> AceptarAsync(string? token, CancellationToken ct)
    {
        var hash = HashToken(token);
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        var invitacion = (await db.InvitacionesAdministrador.FromSqlInterpolated(
            $"SELECT * FROM invitaciones_administrador WHERE token_hash = {hash} FOR UPDATE")
            .ToListAsync(ct)).SingleOrDefault();
        if (invitacion is null || invitacion.AceptadaEnUtc is not null || invitacion.VenceEnUtc <= DateTime.UtcNow)
            throw EnlaceNoDisponible();

        await db.BloquearCorreoCuentaAsync(invitacion.EmailNormalizado, ct);
        await ExigirCorreoLibreAsync(invitacion, ct);
        var empresa = await db.Empresas.SingleAsync(x => x.Id == invitacion.EmpresaId, ct);
        if (empresa.AdministradorInicialId is not null || invitacion.VenceEnUtc <= DateTime.UtcNow)
            throw EnlaceNoDisponible();

        // La posesión del enlace demuestra acceso a la dirección exacta de esta invitación.
        var usuario = new ApplicationUser
        {
            UserName = Guid.NewGuid().ToString("N"), Email = invitacion.Email, EmailConfirmed = true,
            ReservadaParaEmpresa = true,
        };
        if (!(await identity.CreateAsync(usuario)).Succeeded)
            throw CuentaNoDisponible();
        empresa.AdministradorInicialId = usuario.Id;
        db.PertenenciasEmpresa.Add(new PertenenciaEmpresa { Empresa = empresa, UsuarioId = usuario.Id });
        invitacion.AceptadaEnUtc = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        logger.LogInformation("Invitación aceptada para la empresa {EmpresaId} por la cuenta {UsuarioId}.", empresa.Id, usuario.Id);
        return new(invitacion.Email, empresa.RazonSocial);
    }

    private async Task ExigirCorreoLibreAsync(InvitacionAdministrador invitacion, CancellationToken ct)
    {
        if (invitacion.EmailNormalizado == identity.NormalizeEmail(configuration["Admin:Email"]) ||
            await db.Users.AnyAsync(x => x.NormalizedEmail == invitacion.EmailNormalizado ||
                x.NormalizedUserName == invitacion.EmailNormalizado, ct))
            throw CuentaNoDisponible();
    }

    private string Renovar(InvitacionAdministrador invitacion, string operadorId)
    {
        var token = WebEncoders.Base64UrlEncode(RandomNumberGenerator.GetBytes(32));
        invitacion.TokenHash = HashToken(token);
        invitacion.SolicitadaPorId = operadorId;
        invitacion.SolicitadaEnUtc = DateTime.UtcNow;
        invitacion.VenceEnUtc = invitacion.SolicitadaEnUtc.AddHours(48);
        invitacion.EnviadaEnUtc = null;
        invitacion.FalloEnvio = false;
        return token;
    }

    private Uri ObtenerOrigen()
    {
        if (!Uri.TryCreate(configuration["Invitaciones:Origen"], UriKind.Absolute, out var uri) ||
            (uri.Scheme != "https" && !(uri.Scheme == "http" && uri.IsLoopback)) ||
            uri.AbsolutePath != "/" || uri.UserInfo.Length != 0 || uri.Query.Length != 0 || uri.Fragment.Length != 0)
            throw new InvalidOperationException("Configura el origen público de invitaciones.");
        return uri;
    }

    private static string HashToken(string? token)
        => token is { Length: 43 } && token.All(c => char.IsAsciiLetterOrDigit(c) || c is '-' or '_')
            ? Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(token)))
            : throw EnlaceNoDisponible();

    internal static EstadoInvitacion Resumir(InvitacionAdministrador invitacion, DateTime ahora)
        => new(invitacion.Email,
            invitacion.AceptadaEnUtc is not null ? "aceptada" :
            invitacion.VenceEnUtc <= ahora ? "vencida" :
            invitacion.FalloEnvio ? "falloEnvio" :
            invitacion.EnviadaEnUtc is not null ? "pendiente" : "envioSinConfirmar",
            invitacion.VenceEnUtc);

    internal static ConflictException CuentaNoDisponible()
        => new("El correo pertenece a una cuenta que no está disponible para esta asignación.",
            "EMPRESA_CUENTA_NO_ELEGIBLE");

    private static NotFoundException EnlaceNoDisponible()
        => new("El enlace no está disponible. Si necesitas otro, solicita el reenvío a Administración INNOVASAL.");
}
