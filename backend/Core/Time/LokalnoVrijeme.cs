namespace Core.Time;

/// <summary>
/// Vrijeme časova je zadato po crnogorskom vremenu (npr. "15:00"), a server radi u UTC-u.
/// Ova klasa pretvara datum + vrijeme rezervacije u tačan trenutak (UTC).
/// </summary>
public static class LokalnoVrijeme
{
    public static readonly TimeZoneInfo Zona = PronadjiZonu();

    // Isti nazivi i redoslijed kao na frontendu (JavaScript getDay(): 0 = nedjelja)
    private static readonly string[] NaziviDana =
    {
        "Nedjelja", "Ponedeljak", "Utorak", "Srijeda", "Četvrtak", "Petak", "Subota"
    };

    /// <summary>
    /// Kalendarski datum časa po lokalnom vremenu. Frontend šalje datum kao UTC trenutak
    /// (npr. lokalno podne ili ponoć), pa ga prvo vraćamo u lokalnu zonu.
    /// </summary>
    public static DateTime LokalniDatum(DateTime datum)
    {
        var utc = datum.Kind == DateTimeKind.Utc ? datum : DateTime.SpecifyKind(datum, DateTimeKind.Utc);
        return TimeZoneInfo.ConvertTimeFromUtc(utc, Zona).Date;
    }

    /// <summary>Početak časa kao UTC trenutak, ili null ako vrijeme nije ispravno (npr. "15:00").</summary>
    public static DateTime? PocetakUtc(DateTime datum, string? vrijeme)
    {
        if (!TryParseVrijeme(vrijeme, out var vrijemeDana)) return null;

        var lokalno = DateTime.SpecifyKind(LokalniDatum(datum).Add(vrijemeDana), DateTimeKind.Unspecified);

        // Pri prelasku na ljetnje računanje vremena jedan sat ne postoji (02:00–03:00)
        if (Zona.IsInvalidTime(lokalno)) lokalno = lokalno.AddHours(1);

        return TimeZoneInfo.ConvertTimeToUtc(lokalno, Zona);
    }

    public static string NazivDana(DateTime lokalniDatum) => NaziviDana[(int)lokalniDatum.DayOfWeek];

    public static bool TryParseVrijeme(string? vrijeme, out TimeSpan rezultat)
    {
        rezultat = default;
        if (string.IsNullOrWhiteSpace(vrijeme)) return false;
        if (!TimeSpan.TryParse(vrijeme.Trim(), out var t)) return false;
        if (t < TimeSpan.Zero || t >= TimeSpan.FromDays(1)) return false;
        rezultat = t;
        return true;
    }

    private static TimeZoneInfo PronadjiZonu()
    {
        foreach (var id in new[] { "Europe/Podgorica", "Europe/Belgrade", "Central European Standard Time" })
        {
            try { return TimeZoneInfo.FindSystemTimeZoneById(id); }
            catch (TimeZoneNotFoundException) { }
            catch (InvalidTimeZoneException) { }
        }

        // Rezerva ako u kontejneru nema baze vremenskih zona: CET/CEST po EU pravilima
        var pocetakLjetnjeg = TimeZoneInfo.TransitionTime.CreateFloatingDateRule(
            new DateTime(1, 1, 1, 2, 0, 0), 3, 5, DayOfWeek.Sunday);
        var krajLjetnjeg = TimeZoneInfo.TransitionTime.CreateFloatingDateRule(
            new DateTime(1, 1, 1, 3, 0, 0), 10, 5, DayOfWeek.Sunday);
        var pravilo = TimeZoneInfo.AdjustmentRule.CreateAdjustmentRule(
            DateTime.MinValue.Date, DateTime.MaxValue.Date, TimeSpan.FromHours(1), pocetakLjetnjeg, krajLjetnjeg);

        return TimeZoneInfo.CreateCustomTimeZone(
            "CET-CEST", TimeSpan.FromHours(1), "Srednjeevropsko vrijeme", "CET", "CEST",
            new[] { pravilo });
    }
}
