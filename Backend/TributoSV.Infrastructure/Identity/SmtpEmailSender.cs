using MailKit.Net.Smtp;
using MailKit.Security;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using MimeKit;
using TributoSV.Application.Admin;
using TributoSV.Application.Common.Interfaces;
using TributoSV.Infrastructure.Persistence;
using TributoSV.Infrastructure.Security;

namespace TributoSV.Infrastructure.Identity;

/// <summary>Envía correos vía SMTP (MailKit) con la configuración global guardada (contraseña cifrada).</summary>
public class SmtpEmailSender : IEmailSender
{
    private readonly AppDbContext _db;
    private readonly IConfiguration _configuration;

    public SmtpEmailSender(AppDbContext db, IConfiguration configuration)
    {
        _db = db;
        _configuration = configuration;
    }

    public async Task SendAsync(string toEmail, string toName, string subject, string htmlBody, CancellationToken cancellationToken = default)
    {
        var settings = await _db.SmtpSettings.AsNoTracking().FirstOrDefaultAsync(s => s.Id == 1, cancellationToken);
        if (settings is null || string.IsNullOrWhiteSpace(settings.Host) || string.IsNullOrWhiteSpace(settings.FromEmail))
        {
            throw new InvalidOperationException(
                "El servidor SMTP no está configurado. Configúralo desde el perfil de administrador.");
        }

        var password = string.IsNullOrEmpty(settings.PasswordEncrypted)
            ? null
            : SecretProtector.Unprotect(settings.PasswordEncrypted, SecretProtector.GetKey(_configuration));

        await SendWithAsync(
            settings.Host, settings.Port, settings.UseSsl, settings.Username, password,
            settings.FromName, settings.FromEmail, toEmail, toName, subject, htmlBody, cancellationToken);
    }

    public async Task TestAsync(SmtpSettingsDto settings, string toEmail, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(settings.Host) || string.IsNullOrWhiteSpace(settings.FromEmail))
        {
            throw new InvalidOperationException("Completa el host y el correo remitente antes de probar.");
        }

        // Si el formulario no trae contraseña, reutiliza la guardada (cifrada).
        var password = settings.Password;
        if (string.IsNullOrEmpty(password))
        {
            var saved = await _db.SmtpSettings.AsNoTracking().FirstOrDefaultAsync(s => s.Id == 1, cancellationToken);
            if (saved is not null && !string.IsNullOrEmpty(saved.PasswordEncrypted))
            {
                password = SecretProtector.Unprotect(saved.PasswordEncrypted, SecretProtector.GetKey(_configuration));
            }
        }

        await SendWithAsync(
            settings.Host, settings.Port, settings.UseSsl, settings.Username, password,
            settings.FromName, settings.FromEmail, toEmail, "Administrador",
            "Prueba de configuración SMTP",
            "<p>Si recibes este correo, la configuración SMTP de Tributo SV DTE funciona correctamente.</p>",
            cancellationToken);
    }

    private static async Task SendWithAsync(
        string host,
        int port,
        bool useSsl,
        string? username,
        string? password,
        string fromName,
        string fromEmail,
        string toEmail,
        string toName,
        string subject,
        string htmlBody,
        CancellationToken cancellationToken)
    {
        var message = new MimeMessage();
        message.From.Add(new MailboxAddress(string.IsNullOrWhiteSpace(fromName) ? fromEmail : fromName, fromEmail));
        message.To.Add(new MailboxAddress(string.IsNullOrWhiteSpace(toName) ? toEmail : toName, toEmail));
        message.Subject = subject;
        message.Body = new BodyBuilder { HtmlBody = htmlBody }.ToMessageBody();

        using var client = new SmtpClient
        {
            // Nombre EHLO/HELO válido: evita "Invalid HELO name" de los servidores estrictos.
            LocalDomain = ResolveLocalDomain(host, fromEmail),
            Timeout = 20_000,
        };

        // Evita XOAUTH2: con contraseña normal algunos servidores responden "535 Incorrect authentication data".
        client.AuthenticationMechanisms.Remove("XOAUTH2");

        var secure = port == 465
            ? SecureSocketOptions.SslOnConnect
            : useSsl
                ? SecureSocketOptions.StartTlsWhenAvailable
                : SecureSocketOptions.None;

        await client.ConnectAsync(host, port, secure, cancellationToken);

        if (!string.IsNullOrWhiteSpace(username))
        {
            await client.AuthenticateAsync(username, password ?? string.Empty, cancellationToken);
        }

        await client.SendAsync(message, cancellationToken);
        await client.DisconnectAsync(true, cancellationToken);
    }

    private static string ResolveLocalDomain(string host, string fromEmail)
    {
        var at = fromEmail.LastIndexOf('@');
        if (at > 0 && at < fromEmail.Length - 1)
        {
            return fromEmail[(at + 1)..];
        }

        return host;
    }
}
