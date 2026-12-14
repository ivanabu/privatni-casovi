namespace Core.Entities;

/// <summary>Dozvoljeni statusi rezervacije i pravila prelaza između njih.</summary>
public static class RezervacijaStatus
{
    public const string NaCekanju = "na_cekanju";
    public const string Potvrdjeno = "potvrdjeno";
    public const string Otkazano = "otkazano";
    public const string Zavrseno = "zavrseno";

    /// <summary>Zahtjev koji nastavnik nije potvrdio na vrijeme. Postavlja ga samo sistem.</summary>
    public const string Istekao = "istekao";

    public static readonly IReadOnlySet<string> Svi =
        new HashSet<string>(StringComparer.OrdinalIgnoreCase) { NaCekanju, Potvrdjeno, Otkazano, Zavrseno, Istekao };

    /// <summary>Statusi koje korisnik smije sam da postavi (istekao postavlja samo sistem).</summary>
    public static readonly IReadOnlySet<string> Korisnicki =
        new HashSet<string>(StringComparer.OrdinalIgnoreCase) { NaCekanju, Potvrdjeno, Otkazano, Zavrseno };

    public static bool JeValidan(string? status) => status != null && Svi.Contains(status);

    public static bool JeValidanZaKorisnika(string? status) => status != null && Korisnicki.Contains(status);

    /// <summary>
    /// na_cekanju → potvrdjeno | otkazano | istekao
    /// potvrdjeno → otkazano | zavrseno
    /// otkazano, zavrseno, istekao → (konačni statusi, ne mijenjaju se)
    /// Isti status je dozvoljen (idempotentno).
    /// </summary>
    public static bool JeDozvoljenPrelaz(string? trenutni, string novi)
    {
        var od = string.IsNullOrWhiteSpace(trenutni) ? NaCekanju : trenutni.Trim().ToLowerInvariant();
        var ka = novi.Trim().ToLowerInvariant();
        if (od == ka) return true;

        return od switch
        {
            NaCekanju => ka is Potvrdjeno or Otkazano or Istekao,
            Potvrdjeno => ka is Otkazano or Zavrseno,
            _ => false
        };
    }
}
