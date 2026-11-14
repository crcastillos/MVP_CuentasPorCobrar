using TributoSV.Domain.Entities;

namespace TributoSV.Infrastructure.Identity;

/// <summary>Código OTP de un solo uso. Se guarda el hash (SHA-256), nunca el código en claro.</summary>
public class OneTimeCode
{
    public long Id { get; set; }
    public string UserId { get; set; } = null!;
    public string CodeHash { get; set; } = null!;
    public OtpPurpose Purpose { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime ExpiresAt { get; set; }
    public DateTime? UsedAt { get; set; }
    public int Attempts { get; set; }
}
