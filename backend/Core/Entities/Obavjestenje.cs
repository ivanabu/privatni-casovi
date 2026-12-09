namespace Core.Entities;

/// <summary>
/// Obavještenje na stranici "Obavještenja". Dvije vrste:
///  - objava admina (PrimalacId = null) za sve nastavnike, sve učenike ili sve — novosti u aplikaciji;
///  - lično obavještenje jednom korisniku (PrimalacId zadat) — nova rezervacija, potvrda, otkazivanje…
/// </summary>
public class Obavjestenje
{
    public int Id { get; set; }
    public string Naslov { get; set; } = string.Empty;
    public string Sadrzaj { get; set; } = string.Empty;
    /// <summary>https:// adresa ili putanja u aplikaciji (npr. /nastavnici)</summary>
    public string? Link { get; set; }
    public string? LinkTekst { get; set; }
    /// <summary>"svi", "nastavnik" ili "ucenik"</summary>
    public string Publika { get; set; } = ObavjestenjePublika.Svi;
    public DateTime Datum { get; set; }
    /// <summary>Admin koji je poslao objavu; 0 za lična obavještenja koja šalje sistem.</summary>
    public int PoslaoId { get; set; }
    /// <summary>Korisnik kome je lično obavještenje namijenjeno (null = objava za grupu).</summary>
    public int? PrimalacId { get; set; }
    public User? Primalac { get; set; }
    /// <summary>
    /// Samo za lična obavještenja: pročitano je kad korisnik otvori "Obavještenja" ili "Termini"
    /// (termin je tada pogledao/obradio). Objave se broje po User.ObavjestenjaProcitanaDo.
    /// </summary>
    public bool Procitano { get; set; }

    // Ishod slanja, za istoriju u admin panelu
    public bool SaljePush { get; set; }
    public bool SaljeEmail { get; set; }
    public int BrojPrimalaca { get; set; }
    public int PushPoslato { get; set; }
    public int EmailPoslato { get; set; }
    public bool SlanjeZavrseno { get; set; }
}

public static class ObavjestenjePublika
{
    public const string Svi = "svi";
    public const string Nastavnici = "nastavnik";
    public const string Ucenici = "ucenik";
    public static readonly string[] Sve = { Svi, Nastavnici, Ucenici };
}
