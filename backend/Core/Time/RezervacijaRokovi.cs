using Core.Entities;

namespace Core.Time;

/// <summary>Rokovi vezani za rezervaciju, računati po crnogorskom vremenu.</summary>
public static class RezervacijaRokovi
{
    /// <summary>
    /// Zahtjev mora biti potvrđen najkasnije sat vremena prije početka časa, inače ističe.
    /// Isto važi za zakazivanje: termin se može zatražiti najkasnije sat vremena unaprijed.
    /// </summary>
    public static readonly TimeSpan RokZaPotvrdu = TimeSpan.FromHours(1);

    public static DateTime? RokZaPotvrduUtc(Rezervacija r) =>
        LokalnoVrijeme.PocetakUtc(r.Datum, r.Vrijeme) - RokZaPotvrdu;

    public static DateTime? KrajUtc(Rezervacija r) =>
        LokalnoVrijeme.PocetakUtc(r.Datum, r.Vrijeme)?.AddMinutes(r.Trajanje);

    public static bool JeProsaoRokZaPotvrdu(Rezervacija r, DateTime nowUtc) =>
        RokZaPotvrduUtc(r) is DateTime rok && rok <= nowUtc;

    /// <summary>Koliko prije početka online časa nastavnik dobija podsjetnik ako link još nije dodat.</summary>
    public static readonly TimeSpan PodsjetnikZaLinkPrije = TimeSpan.FromHours(1);

    /// <summary>Od početka ovog roka pa do kraja časa nastavniku može otići podsjetnik za link.</summary>
    public static bool JeVrijemeZaPodsjetnikZaLink(Rezervacija r, DateTime nowUtc) =>
        LokalnoVrijeme.PocetakUtc(r.Datum, r.Vrijeme) is DateTime pocetak
        && pocetak - PodsjetnikZaLinkPrije <= nowUtc
        && nowUtc < pocetak.AddMinutes(r.Trajanje);
}
