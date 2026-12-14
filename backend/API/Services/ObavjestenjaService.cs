using API.Extensions;
using Core.Entities;
using EFCore.Data;
using Microsoft.EntityFrameworkCore;

namespace API.Services;

/// <summary>
/// Stranica "Obavještenja" i broj na ikonici aplikacije.
/// Lična obavještenja (rezervacije) se čuvaju u aplikaciji i šalju kao push, pa korisnik
/// vidi šta se desilo i kad nije dozvolio push ili ga je propustio.
/// </summary>
public class ObavjestenjaService
{
    private readonly AppDbContext _context;
    private readonly PushNotificationService _push;
    private readonly ILogger<ObavjestenjaService> _logger;

    public ObavjestenjaService(AppDbContext context, PushNotificationService push, ILogger<ObavjestenjaService> logger)
    {
        _context = context;
        _push = push;
        _logger = logger;
    }

    /// <summary>
    /// Sačuva lično obavještenje i pošalje push sa ukupnim brojem za ikonicu aplikacije.
    /// Ako upis u bazu ne uspije, push se ipak šalje (kao i prije uvođenja obavještenja).
    /// </summary>
    public async Task ObavijestiAsync(int userId, string naslov, string tekst, string link)
    {
        var obavjestenje = new Obavjestenje
        {
            PrimalacId = userId,
            Naslov = Skrati(naslov, 120),
            Sadrzaj = Skrati(tekst, 2000),
            Link = link,
            LinkTekst = link.StartsWith("/rezervacije") ? "Otvori termine" : "Otvori",
            Publika = ObavjestenjePublika.Svi,
            Datum = DateTime.UtcNow,
            SlanjeZavrseno = true,
        };
        try
        {
            _context.Obavjestenja.Add(obavjestenje);
            await _context.SaveChangesAsync();
        }
        catch (Exception ex)
        {
            // Neuspjeli upis se uklanja iz praćenja: pozadinski servis šalje više obavještenja
            // kroz isti DbContext, pa bi ga inače svaki sljedeći SaveChanges ponovo pokušao i pao
            _context.Entry(obavjestenje).State = EntityState.Detached;
            _logger.LogWarning(ex, "Lično obavještenje korisniku {UserId} nije sačuvano", userId);
        }

        await _push.SendToUserAsync(userId, naslov, tekst, link, await BrojZaIkonicuAsync(userId));
    }

    /// <summary>Objave za korisnikovu grupu + njegova lična obavještenja (admin vidi sve objave).</summary>
    public IQueryable<Obavjestenje> ZaKorisnika(User korisnik) =>
        korisnik.Uloga == Roles.Admin
            ? _context.Obavjestenja.Where(o => o.PrimalacId == null || o.PrimalacId == korisnik.Id)
            : _context.Obavjestenja.Where(o =>
                o.PrimalacId == korisnik.Id
                || (o.PrimalacId == null && (o.Publika == ObavjestenjePublika.Svi || o.Publika == korisnik.Uloga)));

    /// <summary>
    /// Novo je sve poslije poslednjeg pregleda. Ko još nije otvarao obavještenja, vidi kao nova
    /// ona od registracije — uz dan rezerve, jer su neki stariji nalozi (i test podaci)
    /// upisani po lokalnom, a ne UTC vremenu.
    /// </summary>
    public static DateTime ProcitanoDo(User korisnik) =>
        korisnik.ObavjestenjaProcitanaDo ?? korisnik.CreatedAt.AddDays(-1);

    public Task<int> BrojNeprocitanihAsync(User korisnik)
    {
        var od = ProcitanoDo(korisnik);
        return ZaKorisnika(korisnik).CountAsync(o =>
            o.PrimalacId != null ? !o.Procitano : o.Datum > od);
    }

    /// <summary>
    /// Označava pročitanim lična obavještenja (sva su o rezervacijama), a po izboru i objave.
    /// "Termini" označava samo lična — objave admina ostaju nove dok se ne otvori "Obavještenja".
    /// </summary>
    public async Task OznaciProcitanoAsync(User korisnik, bool iObjave)
    {
        await _context.Obavjestenja
            .Where(o => o.PrimalacId == korisnik.Id && !o.Procitano)
            .ExecuteUpdateAsync(s => s.SetProperty(o => o.Procitano, true));
        if (iObjave)
        {
            korisnik.ObavjestenjaProcitanaDo = DateTime.UtcNow;
            await _context.SaveChangesAsync();
        }
    }

    /// <summary>Broj na ikonici aplikacije: nepročitane poruke + nepročitana obavještenja.</summary>
    public async Task<int?> BrojZaIkonicuAsync(int userId)
    {
        try
        {
            var korisnik = await _context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId);
            if (korisnik is null) return null;
            var poruke = await _context.Poruke.CountAsync(p => p.PrimalacId == userId && !p.Procitana);
            return poruke + await BrojNeprocitanihAsync(korisnik);
        }
        catch (Exception ex)
        {
            // Bez broja push i dalje ide, samo se ikonica ne mijenja
            _logger.LogWarning(ex, "Broj za ikonicu korisnika {UserId} nije izračunat", userId);
            return null;
        }
    }

    /// <summary>
    /// Lična obavještenja starija od ovoga brišu se automatski (RezervacijeRokoviService, jednom dnevno),
    /// da tabela ne raste beskonačno. Objave admina ostaju zbog istorije slanja.
    /// </summary>
    public static readonly TimeSpan CuvanjeLicnih = TimeSpan.FromDays(90);

    public Task<int> ObrisiStaraLicnaAsync()
    {
        var granica = DateTime.UtcNow - CuvanjeLicnih;
        return _context.Obavjestenja
            .Where(o => o.PrimalacId != null && o.Datum < granica)
            .ExecuteDeleteAsync();
    }

    private static string Skrati(string s, int max) => s.Length <= max ? s : s[..(max - 1)] + "…";
}
