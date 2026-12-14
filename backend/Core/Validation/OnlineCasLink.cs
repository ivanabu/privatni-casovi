using Core.Exceptions;

namespace Core.Validation;

/// <summary>
/// Link za online čas: samo https adrese poznatih servisa za video pozive.
/// Link vidi učenik i otvara ga jednim klikom, pa proizvoljna adresa (npr. lažna stranica za
/// prijavu ili fajl za preuzimanje) ne smije proći.
/// </summary>
public static class OnlineCasLink
{
    public const int MaxDuzina = 500;

    /// <summary>Domen servisa; dozvoljeni su i njegovi poddomeni (npr. us02web.zoom.us).</summary>
    private static readonly string[] DozvoljeniServisi =
    {
        "zoom.us",
        "meet.google.com",
        "teams.microsoft.com",
        "teams.live.com",
        "meet.jit.si",
        "whereby.com",
        "webex.com",
        "join.skype.com",
    };

    public const string Opis = "Zoom, Google Meet, Microsoft Teams, Jitsi, Whereby, Webex ili Skype";

    /// <summary>Vraća očišćen link, ili null kad je prazan (brisanje linka). Neispravan link baca NevazeciZahtjevException.</summary>
    public static string? Normalizuj(string? link)
    {
        if (string.IsNullOrWhiteSpace(link)) return null;
        link = link.Trim();
        if (link.Length > MaxDuzina)
            throw new NevazeciZahtjevException("Link je predugačak.");
        if (link.Any(c => char.IsWhiteSpace(c) || char.IsControl(c)) ||
            !Uri.TryCreate(link, UriKind.Absolute, out var uri) ||
            uri.Scheme != Uri.UriSchemeHttps || !uri.IsDefaultPort || !string.IsNullOrEmpty(uri.UserInfo))
        {
            throw new NevazeciZahtjevException("Link mora biti https adresa, npr. https://meet.google.com/abc-defg-hij");
        }

        var host = uri.IdnHost.ToLowerInvariant();
        if (!DozvoljeniServisi.Any(d => host == d || host.EndsWith("." + d, StringComparison.Ordinal)))
            throw new NevazeciZahtjevException($"Link mora biti od servisa za video pozive: {Opis}.");

        return uri.AbsoluteUri;
    }
}
