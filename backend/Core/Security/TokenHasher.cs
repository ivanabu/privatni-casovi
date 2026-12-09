using System.Security.Cryptography;
using System.Text;

namespace Core.Security;

public static class TokenHasher
{
    /// <summary>SHA-256 hash tokena (base64). U bazi čuvamo samo hash, nikad sirovi token.</summary>
    public static string Hash(string token) =>
        Convert.ToBase64String(SHA256.HashData(Encoding.UTF8.GetBytes(token)));

    /// <summary>Poređenje u konstantnom vremenu (sprječava timing napade).</summary>
    public static bool FixedTimeEquals(string? a, string? b)
    {
        if (a is null || b is null) return false;
        return CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(a), Encoding.UTF8.GetBytes(b));
    }
}
