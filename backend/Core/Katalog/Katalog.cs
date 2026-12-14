using System.Globalization;
using System.Text;

namespace Core.Katalog;

/// <summary>
/// Predmeti koje nastavnik smije izabrati. Ranije je backend prihvatao bilo koji naziv i od njega
/// pravio novi predmet, a sitemap od toga javne landing stranice (/casovi/{predmet}) — otvoreno za spam.
///
/// MORA odgovarati listama PREDMETI, INSTRUMENTI i PRIPREME (label) u web/src/app/models/models.ts.
/// Predmet koji već postoji u bazi (npr. "Muzika" iz početnih podataka, ili predmet koji je dodao admin
/// preko POST /api/predmeti) je takođe dozvoljen. Novi predmet za sve: dodati ga ovdje i na frontendu.
/// </summary>
public static class PredmetiKatalog
{
    /// <summary>
    /// Samo školski/fakultetski predmeti (bez instrumenata i priprema). Frontend landing stranice
    /// /casovi/{predmet} postoje samo za njih, pa ih samo za njih pravi i sitemap.
    /// </summary>
    public static readonly IReadOnlyList<string> Predmeti = new[]
    {
        "Matematika", "Fizika", "Hemija", "Biologija",
        "Engleski jezik", "Njemački jezik", "Francuski jezik", "Italijanski jezik", "Ruski jezik",
        "Srpski jezik", "Crnogorski jezik",
        "Informatika", "Programiranje", "Istorija", "Geografija", "Ekonomija",
        "Pravo", "Elektrotehnika", "Mašinstvo", "Medicina", "Farmacija",
    };

    private static readonly HashSet<string> PredmetKljucevi = Predmeti.Select(KatalogTekst.Kljuc).ToHashSet();

    public static bool JePredmet(string? naziv) => PredmetKljucevi.Contains(KatalogTekst.Kljuc(naziv));

    public static readonly IReadOnlyList<string> Nazivi = Predmeti.Concat(new[]
    {
        // INSTRUMENTI
        "Klavir", "Gitara", "Violina", "Violončelo", "Bubnjevi", "Flauta", "Saksofon", "Truba",
        "Klarinet", "Harmonika", "Bas gitara", "Ukulele",
        // PRIPREME (label)
        "Prijemni ispit", "Maturski ispit",
    }).ToArray();

    private static readonly Dictionary<string, string> PoKljucu =
        Nazivi.ToDictionary(KatalogTekst.Kljuc, n => n);

    /// <summary>Tačan (kanonski) naziv iz kataloga, ili null ako naziv nije u katalogu.</summary>
    public static string? Pronadji(string? naziv) =>
        PoKljucu.TryGetValue(KatalogTekst.Kljuc(naziv), out var tacan) ? tacan : null;
}

/// <summary>Gradovi iz liste GRADOVI na frontendu (+ Plav i Zeta) — samo oni ulaze u sitemap.</summary>
public static class GradoviKatalog
{
    public static readonly IReadOnlyList<string> Nazivi = new[]
    {
        "Podgorica", "Nikšić", "Herceg Novi", "Bijelo Polje", "Bar", "Budva", "Cetinje", "Kotor",
        "Berane", "Tivat", "Pljevlja", "Ulcinj", "Danilovgrad", "Rožaje", "Kolašin", "Mojkovac",
        "Žabljak", "Šavnik", "Plužine", "Andrijevica", "Petnjica", "Gusinje", "Tuzi", "Plav", "Zeta",
    };

    private static readonly Dictionary<string, string> PoKljucu =
        Nazivi.ToDictionary(KatalogTekst.Kljuc, n => n);

    /// <summary>Tačan naziv grada, ili null ako grad nije na listi (npr. slobodan tekst).</summary>
    public static string? Pronadji(string? naziv) =>
        PoKljucu.TryGetValue(KatalogTekst.Kljuc(naziv), out var tacan) ? tacan : null;
}

public static class KatalogTekst
{
    /// <summary>
    /// Ključ za poređenje naziva: mala slova, bez kvačica (č→c, đ→dj), "široki" znakovi svedeni na
    /// obične, višestruki razmaci kao jedan. Isto pravilo kao normalizujTekst() na frontendu.
    /// </summary>
    public static string Kljuc(string? tekst)
    {
        if (string.IsNullOrWhiteSpace(tekst)) return string.Empty;

        var mala = tekst.Normalize(NormalizationForm.FormKC).ToLowerInvariant().Replace("đ", "dj");
        var sb = new StringBuilder(mala.Length);
        var razmak = false;
        foreach (var c in mala.Normalize(NormalizationForm.FormD))
        {
            if (CharUnicodeInfo.GetUnicodeCategory(c) == UnicodeCategory.NonSpacingMark) continue;
            if (char.IsWhiteSpace(c))
            {
                razmak = sb.Length > 0;
                continue;
            }
            if (razmak) sb.Append(' ');
            razmak = false;
            sb.Append(c);
        }
        return sb.ToString();
    }
}
