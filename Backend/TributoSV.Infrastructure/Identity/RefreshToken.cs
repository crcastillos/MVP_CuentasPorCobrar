namespace TributoSV.Infrastructure.Identity;

/// <summary>Token de refresco persistido (se guarda el hash, no el token en claro).</summary>
public class RefreshToken
{
    public long Id { get; set; }
    public string UserId { get; set; } = null!;
    public string TokenHash { get; set; } = null!;
    public DateTime ExpiresAt { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? RevokedAt { get; set; }
}
