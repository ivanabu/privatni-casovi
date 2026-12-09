using API.Extensions;
using API.Services;
using Core.Entities;
using Core.Interfaces;
using EFCore.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace API.Controllers;

/// <summary>
/// Stranica "Obavještenja": objave koje admin šalje grupama (uvijek u aplikaciji, po izboru
/// i push i email) i lična obavještenja o rezervacijama (upisuje ih ObavjestenjaService).
/// </summary>
[ApiController]
[Authorize]
public class ObavjestenjaController : ControllerBase
{
    // Gmail nalog za slanje ima dnevni limit (zvanično ~500 primalaca, preko SMTP-a često i manje)
    // za SVE emailove zajedno, u kliznom prozoru od 24 sata. Objave admina zato smiju potrošiti najviše
    // ovoliko u zadnja 24 sata (zbir svih objava), da uvijek ostane rezerva za verifikacione kodove,
    // reset lozinke i emailove o rezervacijama i terminima.
    // Može se promijeniti bez novog koda: Obavjestenja__MaxEmailovaPoDanu na serveru
    // (npr. kad masovni emailovi pređu na servis za newslettere).
    public const int PodrazumijevaniMaxEmailovaPoDanu = 200;
    private static readonly TimeSpan PauzaIzmedjuEmailova = TimeSpan.FromSeconds(1);

    private readonly AppDbContext _context;
    private readonly ObavjestenjaService _obavjestenja;
    private readonly ITransactionRunner _transactions;
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly IConfiguration _configuration;
    private readonly ILogger<ObavjestenjaController> _logger;

    public ObavjestenjaController(
        AppDbContext context,
        ObavjestenjaService obavjestenja,
        ITransactionRunner transactions,
        IServiceScopeFactory scopeFactory,
        IConfiguration configuration,
        ILogger<ObavjestenjaController> logger)
    {
        _context = context;
        _obavjestenja = obavjestenja;
        _transactions = transactions;
        _scopeFactory = scopeFactory;
        _configuration = configuration;
        _logger = logger;
    }

    /// <param name="Licno">Lično obavještenje (rezervacija), a ne objava admina.</param>
    public record ObavjestenjeDto(
        int Id, string Naslov, string Sadrzaj, string? Link, string? LinkTekst, DateTime Datum, bool Novo, bool Licno);

    public record ObavjestenjaOdgovor(int Neprocitano, List<ObavjestenjeDto> Stavke);

    public record AdminObavjestenjeDto(
        int Id, string Naslov, string Sadrzaj, string? Link, string? LinkTekst, string Publika, DateTime Datum,
        bool SaljePush, bool SaljeEmail, int BrojPrimalaca, int PushPoslato, int EmailPoslato, bool SlanjeZavrseno,
        bool Prekinuto = false);

    // Slanje 400 emailova traje ~7 min; ako nije završeno ni poslije 2 h, backend je restartovan usred slanja
    private static readonly TimeSpan MaxTrajanjeSlanja = TimeSpan.FromHours(2);

    public class NovoObavjestenjeRequest
    {
        public string Naslov { get; set; } = string.Empty;
        public string Sadrzaj { get; set; } = string.Empty;
        public string? Link { get; set; }
        public string? LinkTekst { get; set; }
        public string Publika { get; set; } = ObavjestenjePublika.Svi;
        public bool Push { get; set; }
        public bool Email { get; set; }
    }

    // ───────────────────────── korisnici ─────────────────────────

    [HttpGet("api/obavjestenja")]
    public async Task<ActionResult<ObavjestenjaOdgovor>> GetMoja()
    {
        var korisnik = await TrenutniKorisnikAsync();
        if (korisnik is null) return Unauthorized();
        var procitanoDo = ObavjestenjaService.ProcitanoDo(korisnik);

        var stavke = await _obavjestenja.ZaKorisnika(korisnik)
            .OrderByDescending(o => o.Datum)
            .Take(50)
            .Select(o => new ObavjestenjeDto(o.Id, o.Naslov, o.Sadrzaj, o.Link, o.LinkTekst, o.Datum,
                o.PrimalacId != null ? !o.Procitano : o.Datum > procitanoDo, o.PrimalacId != null))
            .ToListAsync();

        return new ObavjestenjaOdgovor(await _obavjestenja.BrojNeprocitanihAsync(korisnik), stavke);
    }

    [HttpGet("api/obavjestenja/broj")]
    public async Task<ActionResult<object>> GetBrojNeprocitanih()
    {
        var korisnik = await TrenutniKorisnikAsync();
        if (korisnik is null) return Unauthorized();
        return Ok(new { neprocitano = await _obavjestenja.BrojNeprocitanihAsync(korisnik) });
    }

    /// <param name="samoTermini">true kad korisnik otvori "Termini": pročitana su samo obavještenja o rezervacijama.</param>
    [HttpPost("api/obavjestenja/procitano")]
    public async Task<IActionResult> OznaciProcitano([FromQuery] bool samoTermini = false)
    {
        var korisnik = await TrenutniKorisnikAsync();
        if (korisnik is null) return Unauthorized();
        await _obavjestenja.OznaciProcitanoAsync(korisnik, iObjave: !samoTermini);
        return NoContent();
    }

    /// <summary>Da li korisnik prima emailove sa novostima (prekidač u podešavanjima profila).</summary>
    [HttpGet("api/obavjestenja/email-novosti")]
    public async Task<ActionResult<object>> GetEmailNovosti()
    {
        var korisnik = await TrenutniKorisnikAsync();
        if (korisnik is null) return Unauthorized();
        return Ok(new { prima = !korisnik.OdjavljenOdNovosti });
    }

    public record EmailNovostiRequest(bool Prima);

    [HttpPut("api/obavjestenja/email-novosti")]
    public async Task<IActionResult> SetEmailNovosti(EmailNovostiRequest dto)
    {
        var korisnik = await TrenutniKorisnikAsync();
        if (korisnik is null) return Unauthorized();
        korisnik.OdjavljenOdNovosti = !dto.Prima;
        await _context.SaveChangesAsync();
        return NoContent();
    }

    /// <summary>
    /// Link "Odjavite se" iz emaila. GET samo prikazuje potvrdu sa dugmetom: sigurnosni skeneri
    /// emailova (Outlook, antivirusi) sami otvaraju linkove, pa bi GET odjavljivao ljude bez klika.
    /// </summary>
    [HttpGet("api/obavjestenja/odjava")]
    [AllowAnonymous]
    public IActionResult OdjavaPotvrda([FromQuery] int u, [FromQuery] string? t)
    {
        if (!OdjavaToken.Provjeri(u, t, _configuration["Jwt:Key"] ?? ""))
            return BadRequest("Link za odjavu nije ispravan.");
        var akcija = $"/api/obavjestenja/odjava?u={u}&t={Uri.EscapeDataString(t!)}";
        return OdjavaStranica("Odjava od emailova sa novostima",
            $@"<p>Da li želite da prestanete da dobijate emailove sa novostima? Emailovi o rezervacijama i terminima i dalje stižu.</p>
<form method='post' action='{System.Net.WebUtility.HtmlEncode(akcija)}'>
<button type='submit' style='background:#2563eb;color:#fff;border:0;border-radius:8px;padding:12px 24px;font-weight:600;font-size:1rem;cursor:pointer'>Odjavi me</button>
</form>");
    }

    /// <summary>
    /// Stvarna odjava: dugme sa stranice iznad, ili "Otkaži pretplatu" u Gmail-u (RFC 8058,
    /// tijelo "List-Unsubscribe=One-Click"). Bez prijave — zaštićeno potpisom.
    /// </summary>
    [HttpPost("api/obavjestenja/odjava")]
    [AllowAnonymous]
    public async Task<IActionResult> OdjavaOdNovosti([FromQuery] int u, [FromQuery] string? t)
    {
        if (!OdjavaToken.Provjeri(u, t, _configuration["Jwt:Key"] ?? ""))
            return BadRequest("Link za odjavu nije ispravan.");

        var korisnik = await _context.Users.FindAsync(u);
        if (korisnik is not null && !korisnik.OdjavljenOdNovosti)
        {
            korisnik.OdjavljenOdNovosti = true;
            await _context.SaveChangesAsync();
        }

        var jedanKlik = Request.HasFormContentType && Request.Form["List-Unsubscribe"] == "One-Click";
        if (jedanKlik) return Ok();
        return OdjavaStranica("Odjavljeni ste",
            "<p>Više nećete dobijati emailove sa novostima. Emailovi o rezervacijama i terminima i dalje stižu.</p>" +
            "<p>Ponovo ih možete uključiti u podešavanjima profila.</p>");
    }

    private ContentResult OdjavaStranica(string naslov, string sadrzaj)
    {
        var frontendUrl = (_configuration["FrontendUrl"] ?? "https://www.privatnicasovi.me").TrimEnd('/');
        return Content($@"<!doctype html><html lang='sr'><head><meta charset='utf-8'>
<meta name='viewport' content='width=device-width, initial-scale=1'><title>{naslov} – Privatni Časovi</title></head>
<body style='font-family:sans-serif;max-width:480px;margin:64px auto;padding:0 24px;color:#374151'>
<h2 style='color:#1e3a5f'>{naslov}</h2>
{sadrzaj}
<p style='margin-top:32px'><a href='{frontendUrl}' style='color:#2563eb'>Nazad na Privatni Časovi</a></p>
</body></html>", "text/html; charset=utf-8");
    }

    // ───────────────────────── admin ─────────────────────────

    [HttpGet("api/admin/obavjestenja")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<List<AdminObavjestenjeDto>>> GetSve()
    {
        var granica = DateTime.UtcNow - MaxTrajanjeSlanja;
        return await _context.Obavjestenja
            .Where(o => o.PrimalacId == null) // samo objave, bez ličnih obavještenja o rezervacijama
            .OrderByDescending(o => o.Datum)
            .Take(100)
            .Select(o => new AdminObavjestenjeDto(o.Id, o.Naslov, o.Sadrzaj, o.Link, o.LinkTekst, o.Publika, o.Datum,
                o.SaljePush, o.SaljeEmail, o.BrojPrimalaca, o.PushPoslato, o.EmailPoslato,
                o.SlanjeZavrseno || o.Datum < granica,
                !o.SlanjeZavrseno && o.Datum < granica))
            .ToListAsync();
    }

    /// <summary>Koliko korisnika bi dobilo obavještenje — prikazuje se adminu prije slanja.</summary>
    [HttpGet("api/admin/obavjestenja/primaoci")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<object>> GetPrimaoci([FromQuery] string publika = ObavjestenjePublika.Svi)
    {
        if (!ObavjestenjePublika.Sve.Contains(publika)) return BadRequest(new { message = "Nepoznata publika." });
        var korisnici = Publika(_context.Users, publika);
        var ukupno = await korisnici.CountAsync();
        var saPushom = await korisnici.CountAsync(u => _context.PushSubscriptions.Any(p => p.UserId == u.Id));
        var saEmailom = await korisnici.CountAsync(u => !u.OdjavljenOdNovosti);
        var emailUToku = await EmailSlanjeUTokuAsync();
        // Admin panel prikazuje "Biće poslat prvim {maxEmailova} od {saEmailom} korisnika"
        var maxEmailova = emailUToku ? 0 : await PreostaloEmailovaAsync();
        return Ok(new { ukupno, saPushom, saEmailom, maxEmailova, dnevniLimitEmailova = DnevniLimitEmailova(), emailUToku });
    }

    [HttpPost("api/admin/obavjestenja")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<AdminObavjestenjeDto>> Posalji(NovoObavjestenjeRequest dto)
    {
        var naslov = dto.Naslov?.Trim() ?? "";
        var sadrzaj = dto.Sadrzaj?.Trim() ?? "";
        var link = string.IsNullOrWhiteSpace(dto.Link) ? null : dto.Link.Trim();
        var linkTekst = string.IsNullOrWhiteSpace(dto.LinkTekst) ? null : dto.LinkTekst.Trim();

        if (naslov.Length is 0 or > 120) return BadRequest(new { message = "Naslov je obavezan (do 120 znakova)." });
        if (sadrzaj.Length is 0 or > 2000) return BadRequest(new { message = "Sadržaj je obavezan (do 2000 znakova)." });
        if (linkTekst?.Length > 60) return BadRequest(new { message = "Tekst dugmeta može imati do 60 znakova." });
        if (!ObavjestenjePublika.Sve.Contains(dto.Publika)) return BadRequest(new { message = "Nepoznata publika." });
        if (link is not null && !DozvoljenLink(link))
            return BadRequest(new { message = "Link mora počinjati sa https:// ili biti putanja u aplikaciji (npr. /nastavnici)." });

        var adminId = User.GetUserId();
        if (adminId is null) return Unauthorized();

        // Provjera dnevnog limita i upis su pod istim lock-om, da dva istovremena slanja
        // (npr. dupli klik) ne prođu oba sa istim preostalim brojem emailova
        var (greska, obavjestenje, maxEmailova) = await _transactions.RunLockedAsync<(ActionResult? Greska, Obavjestenje? Novo, int Max)>("objava-admina", async () =>
        {
            var max = 0;
            if (dto.Email)
            {
                if (await EmailSlanjeUTokuAsync())
                    return (Conflict(new { message = "Prethodna objava se još šalje emailom. Sačekajte da se slanje završi." }), null, 0);
                max = await PreostaloEmailovaAsync();
                if (max == 0)
                    return (BadRequest(new
                    {
                        message = $"Dnevni limit od {DnevniLimitEmailova()} emailova za objave je potrošen (računaju se zadnja 24 sata). " +
                                  "Pošaljite objavu bez emaila ili pokušajte sutra."
                    }), null, 0);
            }

            var novo = new Obavjestenje
            {
                Naslov = naslov,
                Sadrzaj = sadrzaj,
                Link = link,
                LinkTekst = linkTekst,
                Publika = dto.Publika,
                Datum = DateTime.UtcNow,
                PoslaoId = adminId.Value,
                SaljePush = dto.Push,
                SaljeEmail = dto.Email,
                BrojPrimalaca = await Publika(_context.Users, dto.Publika).CountAsync(),
                SlanjeZavrseno = !dto.Push && !dto.Email,
            };
            _context.Obavjestenja.Add(novo);
            await _context.SaveChangesAsync();
            return (null, novo, max);
        });
        if (greska is not null) return greska;

        if (dto.Push || dto.Email)
        {
            var id = obavjestenje!.Id;
            var frontendUrl = (_configuration["FrontendUrl"] ?? "https://www.privatnicasovi.me").TrimEnd('/');
            // Link za odjavu ide na ovaj API (iza proxyja je šema https zahvaljujući ForwardedHeaders)
            var apiUrl = $"{Request.Scheme}://{Request.Host}";
            // Slanje traje (email ide jedan po jedan), pa radi u pozadini sa sopstvenim DI scope-om
            _ = Task.Run(() => PosaljiUPozadiniAsync(id, frontendUrl, apiUrl, maxEmailova));
        }

        return Ok(UAdminDto(obavjestenje!));
    }

    /// <summary>Briše obavještenje iz aplikacije (npr. greška u tekstu). Već poslati push i email ostaju.</summary>
    [HttpDelete("api/admin/obavjestenja/{id:int}")]
    [Authorize(Roles = Roles.Admin)]
    public async Task<IActionResult> Obrisi(int id)
    {
        var o = await _context.Obavjestenja.FindAsync(id);
        if (o is null || o.PrimalacId != null) return NotFound();
        _context.Obavjestenja.Remove(o);
        await _context.SaveChangesAsync();
        return NoContent();
    }

    // ───────────────────────── pomoćno ─────────────────────────

    private async Task PosaljiUPozadiniAsync(int obavjestenjeId, string frontendUrl, string apiUrl, int maxEmailova)
    {
        using var scope = _scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var push = scope.ServiceProvider.GetRequiredService<PushNotificationService>();
        var obavjestenja = scope.ServiceProvider.GetRequiredService<ObavjestenjaService>();
        var email = scope.ServiceProvider.GetRequiredService<IEmailService>();

        var o = await db.Obavjestenja.FindAsync(obavjestenjeId);
        if (o is null) return;
        try
        {
            var primaoci = await Publika(db.Users, o.Publika)
                .OrderBy(u => u.Id)
                .Select(u => new { u.Id, u.Email, u.OdjavljenOdNovosti })
                .ToListAsync();

            if (o.SaljePush)
            {
                // Interni link otvara tu stranicu; spoljašnji ide preko stranice obavještenja
                var url = o.Link is not null && o.Link.StartsWith('/') ? o.Link : "/obavjestenja";
                var tekst = o.Sadrzaj.Length > 120 ? o.Sadrzaj[..120] + "…" : o.Sadrzaj;
                // Samo korisnici koji imaju push pretplatu (ostali bi trošili ~4 upita ni za šta)
                var saPretplatom = (await db.PushSubscriptions.Select(s => s.UserId).Distinct().ToListAsync()).ToHashSet();
                foreach (var p in primaoci.Where(p => saPretplatom.Contains(p.Id)))
                {
                    try
                    {
                        var broj = await obavjestenja.BrojZaIkonicuAsync(p.Id);
                        if (await push.SendToUserAsync(p.Id, o.Naslov, tekst, url, broj) > 0)
                        {
                            o.PushPoslato++;
                            if (o.PushPoslato % 20 == 0) await db.SaveChangesAsync(); // napredak vidljiv u adminu
                        }
                    }
                    catch (Exception ex)
                    {
                        _logger.LogWarning(ex, "Push obavještenja {Id} korisniku {UserId} nije poslat", o.Id, p.Id);
                    }
                }
                await db.SaveChangesAsync();
            }

            if (o.SaljeEmail)
            {
                var link = o.Link is null ? frontendUrl + "/obavjestenja"
                    : o.Link.StartsWith('/') ? frontendUrl + o.Link : o.Link;
                var linkTekst = o.Link is null ? "Otvorite aplikaciju" : o.LinkTekst;
                var kljuc = _configuration["Jwt:Key"] ?? "";
                var adrese = primaoci
                    .Where(p => !p.OdjavljenOdNovosti && !string.IsNullOrWhiteSpace(p.Email))
                    .Take(maxEmailova)
                    .Select(p => (p.Email, $"{apiUrl}/api/obavjestenja/odjava?u={p.Id}&t={OdjavaToken.Napravi(p.Id, kljuc)}"))
                    .ToList();
                o.EmailPoslato = await email.SendObavjestenjeAsync(adrese, o.Naslov, o.Sadrzaj, link, linkTekst,
                    PauzaIzmedjuEmailova,
                    async broj =>
                    {
                        o.EmailPoslato = broj; // napredak vidljiv u admin panelu
                        await db.SaveChangesAsync();
                    });
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Slanje obavještenja {Id} nije uspjelo", obavjestenjeId);
        }
        finally
        {
            o.SlanjeZavrseno = true;
            try
            {
                await db.SaveChangesAsync();
            }
            catch (Exception ex)
            {
                // Pozadinski zadatak: izuzetak ovdje niko ne bi vidio
                _logger.LogError(ex, "Status slanja obavještenja {Id} nije sačuvan", obavjestenjeId);
            }
        }
    }

    private int DnevniLimitEmailova() =>
        Math.Max(0, _configuration.GetValue("Obavjestenja:MaxEmailovaPoDanu", PodrazumijevaniMaxEmailovaPoDanu));

    /// <summary>
    /// Koliko emailova objave smiju još poslati: dnevni limit minus ono što su objave poslale
    /// u zadnja 24 sata (Gmail broji isto tako, u kliznom prozoru od 24 sata).
    /// </summary>
    private async Task<int> PreostaloEmailovaAsync()
    {
        var od = DateTime.UtcNow.AddHours(-24);
        var poslato = await _context.Obavjestenja
            .Where(o => o.PrimalacId == null && o.SaljeEmail && o.Datum > od)
            .SumAsync(o => o.EmailPoslato);
        return Math.Max(0, DnevniLimitEmailova() - poslato);
    }

    /// <summary>
    /// Objava koja se još šalje emailom: njen broj poslatih još raste, pa nova objava sa emailom
    /// čeka da se ona završi (ili da prođe MaxTrajanjeSlanja, ako je backend restartovan usred slanja).
    /// </summary>
    private Task<bool> EmailSlanjeUTokuAsync()
    {
        var granica = DateTime.UtcNow - MaxTrajanjeSlanja;
        return _context.Obavjestenja.AnyAsync(o =>
            o.PrimalacId == null && o.SaljeEmail && !o.SlanjeZavrseno && o.Datum > granica);
    }

    private static IQueryable<User> Publika(IQueryable<User> korisnici, string publika) =>
        publika == ObavjestenjePublika.Svi
            ? korisnici.Where(u => u.Uloga == Roles.Nastavnik || u.Uloga == Roles.Ucenik)
            : korisnici.Where(u => u.Uloga == publika);

    private async Task<User?> TrenutniKorisnikAsync()
    {
        var id = User.GetUserId();
        return id is null ? null : await _context.Users.FindAsync(id.Value);
    }

    private static bool DozvoljenLink(string link)
    {
        // "\" i razmaci: preglednici "/\sajt.com" tumače kao "//sajt.com", tj. drugi sajt
        if (link.Any(c => c == '\\' || char.IsWhiteSpace(c) || char.IsControl(c))) return false;
        if (link.StartsWith('/')) return !link.StartsWith("//");
        return Uri.TryCreate(link, UriKind.Absolute, out var uri) && uri.Scheme == Uri.UriSchemeHttps;
    }

    private static AdminObavjestenjeDto UAdminDto(Obavjestenje o) =>
        new(o.Id, o.Naslov, o.Sadrzaj, o.Link, o.LinkTekst, o.Publika, o.Datum,
            o.SaljePush, o.SaljeEmail, o.BrojPrimalaca, o.PushPoslato, o.EmailPoslato, o.SlanjeZavrseno);
}
