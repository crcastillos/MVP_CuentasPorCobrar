namespace TributoSV.Infrastructure.Identity;

/// <summary>Configuración SMTP global (fila única, Id = 1). La contraseña se guarda cifrada.</summary>
public class SmtpSettings
{
    public int Id { get; set; } = 1;
    public string Host { get; set; } = string.Empty;
    public int Port { get; set; } = 587;
    public bool UseSsl { get; set; } = true;
    public string Username { get; set; } = string.Empty;
    public string PasswordEncrypted { get; set; } = string.Empty;
    public string FromName { get; set; } = "Tributo SV";
    public string FromEmail { get; set; } = string.Empty;
    public DateTime UpdatedAt { get; set; }
}
