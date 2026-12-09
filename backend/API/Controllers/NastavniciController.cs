using API.Extensions;
using API.Responses;
using Core.DTOs;
using Core.Entities;
using Core.Exceptions;
using Core.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Caching.Memory;

namespace API.Controllers;

[ApiController]
[Route("api/[controller]")]
public class NastavniciController : ControllerBase
{
    /// <summary>Ključ keša javne liste; briše se pri svakoj izmjeni profila ili recenzije.</summary>
    public const string ListaCacheKey = "nastavnici_javna_lista";
    private static readonly TimeSpan ListaCacheTrajanje = TimeSpan.FromSeconds(60);

    private const int MaxDuzinaOpisa = 5000;
    private const int MaxPredmeta = 60;
    private const int MaxDuzinaNaziva = 100;
    private const int MaxNivoa = 10;
    private const int MaxDostupnosti = 100;
    private const decimal MaxCijena = 10_000m;
    private const int MaxIskustvo = 80;

    private readonly INastavnikService _service;
    private readonly IMemoryCache _cache;

    public NastavniciController(INastavnikService service, IMemoryCache cache)
    {
        _service = service;
        _cache = cache;
    }

    // Javne liste i profili: service worker ih kešira po URL-u, pa odgovor ne smije zavisiti od toga
    // ko je prijavljen (Viewer.Javno — bez emaila i telefona). Svoje podatke nastavnik dobija
    // preko /api/nastavnici/user/{userId} i /api/users/me.
    [HttpGet]
    [EnableRateLimiting(RateLimitPolicies.Javno)]
    public async Task<ActionResult<List<NastavnikResponse>>> GetAll()
    {
        // Lista je ista za sve posjetioce, pa je kratko čuvamo u memoriji (manje opterećenje baze)
        var odgovor = await _cache.GetOrCreateAsync(ListaCacheKey, async entry =>
        {
            entry.AbsoluteExpirationRelativeToNow = ListaCacheTrajanje;
            var nastavnici = await _service.GetAllAsync();
            return nastavnici.ToResponse(Viewer.Javno);
        });
        return Ok(odgovor);
    }

    [HttpGet("{id}")]
    public async Task<ActionResult<NastavnikResponse>> GetById(int id)
    {
        var nastavnik = await _service.GetByIdAsync(id);
        if (nastavnik is null) return NotFound();
        return Ok(nastavnik.ToResponse(Viewer.Javno));
    }

    [HttpGet("user/{userId}")]
    public async Task<ActionResult<NastavnikResponse>> GetByUserId(int userId)
    {
        var nastavnik = await _service.GetByUserIdAsync(userId);
        if (nastavnik is null) return NotFound();
        return Ok(nastavnik.ToResponse(Viewer.From(User)));
    }

    [HttpGet("predmet/{predmet}")]
    public async Task<ActionResult<List<NastavnikResponse>>> GetByPredmet(string predmet)
    {
        var nastavnici = await _service.GetByPredmetAsync(predmet);
        return Ok(nastavnici.ToResponse(Viewer.Javno));
    }

    [HttpPost]
    [Authorize]
    public async Task<ActionResult<NastavnikResponse>> Create(CreateNastavnikRequest dto)
    {
        var currentUserId = User.GetUserId();
        if (currentUserId is null) return Unauthorized();

        var isAdmin = User.IsAdmin();
        // Obični korisnik može napraviti profil samo za sebe; admin za bilo koga
        var targetUserId = isAdmin && dto.UserId is > 0 ? dto.UserId.Value : currentUserId.Value;
        if (!isAdmin && dto.UserId is > 0 && dto.UserId != currentUserId)
            return Forbid();

        if (await _service.GetByUserIdAsync(targetUserId) is not null)
            return Conflict("Profil nastavnika za ovog korisnika već postoji.");

        var greska = Provjeri(dto.Opis, dto.CijenaPoSatu, dto.Iskustvo, dto.Predmeti, dto.Nivoi, dto.Dostupnosti);
        if (greska != null) return BadRequest(greska);

        var nastavnik = new Nastavnik
        {
            UserId = targetUserId,
            Opis = dto.Opis ?? string.Empty,
            CijenaPoSatu = dto.CijenaPoSatu ?? 0,
            Iskustvo = dto.Iskustvo ?? 0,
            // Ocjenu i broj recenzija računa sistem, verifikaciju radi samo admin
            Ocjena = 0,
            BrojRecenzija = 0,
            Online = dto.Online ?? false,
            Lokacija = dto.Lokacija ?? false,
            Verifikovan = isAdmin && (dto.Verifikovan ?? false)
        };

        var dostupnosti = dto.Dostupnosti?
            .Select(d => new Dostupnost { Dan = d.Dan, Od = d.Od, Do = d.Do })
            .ToList();

        Nastavnik created;
        try
        {
            created = await _service.CreateWithDetailsAsync(nastavnik, dto.Predmeti, dto.Nivoi, dostupnosti);
        }
        catch (NevazeciZahtjevException ex)
        {
            return BadRequest(ex.Message);
        }
        catch (KonfliktException ex)
        {
            return Conflict(ex.Message);
        }
        _cache.Remove(ListaCacheKey);
        return CreatedAtAction(nameof(GetById), new { id = created.Id }, created.ToResponse(Viewer.From(User)));
    }

    [HttpPut("{id}")]
    [Authorize]
    public async Task<ActionResult<NastavnikResponse>> Update(int id, UpdateNastavnikRequest dto)
    {
        var existing = await _service.GetByIdAsync(id);
        if (existing is null) return NotFound();

        var isAdmin = User.IsAdmin();
        if (!isAdmin && existing.UserId != User.GetUserId())
            return Forbid();

        var greska = Provjeri(dto.Opis, dto.CijenaPoSatu, dto.Iskustvo, dto.Predmeti, dto.Nivoi, dto.Dostupnosti);
        if (greska != null) return BadRequest(greska);

        var nastavnik = new Nastavnik
        {
            Opis = dto.Opis ?? existing.Opis,
            CijenaPoSatu = dto.CijenaPoSatu ?? existing.CijenaPoSatu,
            Iskustvo = dto.Iskustvo ?? existing.Iskustvo,
            Ocjena = dto.Ocjena ?? existing.Ocjena,
            BrojRecenzija = dto.BrojRecenzija ?? existing.BrojRecenzija,
            Online = dto.Online ?? existing.Online,
            Lokacija = dto.Lokacija ?? existing.Lokacija,
            // Samo admin može mijenjati status verifikacije
            Verifikovan = isAdmin ? (dto.Verifikovan ?? existing.Verifikovan) : existing.Verifikovan
        };

        var dostupnosti = dto.Dostupnosti?
            .Select(d => new Dostupnost { Dan = d.Dan, Od = d.Od, Do = d.Do })
            .ToList();

        Nastavnik? updated;
        try
        {
            updated = await _service.UpdateDetailsAsync(id, nastavnik, dto.Predmeti, dto.Nivoi, dostupnosti);
        }
        catch (NevazeciZahtjevException ex)
        {
            return BadRequest(ex.Message);
        }
        catch (KonfliktException ex)
        {
            return Conflict(ex.Message);
        }
        if (updated is null) return NotFound();
        _cache.Remove(ListaCacheKey);
        return Ok(updated.ToResponse(Viewer.From(User)));
    }

    [HttpDelete("{id}")]
    [Authorize]
    public async Task<ActionResult> Delete(int id)
    {
        var existing = await _service.GetByIdAsync(id);
        if (existing is null) return NotFound();
        if (!User.IsAdmin() && existing.UserId != User.GetUserId())
            return Forbid();

        var result = await _service.DeleteAsync(id);
        if (!result) return NotFound();
        _cache.Remove(ListaCacheKey);
        return NoContent();
    }

    /// <summary>Ograničenja veličine i vrijednosti profila. Vraća poruku greške ili null.</summary>
    private static string? Provjeri(
        string? opis,
        decimal? cijenaPoSatu,
        int? iskustvo,
        List<string>? predmeti,
        List<NivoSaCijenom>? nivoi,
        List<DostupnostDto>? dostupnosti)
    {
        if (cijenaPoSatu is < 0 || iskustvo is < 0)
            return "Cijena i iskustvo ne mogu biti negativni.";
        if (cijenaPoSatu > MaxCijena)
            return $"Cijena može biti najviše {MaxCijena:0} €.";
        if (iskustvo > MaxIskustvo)
            return $"Iskustvo može biti najviše {MaxIskustvo} godina.";
        if (opis?.Length > MaxDuzinaOpisa)
            return $"Opis može imati najviše {MaxDuzinaOpisa} karaktera.";

        if (predmeti != null)
        {
            if (predmeti.Count > MaxPredmeta)
                return $"Možete izabrati najviše {MaxPredmeta} predmeta.";
            if (predmeti.Any(p => p?.Trim().Length > MaxDuzinaNaziva))
                return $"Naziv predmeta može imati najviše {MaxDuzinaNaziva} karaktera.";
        }

        if (nivoi != null)
        {
            if (nivoi.Count > MaxNivoa)
                return $"Možete izabrati najviše {MaxNivoa} nivoa.";
            if (nivoi.Any(n => n is null || n.Naziv?.Trim().Length > 50))
                return "Nevažeći nivo.";
            if (nivoi.Any(n => n.Cijena is < 0 || n.Cijena > MaxCijena))
                return $"Cijena za nivo mora biti između 0 i {MaxCijena:0} €.";
        }

        if (dostupnosti != null)
        {
            if (dostupnosti.Count > MaxDostupnosti)
                return $"Možete unijeti najviše {MaxDostupnosti} termina dostupnosti.";
            foreach (var d in dostupnosti)
            {
                if (d is null || d.Dan?.Length > 20) return "Nevažeći dan u dostupnosti.";
                // Prazni termini se preskaču pri snimanju; popunjeni moraju biti ispravni
                if (string.IsNullOrWhiteSpace(d.Od) && string.IsNullOrWhiteSpace(d.Do)) continue;
                if (!Core.Time.LokalnoVrijeme.TryParseVrijeme(d.Od, out var od) ||
                    !Core.Time.LokalnoVrijeme.TryParseVrijeme(d.Do, out var @do) ||
                    od >= @do)
                    return $"Dostupnost {d.Dan}: nevažeći termin ({d.Od}–{d.Do}). Vrijeme mora biti u formatu HH:mm, a početak prije kraja.";
            }
        }

        return null;
    }
}

public class CreateNastavnikRequest
{
    public int? UserId { get; set; }
    public string? Opis { get; set; }
    public decimal? CijenaPoSatu { get; set; }
    public int? Iskustvo { get; set; }
    public decimal? Ocjena { get; set; }
    public int? BrojRecenzija { get; set; }
    public bool? Online { get; set; }
    public bool? Lokacija { get; set; }
    public bool? Verifikovan { get; set; }
    public List<string>? Predmeti { get; set; }
    public List<NivoSaCijenom>? Nivoi { get; set; }
    public List<DostupnostDto>? Dostupnosti { get; set; }
}

public class UpdateNastavnikRequest
{
    public string? Opis { get; set; }
    public decimal? CijenaPoSatu { get; set; }
    public int? Iskustvo { get; set; }
    public decimal? Ocjena { get; set; }
    public int? BrojRecenzija { get; set; }
    public bool? Online { get; set; }
    public bool? Lokacija { get; set; }
    public bool? Verifikovan { get; set; }
    public List<string>? Predmeti { get; set; }
    public List<NivoSaCijenom>? Nivoi { get; set; }
    public List<DostupnostDto>? Dostupnosti { get; set; }
}

public class DostupnostDto
{
    public string Dan { get; set; } = string.Empty;
    public string Od { get; set; } = string.Empty;
    public string Do { get; set; } = string.Empty;
}
