using API.Extensions;
using API.Responses;
using API.Services;
using Core.Entities;
using Core.Exceptions;
using Core.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class RezervacijeController : ControllerBase
{
    private readonly IRezervacijaService _service;
    private readonly INastavnikService _nastavnikService;
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly ILogger<RezervacijeController> _logger;

    public RezervacijeController(
        IRezervacijaService service,
        INastavnikService nastavnikService,
        IServiceScopeFactory scopeFactory,
        ILogger<RezervacijeController> logger)
    {
        _service = service;
        _nastavnikService = nastavnikService;
        _scopeFactory = scopeFactory;
        _logger = logger;
    }

    [HttpGet]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<List<RezervacijaResponse>>> GetAll()
    {
        var rezervacije = await _service.GetAllAsync();
        return Ok(rezervacije.ToResponse(Viewer.From(User)));
    }

    [HttpGet("{id}")]
    public async Task<ActionResult<RezervacijaResponse>> GetById(int id)
    {
        var rezervacija = await _service.GetByIdAsync(id);
        if (rezervacija is null) return NotFound();
        if (!IsParticipant(rezervacija)) return Forbid();
        return Ok(rezervacija.ToResponse(Viewer.From(User)));
    }

    [HttpGet("nastavnik/{nastavnikId}")]
    public async Task<ActionResult<List<RezervacijaResponse>>> GetByNastavnikId(int nastavnikId)
    {
        if (!User.IsAdmin() && await GetNastavnikUserIdAsync(nastavnikId) != User.GetUserId())
            return Forbid();

        var rezervacije = await _service.GetByNastavnikIdAsync(nastavnikId);
        return Ok(rezervacije.ToResponse(Viewer.From(User)));
    }

    [HttpGet("ucenik/{ucenikId}")]
    public async Task<ActionResult<List<RezervacijaResponse>>> GetByUcenikId(int ucenikId)
    {
        // UcenikId u rezervaciji je User.Id učenika
        if (!User.IsAdmin() && ucenikId != User.GetUserId())
            return Forbid();

        var rezervacije = await _service.GetByUcenikIdAsync(ucenikId);
        return Ok(rezervacije.ToResponse(Viewer.From(User)));
    }

    [HttpPost]
    public async Task<ActionResult<RezervacijaResponse>> Create(CreateRezervacijaDto dto)
    {
        var currentUserId = User.GetUserId();
        if (currentUserId is null) return Unauthorized();

        // Učenik je uvijek prijavljeni korisnik — ne vjerujemo ID-u iz body-ja
        if (dto.UcenikId != 0 && dto.UcenikId != currentUserId && !User.IsAdmin())
            return Forbid();
        var ucenikId = User.IsAdmin() && dto.UcenikId != 0 ? dto.UcenikId : currentUserId.Value;

        var nastavnikUserId = await GetNastavnikUserIdAsync(dto.NastavnikId);
        // Greške vraćamo kao { message }, jer frontend prikazuje err.error.message
        if (nastavnikUserId is null) return BadRequest(new { message = "Nastavnik ne postoji." });
        if (nastavnikUserId == ucenikId) return BadRequest(new { message = "Ne možete rezervisati čas kod sebe." });

        if (string.IsNullOrWhiteSpace(dto.Predmet) || dto.Predmet.Length > 200)
            return BadRequest(new { message = "Predmet je obavezan." });
        if (dto.Trajanje is < 15 or > 600)
            return BadRequest(new { message = "Trajanje mora biti između 15 i 600 minuta." });
        if (dto.Cijena < 0)
            return BadRequest(new { message = "Cijena ne može biti negativna." });
        if (!TimeSpan.TryParse(dto.Vrijeme, out _))
            return BadRequest(new { message = "Nevažeće vrijeme." });
        if (dto.Napomena?.Length > 2000)
            return BadRequest(new { message = "Napomena je predugačka." });

        var rezervacija = new Rezervacija
        {
            NastavnikId = dto.NastavnikId,
            UcenikId = ucenikId,
            Predmet = dto.Predmet.Trim(),
            Datum = dto.Datum == default ? DateTime.UtcNow : dto.Datum,
            Vrijeme = dto.Vrijeme,
            Trajanje = dto.Trajanje,
            // Nova rezervacija uvijek čeka potvrdu nastavnika
            Status = RezervacijaStatus.NaCekanju,
            Cijena = dto.Cijena,
            Napomena = dto.Napomena,
            // Servis provjerava da nastavnik drži online časove
            Online = dto.Online
        };

        try
        {
            var created = await _service.CreateAsync(rezervacija);
            var createdId = created.Id;

            // Push + email nastavniku u pozadini, sa sopstvenim DI scope-om
            // (scoped servisi iz requesta se uništavaju kad se odgovor pošalje)
            RunInBackground(async sp =>
            {
                var service = sp.GetRequiredService<IRezervacijaService>();
                var obavjestenja = sp.GetRequiredService<ObavjestenjaService>();
                var email = sp.GetRequiredService<IEmailService>();

                var full = await service.GetByIdAsync(createdId);
                if (full?.Nastavnik?.UserId is int teacherUserId)
                {
                    var ucenikIme = full.Ucenik != null
                        ? $"{full.Ucenik.Ime} {full.Ucenik.Prezime}"
                        : "Učenik";
                    await obavjestenja.ObavijestiAsync(
                        teacherUserId,
                        "Nova rezervacija",
                        $"{ucenikIme} je zakazao/la {(full.Online ? "online čas" : "čas")} iz {full.Predmet}",
                        "/rezervacije"
                    );
                    if (full.Nastavnik.User?.Email is string teacherEmail)
                    {
                        await email.SendReservationRequestAsync(
                            teacherEmail,
                            $"{full.Nastavnik.User.Ime} {full.Nastavnik.User.Prezime}",
                            ucenikIme,
                            full.Predmet,
                            full.Datum,
                            full.Vrijeme,
                            full.Online
                        );
                    }
                }
            });

            // Odgovor sa imenima nastavnika i učenika (upisani objekat nema učitane navigacije)
            var full = await _service.GetByIdAsync(createdId) ?? created;
            return CreatedAtAction(nameof(GetById), new { id = createdId }, full.ToResponse(Viewer.From(User)));
        }
        catch (NevazeciZahtjevException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
        catch (KonfliktException ex)
        {
            return Conflict(new { message = ex.Message });
        }
    }

    [HttpPatch("{id}/status")]
    public async Task<ActionResult<RezervacijaResponse>> UpdateStatus(int id, [FromBody] string status)
    {
        status = status?.Trim().ToLowerInvariant() ?? string.Empty;
        if (!RezervacijaStatus.JeValidanZaKorisnika(status))
            return BadRequest(new { message = "Nevažeći status." });

        var postojeca = await _service.GetByIdAsync(id);
        if (postojeca is null) return NotFound();

        var currentUserId = User.GetUserId();
        var jeNastavnik = postojeca.Nastavnik?.UserId == currentUserId;
        var jeUcenik = postojeca.UcenikId == currentUserId;

        if (!User.IsAdmin())
        {
            if (!jeNastavnik && !jeUcenik) return Forbid();

            if (!jeNastavnik)
            {
                // Učenik smije samo da otkaže, ili da označi potvrđen čas kao završen
                // (završen tek kad se čas održi — to provjerava servis)
                var dozvoljeno = status == RezervacijaStatus.Otkazano ||
                                 (status == RezervacijaStatus.Zavrseno &&
                                  string.Equals(postojeca.Status, RezervacijaStatus.Potvrdjeno, StringComparison.OrdinalIgnoreCase));
                if (!dozvoljeno) return Forbid();
            }
        }

        try
        {
            var promjena = await _service.UpdateStatusAsync(id, status);
            if (promjena is null) return NotFound();
            var updated = promjena.Rezervacija;

            // Ponovljen isti status (npr. dupli klik) ne šalje obavještenje još jednom.
            // Prethodni status dolazi iz servisa (pročitan unutar lock-a): "postojeca" je isti praćeni
            // objekat kojem servis već promijeni status, pa se po njemu ne može porediti.
            if (promjena.Promijenjen && status is RezervacijaStatus.Potvrdjeno or RezervacijaStatus.Otkazano)
            {
                var isConfirmed = status == RezervacijaStatus.Potvrdjeno;
                // Ako je učenik otkazao, obavještava se nastavnik; inače (nastavnik ili admin) učenik
                var otkazaoUcenik = !isConfirmed && jeUcenik && !jeNastavnik;
                RunInBackground(async sp =>
                {
                    var service = sp.GetRequiredService<IRezervacijaService>();
                    var obavjestenja = sp.GetRequiredService<ObavjestenjaService>();
                    var email = sp.GetRequiredService<IEmailService>();

                    var full = await service.GetByIdAsync(id);
                    if (full == null) return;

                    var nastavnikIme = full.Nastavnik?.User != null
                        ? $"{full.Nastavnik.User.Ime} {full.Nastavnik.User.Prezime}"
                        : "Nastavnik";
                    var ucenikIme = full.Ucenik != null
                        ? $"{full.Ucenik.Ime} {full.Ucenik.Prezime}"
                        : "Učenik";

                    if (otkazaoUcenik)
                    {
                        if (full.Nastavnik?.UserId is not int teacherUserId) return;
                        await obavjestenja.ObavijestiAsync(
                            teacherUserId,
                            "Čas otkazan",
                            $"{ucenikIme} je otkazao/la čas iz {full.Predmet}",
                            "/rezervacije"
                        );
                        if (full.Nastavnik.User?.Email is string teacherEmail)
                        {
                            await email.SendReservationCancelledByStudentAsync(
                                teacherEmail,
                                ucenikIme,
                                full.Predmet,
                                full.Datum,
                                full.Vrijeme
                            );
                        }
                        return;
                    }

                    await obavjestenja.ObavijestiAsync(
                        full.UcenikId,
                        isConfirmed ? "Rezervacija potvrđena" : "Rezervacija otkazana",
                        isConfirmed
                            ? $"{nastavnikIme} je potvrdio/la vaš čas iz {full.Predmet}"
                            : $"{nastavnikIme} je otkazao/la čas iz {full.Predmet}",
                        "/rezervacije"
                    );
                    if (full.Ucenik?.Email is string ucenikEmail)
                    {
                        await email.SendReservationStatusAsync(
                            ucenikEmail,
                            nastavnikIme,
                            ucenikIme,
                            full.Predmet,
                            full.Datum,
                            full.Vrijeme,
                            isConfirmed,
                            full.Online,
                            full.LinkZaCas
                        );
                    }
                });
            }

            return Ok(updated.ToResponse(Viewer.From(User)));
        }
        catch (NevazeciZahtjevException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
        catch (KonfliktException ex)
        {
            return Conflict(new { message = ex.Message });
        }
    }

    /// <summary>
    /// Link za online čas (Zoom, Google Meet…). Upisuje ga samo nastavnik tog časa; prazan link briše postojeći.
    /// Učenik dobija obavještenje (a email kad je link dodat prvi put).
    /// </summary>
    [HttpPut("{id}/link")]
    public async Task<ActionResult<RezervacijaResponse>> PostaviLinkZaCas(int id, LinkZaCasDto dto)
    {
        var postojeca = await _service.GetByIdAsync(id);
        if (postojeca is null) return NotFound();
        if (!User.IsAdmin() && postojeca.Nastavnik?.UserId != User.GetUserId()) return Forbid();

        try
        {
            var promjena = await _service.PostaviLinkZaCasAsync(id, dto.Link);
            if (promjena is null) return NotFound();
            var r = promjena.Rezervacija;

            if (promjena.TrebaObavijestiti)
            {
                var prviPut = promjena.PrviPut;
                RunInBackground(async sp =>
                {
                    var service = sp.GetRequiredService<IRezervacijaService>();
                    var obavjestenja = sp.GetRequiredService<ObavjestenjaService>();
                    var email = sp.GetRequiredService<IEmailService>();

                    var full = await service.GetByIdAsync(id);
                    if (full?.LinkZaCas is not string link) return;
                    var nastavnikIme = full.Nastavnik?.User != null
                        ? $"{full.Nastavnik.User.Ime} {full.Nastavnik.User.Prezime}"
                        : "Nastavnik";

                    await obavjestenja.ObavijestiAsync(
                        full.UcenikId,
                        "Link za online čas",
                        $"{nastavnikIme} je {(prviPut ? "dodao/la" : "promijenio/la")} link za čas iz {full.Predmet}",
                        "/rezervacije"
                    );
                    // Email samo prvi put; kasnije izmjene idu kao obavještenje (bez gomile emailova)
                    if (prviPut && full.Ucenik?.Email is string ucenikEmail)
                    {
                        await email.SendOnlineLinkAsync(
                            ucenikEmail, nastavnikIme, full.Predmet, full.Datum, full.Vrijeme, link);
                    }
                });
            }

            return Ok(r.ToResponse(Viewer.From(User)));
        }
        catch (NevazeciZahtjevException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
        catch (KonfliktException ex)
        {
            return Conflict(new { message = ex.Message });
        }
    }

    private bool IsParticipant(Rezervacija r)
    {
        if (User.IsAdmin()) return true;
        var userId = User.GetUserId();
        return r.UcenikId == userId || r.Nastavnik?.UserId == userId;
    }

    private Task<int?> GetNastavnikUserIdAsync(int nastavnikId) =>
        _nastavnikService.GetUserIdAsync(nastavnikId);

    private void RunInBackground(Func<IServiceProvider, Task> work)
    {
        _ = Task.Run(async () =>
        {
            using var scope = _scopeFactory.CreateScope();
            try
            {
                await work(scope.ServiceProvider);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Slanje obavještenja za rezervaciju nije uspjelo");
            }
        });
    }
}

public class CreateRezervacijaDto
{
    public int NastavnikId { get; set; }
    public int UcenikId { get; set; }
    public string Predmet { get; set; } = string.Empty;
    public DateTime Datum { get; set; }
    public string Vrijeme { get; set; } = string.Empty;
    public int Trajanje { get; set; }
    public string Status { get; set; } = "na_cekanju";
    public decimal Cijena { get; set; }
    public string? Napomena { get; set; }
    /// <summary>Online čas (video poziv) umjesto časa uživo; dozvoljeno samo ako nastavnik drži online časove.</summary>
    public bool Online { get; set; }
}

public record LinkZaCasDto(string? Link);
