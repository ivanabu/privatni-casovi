namespace Core.Entities;

/// <summary>
/// Kratkotrajni kodovi i tokeni (verifikacija emaila, reset lozinke).
/// Čuvaju se u bazi da bi preživjeli restart/deploy aplikacije.
/// U bazi je samo SHA-256 hash koda, nikad sam kod.
/// </summary>
public class AuthCode
{
    public int Id { get; set; }
    public string Purpose { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string CodeHash { get; set; } = string.Empty;
    public int Attempts { get; set; }
    public DateTime ExpiresAt { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public static class AuthCodePurpose
{
    /// <summary>4-cifreni kod poslat emailom pri registraciji.</summary>
    public const string EmailVerification = "email_verification";

    /// <summary>Oznaka da je email potvrđen i da registracija može da se završi.</summary>
    public const string EmailVerified = "email_verified";

    /// <summary>Token iz linka za reset lozinke.</summary>
    public const string PasswordReset = "password_reset";
}
