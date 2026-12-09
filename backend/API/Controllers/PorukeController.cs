using API.Extensions;
using API.Hubs;
using API.Responses;
using API.Services;
using Core.Entities;
using Core.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;

namespace API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class PorukeController : ControllerBase
{
    private const int MaxDuzinaPoruke = 5000;

    // Za novu poruku ide samo push (i poruka uživo preko SignalR-a) — email se NE šalje.
    // Emailovi idu samo za rezervacije, otkazivanja, verifikaciju, reset lozinke i objave admina.

    private readonly IPorukaService _service;
    private readonly IHubContext<PorukeHub> _hubContext;
    private readonly IUserRepository _userRepository;
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly ILogger<PorukeController> _logger;

    public PorukeController(
        IPorukaService service,
        IHubContext<PorukeHub> hubContext,
        IUserRepository userRepository,
        IServiceScopeFactory scopeFactory,
        ILogger<PorukeController> logger)
    {
        _service = service;
        _hubContext = hubContext;
        _userRepository = userRepository;
        _scopeFactory = scopeFactory;
        _logger = logger;
    }

    [HttpGet]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<List<PorukaResponse>>> GetAll()
    {
        var poruke = await _service.GetAllAsync();
        return Ok(poruke.ToResponse(Viewer.From(User)));
    }

    [HttpGet("{id}")]
    public async Task<ActionResult<PorukaResponse>> GetById(int id)
    {
        var poruka = await _service.GetByIdAsync(id);
        if (poruka is null) return NotFound();

        var me = User.GetUserId();
        if (!User.IsAdmin() && poruka.PosiljalacId != me && poruka.PrimalacId != me)
            return Forbid();

        return Ok(poruka.ToResponse(Viewer.From(User)));
    }

    [HttpGet("conversation/{userId1}/{userId2}")]
    public async Task<ActionResult<List<PorukaResponse>>> GetConversation(int userId1, int userId2)
    {
        // Razgovor može čitati samo neko ko u njemu učestvuje
        var me = User.GetUserId();
        if (!User.IsAdmin() && me != userId1 && me != userId2)
            return Forbid();

        var poruke = await _service.GetConversationAsync(userId1, userId2);
        // Učesnici razgovora ne vide jedno drugom email i telefon (samo svoje)
        return Ok(poruke.ToResponse(Viewer.From(User)));
    }

    [HttpGet("user/{userId}")]
    public async Task<ActionResult<List<PorukaResponse>>> GetByUserId(int userId)
    {
        if (!User.IsAdmin() && User.GetUserId() != userId)
            return Forbid();

        var poruke = await _service.GetByUserIdAsync(userId);
        return Ok(poruke.ToResponse(Viewer.From(User)));
    }

    [HttpPost]
    [EnableRateLimiting(RateLimitPolicies.Poruke)]
    public async Task<ActionResult<PorukaResponse>> Create(CreatePorukaDto dto)
    {
        var me = User.GetUserId();
        if (me is null) return Unauthorized();

        // Pošiljalac je uvijek prijavljeni korisnik
        if (dto.PosiljalacId != 0 && dto.PosiljalacId != me)
            return Forbid();

        var tekst = dto.Tekst?.Trim() ?? string.Empty;
        if (tekst.Length == 0) return BadRequest("Poruka ne može biti prazna.");
        if (tekst.Length > MaxDuzinaPoruke) return BadRequest($"Poruka može imati najviše {MaxDuzinaPoruke} karaktera.");
        if (dto.PrimalacId == me) return BadRequest("Ne možete poslati poruku sebi.");

        var primalac = await _userRepository.GetByIdAsync(dto.PrimalacId);
        if (primalac is null) return BadRequest("Primalac ne postoji.");

        var klijentId = string.IsNullOrWhiteSpace(dto.KlijentId) ? null : dto.KlijentId.Trim();
        if (klijentId?.Length > 64) return BadRequest("Nevažeći ID poruke.");
        if (klijentId != null && await _service.GetByKlijentIdAsync(me.Value, klijentId) is { } vecPoslata)
        {
            // Ponovljeno slanje iste poruke: vraćamo sačuvanu, bez nove notifikacije
            return Ok(vecPoslata.ToResponse(Viewer.From(User)));
        }

        var poruka = new Poruka
        {
            PosiljalacId = me.Value,
            PrimalacId = dto.PrimalacId,
            Tekst = tekst,
            KlijentId = klijentId
        };

        Poruka created;
        try
        {
            created = await _service.CreateAsync(poruka);
        }
        catch (DbUpdateException) when (klijentId != null)
        {
            // Aplikacija i service worker su istu poruku poslali u istom trenutku: jedinstveni indeks
            // je propustio samo jednu, pa i drugom vraćamo nju
            var postojeca = await _service.GetByKlijentIdAsync(me.Value, klijentId);
            if (postojeca is null) throw;
            return Ok(postojeca.ToResponse(Viewer.From(User)));
        }
        await BroadcastMessageAsync(created);

        var preview = created.Tekst.Length > 60 ? created.Tekst[..60] + "…" : created.Tekst;
        var primalacId = created.PrimalacId;
        var posiljalacId = created.PosiljalacId;

        // Push u pozadini, sa sopstvenim DI scope-om (DbContext iz requesta
        // se uništava nakon odgovora i ne smije se koristiti paralelno)
        _ = Task.Run(async () =>
        {
            using var scope = _scopeFactory.CreateScope();
            try
            {
                var sp = scope.ServiceProvider;
                var push = sp.GetRequiredService<PushNotificationService>();
                var nastavnici = sp.GetRequiredService<INastavnikService>();
                var obavjestenja = sp.GetRequiredService<ObavjestenjaService>();

                // Frontend otvara razgovor po javnom ID-ju kontakta: "n{id}" za nastavnika, "u{id}" za ostale
                var nastavnikId = await nastavnici.GetIdByUserIdAsync(posiljalacId);
                var kontaktId = nastavnikId is int nid ? $"n{nid}" : $"u{posiljalacId}";
                // Broj za ikonicu aplikacije (poruke + obavještenja); bez njega notifikacija ipak ide
                var brojNeprocitanih = await obavjestenja.BrojZaIkonicuAsync(primalacId);
                await push.SendToUserAsync(primalacId, "Nova poruka", preview, $"/poruke/{kontaktId}", brojNeprocitanih);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Slanje obavještenja za poruku nije uspjelo");
            }
        });

        return CreatedAtAction(nameof(GetById), new { id = created.Id }, created.ToResponse(Viewer.From(User)));
    }

    [HttpPatch("{id}/read")]
    public async Task<ActionResult<PorukaResponse>> MarkAsRead(int id)
    {
        var postojeca = await _service.GetByIdAsync(id);
        if (postojeca is null) return NotFound();
        // Kao pročitanu poruku može označiti samo primalac
        if (postojeca.PrimalacId != User.GetUserId()) return Forbid();

        var updated = await _service.MarkAsReadAsync(id);
        if (updated is null) return NotFound();

        await _hubContext.Clients.Groups(
                PorukeHub.GetUserGroup(updated.PosiljalacId),
                PorukeHub.GetUserGroup(updated.PrimalacId)
            )
            .SendAsync(
                PorukeHub.MessagesReadEvent,
                new PorukaReadHubDto(
                    updated.Id,
                    updated.PrimalacId,
                    updated.PosiljalacId
                )
            );

        return Ok(updated.ToResponse(Viewer.From(User)));
    }

    private Task BroadcastMessageAsync(Poruka poruka)
    {
        return _hubContext.Clients.Groups(
                PorukeHub.GetUserGroup(poruka.PosiljalacId),
                PorukeHub.GetUserGroup(poruka.PrimalacId)
            )
            .SendAsync(
                PorukeHub.ReceiveMessageEvent,
                new PorukaHubMessageDto(
                    poruka.Id,
                    poruka.PosiljalacId,
                    poruka.PrimalacId,
                    poruka.Tekst,
                    poruka.Datum,
                    poruka.Procitana
                )
            );
    }
}

public class CreatePorukaDto
{
    public int PosiljalacId { get; set; }
    public int PrimalacId { get; set; }
    public string Tekst { get; set; } = string.Empty;
    public DateTime Datum { get; set; }
    public bool Procitana { get; set; }
    /// <summary>Opcioni ID poruke sa klijenta (offline red) — vidi Poruka.KlijentId.</summary>
    public string? KlijentId { get; set; }
}
