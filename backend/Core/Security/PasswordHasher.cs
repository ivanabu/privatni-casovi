using System.Security.Cryptography;
using System.Text;

namespace Core.Security;

public static class PasswordHasher
{
    private const int SaltSize = 16; // 128-bit
    private const int KeySize = 32; // 256-bit
    private const int Iterations = 100_000;

    public static void CreateHash(string password, out string hash, out string salt)
    {
        var saltBytes = RandomNumberGenerator.GetBytes(SaltSize);
        var keyBytes = Rfc2898DeriveBytes.Pbkdf2(
            Encoding.UTF8.GetBytes(password),
            saltBytes,
            Iterations,
            HashAlgorithmName.SHA256,
            KeySize
        );

        hash = Convert.ToBase64String(keyBytes);
        salt = Convert.ToBase64String(saltBytes);
    }

    private static readonly byte[] DummySalt = RandomNumberGenerator.GetBytes(SaltSize);

    /// <summary>
    /// Radi isti (spori) PBKDF2 posao kao Verify, bez rezultata. Koristi se kad korisnik ne postoji,
    /// da odgovor traje isto kao za postojeći nalog (inače se po vremenu može otkriti da li email postoji).
    /// </summary>
    public static void SimulateVerify(string password)
    {
        Rfc2898DeriveBytes.Pbkdf2(
            Encoding.UTF8.GetBytes(password),
            DummySalt,
            Iterations,
            HashAlgorithmName.SHA256,
            KeySize
        );
    }

    public static bool Verify(string password, string hash, string salt)
    {
        var saltBytes = Convert.FromBase64String(salt);
        var keyBytes = Rfc2898DeriveBytes.Pbkdf2(
            Encoding.UTF8.GetBytes(password),
            saltBytes,
            Iterations,
            HashAlgorithmName.SHA256,
            KeySize
        );

        return CryptographicOperations.FixedTimeEquals(
            keyBytes,
            Convert.FromBase64String(hash)
        );
    }
}
