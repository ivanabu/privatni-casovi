using System.Security.Cryptography;
using System.Text;

namespace API.Services;

/// <summary>
/// Potpis za link "odjavi se od emailova sa novostima": bez prijave, ali ga ne može
/// napraviti niko ko ne zna tajni ključ (Jwt:Key), pa se ne može odjaviti tuđi nalog.
/// </summary>
public static class OdjavaToken
{
    public static string Napravi(int userId, string kljuc)
    {
        using var hmac = new HMACSHA256(Encoding.UTF8.GetBytes(kljuc));
        var potpis = hmac.ComputeHash(Encoding.UTF8.GetBytes($"odjava-novosti:{userId}"));
        return Convert.ToBase64String(potpis).TrimEnd('=').Replace('+', '-').Replace('/', '_');
    }

    public static bool Provjeri(int userId, string? token, string kljuc) =>
        token is not null
        && CryptographicOperations.FixedTimeEquals(
            Encoding.UTF8.GetBytes(Napravi(userId, kljuc)),
            Encoding.UTF8.GetBytes(token));
}
