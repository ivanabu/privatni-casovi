using System.Security.Claims;

namespace API.Extensions;

public static class Roles
{
    public const string Admin = "admin";
    public const string Nastavnik = "nastavnik";
    public const string Ucenik = "ucenik";

    /// <summary>Uloge koje korisnik smije sam izabrati (registracija / promjena profila).</summary>
    public static readonly string[] SelfAssignable = { Ucenik, Nastavnik };

    public static bool IsSelfAssignable(string? role) =>
        role != null && SelfAssignable.Contains(role.Trim().ToLowerInvariant());
}

public static class RateLimitPolicies
{
    /// <summary>Prijava, registracija, refresh: 30 zahtjeva u minuti po IP adresi.</summary>
    public const string Auth = "auth";

    /// <summary>Slanje verifikacionog koda na unesenu adresu: 20 zahtjeva na sat po IP adresi.</summary>
    public const string Email = "email";

    /// <summary>Zahtjev za reset lozinke: 10 zahtjeva na sat po IP adresi (odvojeno od verifikacije).</summary>
    public const string Reset = "reset";

    /// <summary>Slanje poruka: 30 u minuti po korisniku.</summary>
    public const string Poruke = "poruke";

    /// <summary>Javne liste (nastavnici): 120 zahtjeva u minuti po IP adresi.</summary>
    public const string Javno = "javno";
}

public static class ClaimsPrincipalExtensions
{
    public static int? GetUserId(this ClaimsPrincipal user)
    {
        var idValue = user.FindFirstValue(ClaimTypes.NameIdentifier);
        return int.TryParse(idValue, out var id) ? id : null;
    }

    public static bool IsAdmin(this ClaimsPrincipal user) => user.IsInRole(Roles.Admin);
}
