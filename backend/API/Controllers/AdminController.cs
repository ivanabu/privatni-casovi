using API.Extensions;
using Core.Entities;
using EFCore.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace API.Controllers;

[ApiController]
[Route("api/admin")]
[Authorize(Roles = "admin")]
public class AdminController : ControllerBase
{
    private readonly AppDbContext _context;

    public AdminController(AppDbContext context)
    {
        _context = context;
    }

    private record AktivnostDto(string tip, DateTime datum, string tekst, string status);

    // Gornja granica koliko se najnovijih stavki uopšte može listati
    private const int MaxAktivnosti = 5000;

    [HttpGet("aktivnosti")]
    public async Task<IActionResult> GetAktivnosti([FromQuery] int page = 1, [FromQuery] int pageSize = 50)
    {
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 100);

        // Iza gornje granice nema podataka (i izbjegavamo overflow kod ogromnog "page")
        if ((long)(page - 1) * pageSize >= MaxAktivnosti)
            return Ok(Array.Empty<AktivnostDto>());

        // Da bi stranica N bila tačna, iz svakog izvora treba uzeti prvih N * pageSize najnovijih
        // (ranije je bilo fiksno 300, pa stranice iza 900 stavki nisu postojale)
        var take = Math.Min(page * pageSize, MaxAktivnosti);

        var rezervacije = await _context.Rezervacije
            .OrderByDescending(r => r.Datum)
            .Take(take)
            .Select(r => new AktivnostDto(
                "rezervacija",
                r.Datum,
                r.Ucenik.Ime + " " + r.Ucenik.Prezime + " je napravio/la rezervaciju za nastavnika " +
                r.Nastavnik.User.Ime + " " + r.Nastavnik.User.Prezime + " (" + r.Predmet + ")",
                r.Status
            ))
            .ToListAsync();

        var recenzije = await _context.Recenzije
            .OrderByDescending(r => r.Datum)
            .Take(take)
            .Select(r => new AktivnostDto(
                "recenzija",
                r.Datum,
                r.Ucenik.Ime + " " + r.Ucenik.Prezime + " je ostavio/la recenziju nastavniku " +
                r.Nastavnik.User.Ime + " " + r.Nastavnik.User.Prezime + " (ocjena: " + r.Ocjena + "/5)",
                ""
            ))
            .ToListAsync();

        var poruke = await _context.Poruke
            .OrderByDescending(p => p.Datum)
            .Take(take)
            .Select(p => new AktivnostDto(
                "poruka",
                p.Datum,
                p.Posiljalac.Ime + " " + p.Posiljalac.Prezime + " je poslao/la poruku korisniku " +
                p.Primalac.Ime + " " + p.Primalac.Prezime,
                ""
            ))
            .ToListAsync();

        var aktivnosti = rezervacije
            .Concat(recenzije)
            .Concat(poruke)
            .OrderByDescending(a => a.datum)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToList();

        return Ok(aktivnosti);
    }

    [HttpGet("analitika")]
    public async Task<IActionResult> GetAnalitika()
    {
        var now = DateTime.UtcNow;
        var startOfMonth = new DateTime(now.Year, now.Month, 1, 0, 0, 0, DateTimeKind.Utc);
        // Rezervacije imaju datum časa, koji može biti i u narednim mjesecima — "ovaj mjesec" mora imati i gornju granicu
        var startOfNextMonth = startOfMonth.AddMonths(1);
        var startOfChart = startOfMonth.AddMonths(-5);

        // Grupisani upiti umjesto ~22 pojedinačna COUNT upita
        var rezervacijePoMjesecu = await _context.Rezervacije
            .Where(r => r.Datum >= startOfChart && r.Datum < startOfNextMonth)
            .GroupBy(r => new { r.Datum.Year, r.Datum.Month })
            .Select(g => new { g.Key.Year, g.Key.Month, Broj = g.Count() })
            .ToListAsync();

        // Učenici se broje po ulozi korisnika: Ucenik profil (tabela Ucenici) ne postoji za svakog učenika
        var uceniciPoMjesecu = await _context.Users
            .Where(u => u.Uloga == Roles.Ucenik && u.CreatedAt >= startOfChart)
            .GroupBy(u => new { u.CreatedAt.Year, u.CreatedAt.Month })
            .Select(g => new { g.Key.Year, g.Key.Month, Broj = g.Count() })
            .ToListAsync();

        var statusiOvogMjeseca = await _context.Rezervacije
            .Where(r => r.Datum >= startOfMonth && r.Datum < startOfNextMonth)
            .GroupBy(r => r.Status)
            .Select(g => new { Status = g.Key, Broj = g.Count() })
            .ToListAsync();

        int BrojStatusa(string status) => statusiOvogMjeseca
            .Where(s => string.Equals(s.Status, status, StringComparison.OrdinalIgnoreCase))
            .Sum(s => s.Broj);

        var noviNastavnici = await _context.Nastavnici
            .CountAsync(n => n.User.CreatedAt >= startOfMonth);

        var porukeMjesec = await _context.Poruke
            .CountAsync(p => p.Datum >= startOfMonth);

        var ukupnoRezervacija = await _context.Rezervacije.CountAsync();
        var ukupnoUcenika = await _context.Users.CountAsync(u => u.Uloga == Roles.Ucenik);
        var ukupnoNastavnika = await _context.Nastavnici.CountAsync();
        var ukupnoRecenzija = await _context.Recenzije.CountAsync();

        // Last 6 months chart data
        var grafikoni = new List<object>();
        for (int i = 5; i >= 0; i--)
        {
            var start = startOfMonth.AddMonths(-i);
            var rez = rezervacijePoMjesecu.FirstOrDefault(m => m.Year == start.Year && m.Month == start.Month)?.Broj ?? 0;
            var noviU = uceniciPoMjesecu.FirstOrDefault(m => m.Year == start.Year && m.Month == start.Month)?.Broj ?? 0;
            grafikoni.Add(new { mjesec = start.ToString("MMM yy"), rezervacije = rez, noviUcenici = noviU });
        }

        var noviUcenici = uceniciPoMjesecu
            .FirstOrDefault(m => m.Year == startOfMonth.Year && m.Month == startOfMonth.Month)?.Broj ?? 0;

        return Ok(new
        {
            ovajMjesec = new
            {
                rezervacije = statusiOvogMjeseca.Sum(s => s.Broj),
                noviUcenici,
                noviNastavnici,
                poruke = porukeMjesec,
                otkazano = BrojStatusa(RezervacijaStatus.Otkazano),
                zavrseno = BrojStatusa(RezervacijaStatus.Zavrseno)
            },
            ukupno = new
            {
                rezervacije = ukupnoRezervacija,
                ucenici = ukupnoUcenika,
                nastavnici = ukupnoNastavnika,
                recenzije = ukupnoRecenzija
            },
            grafikoni
        });
    }
}
