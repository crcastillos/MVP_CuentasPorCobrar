namespace TributoSV.Api.Extensions;

public static class SmtpErrorExtensions
{
    /// <summary>Identifica fallos de conexión/autenticación SMTP para devolver el mensaje real (no un 500 genérico).</summary>
    public static bool IsSmtpError(this Exception exception) =>
        exception is MailKit.Net.Smtp.SmtpCommandException
            or MailKit.Net.Smtp.SmtpProtocolException
            or MailKit.Security.AuthenticationException
            or System.Net.Sockets.SocketException
            or TimeoutException
            or InvalidOperationException;
}
