using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using TributoSV.Application.Admin;
using TributoSV.Application.Common.Interfaces;
using TributoSV.Infrastructure.Persistence;
using TributoSV.Infrastructure.Security;

namespace TributoSV.Infrastructure.Identity;

public class SmtpSettingsService : ISmtpSettingsService
{
    private readonly AppDbContext _db;
    private readonly IConfiguration _configuration;

    public SmtpSettingsService(AppDbContext db, IConfiguration configuration)
    {
        _db = db;
        _configuration = configuration;
    }

    public async Task<SmtpSettingsDto?> GetAsync(CancellationToken cancellationToken = default)
    {
        var settings = await _db.SmtpSettings.AsNoTracking().FirstOrDefaultAsync(s => s.Id == 1, cancellationToken);
        if (settings is null) return null;

        // La contraseña nunca se devuelve al cliente.
        return new SmtpSettingsDto(
            settings.Host,
            settings.Port,
            settings.UseSsl,
            settings.Username,
            null,
            settings.FromName,
            settings.FromEmail);
    }

    public async Task SaveAsync(SmtpSettingsDto settings, CancellationToken cancellationToken = default)
    {
        var entity = await _db.SmtpSettings.FirstOrDefaultAsync(s => s.Id == 1, cancellationToken);
        if (entity is null)
        {
            entity = new SmtpSettings { Id = 1 };
            _db.SmtpSettings.Add(entity);
        }

        entity.Host = settings.Host?.Trim() ?? string.Empty;
        entity.Port = settings.Port > 0 ? settings.Port : 587;
        entity.UseSsl = settings.UseSsl;
        entity.Username = settings.Username?.Trim() ?? string.Empty;
        entity.FromName = string.IsNullOrWhiteSpace(settings.FromName) ? "Tributo SV" : settings.FromName.Trim();
        entity.FromEmail = settings.FromEmail?.Trim() ?? string.Empty;

        if (!string.IsNullOrEmpty(settings.Password))
        {
            entity.PasswordEncrypted = SecretProtector.Protect(settings.Password, SecretProtector.GetKey(_configuration));
        }

        entity.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync(cancellationToken);
    }
}
