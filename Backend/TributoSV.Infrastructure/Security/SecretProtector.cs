using System.Security.Cryptography;
using System.Text;
using Microsoft.Extensions.Configuration;

namespace TributoSV.Infrastructure.Security;

/// <summary>Cifrado simétrico (AES-GCM) para secretos en reposo, como la contraseña SMTP.</summary>
public static class SecretProtector
{
    private const int NonceSize = 12;
    private const int TagSize = 16;

    public static byte[] GetKey(IConfiguration configuration)
    {
        var configured = configuration["Security:EncryptionKey"];
        if (!string.IsNullOrWhiteSpace(configured))
        {
            var bytes = Convert.FromBase64String(configured);
            if (bytes.Length >= 16) return bytes;
        }

        // Fallback: deriva una clave de 32 bytes del secreto JWT ya configurado.
        var jwtSecret = configuration["Jwt:Secret"]
            ?? throw new InvalidOperationException("Falta Jwt:Secret para derivar la clave de cifrado.");
        return SHA256.HashData(Encoding.UTF8.GetBytes(jwtSecret));
    }

    public static string Protect(string plaintext, byte[] key)
    {
        var nonce = RandomNumberGenerator.GetBytes(NonceSize);
        var plaintextBytes = Encoding.UTF8.GetBytes(plaintext);
        var ciphertext = new byte[plaintextBytes.Length];
        var tag = new byte[TagSize];

        using var aes = new AesGcm(key, TagSize);
        aes.Encrypt(nonce, plaintextBytes, ciphertext, tag);

        var result = new byte[NonceSize + TagSize + ciphertext.Length];
        nonce.CopyTo(result, 0);
        tag.CopyTo(result, NonceSize);
        ciphertext.CopyTo(result, NonceSize + TagSize);
        return Convert.ToBase64String(result);
    }

    public static string Unprotect(string blob, byte[] key)
    {
        var bytes = Convert.FromBase64String(blob);
        if (bytes.Length < NonceSize + TagSize)
        {
            throw new InvalidOperationException("Contenido cifrado inválido.");
        }

        var nonce = bytes.AsSpan(0, NonceSize);
        var tag = bytes.AsSpan(NonceSize, TagSize);
        var ciphertext = bytes.AsSpan(NonceSize + TagSize);
        var plaintext = new byte[ciphertext.Length];

        using var aes = new AesGcm(key, TagSize);
        aes.Decrypt(nonce, ciphertext, tag, plaintext);
        return Encoding.UTF8.GetString(plaintext);
    }
}
