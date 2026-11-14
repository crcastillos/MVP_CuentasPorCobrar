using TributoSV.Application.Admin;

namespace TributoSV.Application.Common.Interfaces;

/// <summary>Envío de correo electrónico (SMTP).</summary>
public interface IEmailSender
{
    Task SendAsync(string toEmail, string toName, string subject, string htmlBody, CancellationToken cancellationToken = default);

    /// <summary>Envía un correo de prueba usando la configuración indicada (sin persistirla).</summary>
    Task TestAsync(SmtpSettingsDto settings, string toEmail, CancellationToken cancellationToken = default);
}
