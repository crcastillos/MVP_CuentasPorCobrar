using System.Collections.Concurrent;
using System.Security.Cryptography;
using System.Text;
using TributoSV.Application.Common.Interfaces;

namespace TributoSV.Infrastructure.Identity;

/// <summary>CAPTCHA de imagen (SVG) generado por el backend, de un solo uso y 5 minutos de vigencia.</summary>
public class CaptchaService : ICaptchaService
{
    private const string Alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private const int Characters = 5;
    private static readonly ConcurrentDictionary<string, Entry> Store = new();

    public CaptchaChallenge Create()
    {
        Cleanup();

        var code = new string(Enumerable.Range(0, Characters)
            .Select(_ => Alphabet[RandomNumberGenerator.GetInt32(Alphabet.Length)]).ToArray());
        var id = Guid.NewGuid().ToString("N");

        Store[id] = new Entry(code, DateTime.UtcNow.AddMinutes(5));
        return new CaptchaChallenge(id, BuildDataUrl(code));
    }

    public bool Validate(string challengeId, string answer)
    {
        if (string.IsNullOrWhiteSpace(challengeId) || string.IsNullOrWhiteSpace(answer)) return false;
        if (!Store.TryRemove(challengeId, out var entry)) return false;
        if (entry.ExpiresAt < DateTime.UtcNow) return false;

        return string.Equals(entry.Answer, answer.Trim().ToUpperInvariant(), StringComparison.Ordinal);
    }

    private static void Cleanup()
    {
        var now = DateTime.UtcNow;
        foreach (var pair in Store)
        {
            if (pair.Value.ExpiresAt < now) Store.TryRemove(pair.Key, out _);
        }
    }

    private static string BuildDataUrl(string code)
    {
        var svg = new StringBuilder();
        svg.Append("<svg xmlns='http://www.w3.org/2000/svg' width='180' height='64' viewBox='0 0 180 64'>");
        svg.Append("<rect width='180' height='64' rx='8' fill='#f1f5fa'/>");

        for (var i = 0; i < 7; i++)
        {
            var x1 = RandomNumberGenerator.GetInt32(0, 180);
            var y1 = RandomNumberGenerator.GetInt32(6, 58);
            var x2 = RandomNumberGenerator.GetInt32(0, 180);
            var y2 = RandomNumberGenerator.GetInt32(6, 58);
            svg.Append($"<line x1='{x1}' y1='{y1}' x2='{x2}' y2='{y2}' stroke='#c9d8ea' stroke-width='1.6'/>");
        }

        for (var i = 0; i < code.Length; i++)
        {
            var x = 22 + i * 30;
            var y = 44 + RandomNumberGenerator.GetInt32(-4, 5);
            var rotate = RandomNumberGenerator.GetInt32(-16, 17);
            svg.Append($"<text x='{x}' y='{y}' font-family='monospace' font-size='28' font-weight='700' fill='#0f2f63' transform='rotate({rotate} {x} {y})'>{code[i]}</text>");
        }

        svg.Append("</svg>");
        return "data:image/svg+xml;base64," + Convert.ToBase64String(Encoding.UTF8.GetBytes(svg.ToString()));
    }

    private sealed record Entry(string Answer, DateTime ExpiresAt);
}
