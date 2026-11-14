using System.Security.Cryptography;
using System.Text;
using Microsoft.EntityFrameworkCore;
using TributoSV.Application.Common.Interfaces;
using TributoSV.Domain.Entities;
using TributoSV.Infrastructure.Persistence;

namespace TributoSV.Infrastructure.Identity;

public class OtpService : IOtpService
{
    private const int TtlMinutes = 5;
    private const int MaxAttempts = 5;

    private readonly AppDbContext _db;

    public OtpService(AppDbContext db) => _db = db;

    public async Task<string> GenerateAsync(string userId, OtpPurpose purpose, CancellationToken cancellationToken = default)
    {
        // Invalida códigos activos del mismo propósito para no acumular.
        await _db.OneTimeCodes
            .Where(c => c.UserId == userId && c.Purpose == purpose && c.UsedAt == null && c.ExpiresAt > DateTime.UtcNow)
            .ExecuteDeleteAsync(cancellationToken);

        var code = RandomNumberGenerator.GetInt32(0, 100_000_000).ToString("D8");

        _db.OneTimeCodes.Add(new OneTimeCode
        {
            UserId = userId,
            CodeHash = Hash(code),
            Purpose = purpose,
            CreatedAt = DateTime.UtcNow,
            ExpiresAt = DateTime.UtcNow.AddMinutes(TtlMinutes),
        });

        await _db.SaveChangesAsync(cancellationToken);
        return code;
    }

    public async Task<bool> VerifyAsync(string userId, string code, OtpPurpose purpose, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(code)) return false;

        var hash = Hash(code.Trim());
        var hashBytes = Encoding.UTF8.GetBytes(hash);

        var candidates = await _db.OneTimeCodes
            .Where(c => c.UserId == userId && c.Purpose == purpose && c.UsedAt == null && c.ExpiresAt > DateTime.UtcNow)
            .OrderByDescending(c => c.Id)
            .Take(MaxAttempts)
            .ToListAsync(cancellationToken);

        var match = candidates.FirstOrDefault(c =>
            CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(c.CodeHash), hashBytes));

        if (match is not null)
        {
            match.UsedAt = DateTime.UtcNow;
            await _db.SaveChangesAsync(cancellationToken);
            return true;
        }

        var latest = candidates.FirstOrDefault();
        if (latest is not null)
        {
            latest.Attempts++;
            await _db.SaveChangesAsync(cancellationToken);
        }

        return false;
    }

    private static string Hash(string code) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(code)));
}
