using TributoSV.Domain.Entities;

namespace TributoSV.Application.Common.Interfaces;

/// <summary>Genera y valida códigos OTP de un solo uso (8 dígitos, 5 minutos).</summary>
public interface IOtpService
{
    Task<string> GenerateAsync(string userId, OtpPurpose purpose, CancellationToken cancellationToken = default);
    Task<bool> VerifyAsync(string userId, string code, OtpPurpose purpose, CancellationToken cancellationToken = default);
}
