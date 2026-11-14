using TributoSV.Application.Admin;

namespace TributoSV.Application.Common.Interfaces;

public interface ISmtpSettingsService
{
    Task<SmtpSettingsDto?> GetAsync(CancellationToken cancellationToken = default);
    Task SaveAsync(SmtpSettingsDto settings, CancellationToken cancellationToken = default);
}
