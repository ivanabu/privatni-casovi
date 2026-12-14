using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;
using System.Xml;
using Core.Interfaces;
using Core.Katalog;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Caching.Memory;

namespace API.Controllers;

// Sitemap se generiše iz baze, tako da svaki profil nastavnika automatski ulazi u njega.
// Frontend (Vercel) prosljeđuje https://www.privatnicasovi.me/sitemap.xml na ovaj endpoint.
[ApiController]
public class SitemapController : ControllerBase
{
    private static readonly (string Path, string ChangeFreq, string Priority)[] StaticPages =
    {
        ("/", "weekly", "1.0"),
        ("/nastavnici", "daily", "0.9"),
        ("/uslovi-koristenja", "yearly", "0.2"),
        ("/politika-privatnosti", "yearly", "0.2"),
    };

    private const string SitemapNs = "http://www.sitemaps.org/schemas/sitemap/0.9";

    // Sitemap čitaju samo botovi, a pravi se iz svih nastavnika — sat vremena keša je dovoljno svjež,
    // a baza se ne opterećuje ni kad ga neko traži stotinama puta
    private const string CacheKey = "sitemap.xml";
    private static readonly TimeSpan CacheTrajanje = TimeSpan.FromHours(1);

    private readonly INastavnikService _nastavnici;
    private readonly IConfiguration _configuration;
    private readonly IMemoryCache _cache;

    public SitemapController(INastavnikService nastavnici, IConfiguration configuration, IMemoryCache cache)
    {
        _nastavnici = nastavnici;
        _configuration = configuration;
        _cache = cache;
    }

    [HttpGet("/sitemap.xml")]
    [HttpHead("/sitemap.xml")]
    [ResponseCache(Duration = 3600)]
    public async Task<IActionResult> Get()
    {
        var xml = await _cache.GetOrCreateAsync(CacheKey, async e =>
        {
            e.AbsoluteExpirationRelativeToNow = CacheTrajanje;
            return await NapraviAsync();
        });
        return File(xml!, "application/xml; charset=utf-8");
    }

    private async Task<byte[]> NapraviAsync()
    {
        var baseUrl = (_configuration["FrontendUrl"] ?? "https://www.privatnicasovi.me").TrimEnd('/');
        // Samo nastavnici koji nešto nude: profil bez ijednog predmeta je prazna stranica za pretragu
        // (frontend mu postavlja noindex), pa ne ide ni u sitemap
        var nastavnici = (await _nastavnici.GetAllAsync())
            .Where(n => n.NastavnikPredmeti.Any(np => np.Predmet != null && !string.IsNullOrWhiteSpace(np.Predmet.Naziv)))
            .ToList();

        var settings = new XmlWriterSettings { Encoding = new UTF8Encoding(false), Indent = true };
        using var stream = new MemoryStream();
        using (var writer = XmlWriter.Create(stream, settings))
        {
            writer.WriteStartDocument();
            writer.WriteStartElement("urlset", SitemapNs);

            foreach (var page in StaticPages)
            {
                WriteUrl(writer, baseUrl + page.Path, page.ChangeFreq, page.Priority);
            }

            // Javni ID profila na frontendu je "n{id}" (ruta /nastavnik/:id)
            foreach (var n in nastavnici.OrderBy(n => n.Id))
            {
                WriteUrl(writer, $"{baseUrl}/nastavnik/n{n.Id.ToString(CultureInfo.InvariantCulture)}", "weekly", "0.8");
            }

            // Landing stranice /casovi/{predmet} i /casovi/{predmet}/{grad} – samo one koje imaju nastavnike.
            // Grad ulazi samo ako je sa liste gradova: grad je slobodan tekst u profilu, pa bi inače
            // bilo ko mogao napraviti javnu stranicu /casovi/matematika/<bilo-sta>.
            // (Predmeti su već ograničeni na katalog pri čuvanju profila.)
            var parovi = nastavnici
                .SelectMany(n => n.NastavnikPredmeti
                    // Instrumenti i pripreme (Gitara, Prijemni ispit) nemaju landing stranicu na frontendu
                    .Where(np => np.Predmet != null && PredmetiKatalog.JePredmet(np.Predmet.Naziv))
                    .Select(np => (Predmet: Slugify(np.Predmet.Naziv), Grad: Slugify(GradoviKatalog.Pronadji(n.User?.Grad) ?? ""))))
                .Where(p => p.Predmet.Length > 0)
                .Distinct()
                .ToList();

            foreach (var predmet in parovi.Select(p => p.Predmet).Distinct().OrderBy(p => p, StringComparer.Ordinal))
            {
                WriteUrl(writer, $"{baseUrl}/casovi/{predmet}", "weekly", "0.9");
            }

            foreach (var (predmet, grad) in parovi.Where(p => p.Grad.Length > 0)
                         .OrderBy(p => p.Predmet, StringComparer.Ordinal).ThenBy(p => p.Grad, StringComparer.Ordinal))
            {
                WriteUrl(writer, $"{baseUrl}/casovi/{predmet}/{grad}", "weekly", "0.9");
            }

            writer.WriteEndElement();
            writer.WriteEndDocument();
        }

        return stream.ToArray();
    }

    // Mora davati isti rezultat kao slugify() u web/src/app/utils/seo-slug.ts
    internal static string Slugify(string value)
    {
        var lower = value.ToLowerInvariant().Replace("đ", "dj");
        var sb = new StringBuilder(lower.Length);
        foreach (var c in lower.Normalize(NormalizationForm.FormD))
        {
            if (CharUnicodeInfo.GetUnicodeCategory(c) != UnicodeCategory.NonSpacingMark)
                sb.Append(c);
        }
        return Regex.Replace(sb.ToString(), "[^a-z0-9]+", "-").Trim('-');
    }

    private static void WriteUrl(XmlWriter writer, string loc, string changeFreq, string priority)
    {
        writer.WriteStartElement("url", SitemapNs);
        writer.WriteElementString("loc", SitemapNs, loc);
        writer.WriteElementString("changefreq", SitemapNs, changeFreq);
        writer.WriteElementString("priority", SitemapNs, priority);
        writer.WriteEndElement();
    }
}
