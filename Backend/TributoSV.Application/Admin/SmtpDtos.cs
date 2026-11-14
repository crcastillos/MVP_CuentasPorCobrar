namespace TributoSV.Application.Admin;

/// <summary>Configuración SMTP global (solo Admin). La contraseña nunca se devuelve al cliente.</summary>
public sealed record SmtpSettingsDto(
    string Host,
    int Port,
    bool UseSsl,
    string Username,
    string? Password,
    string FromName,
    string FromEmail);
