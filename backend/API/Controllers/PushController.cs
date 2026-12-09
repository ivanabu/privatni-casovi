using API.Services;
using Core.Entities;
using Core.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Configuration;
using System.Security.Claims;

namespace API.Controllers;

[ApiController]
[Route("api/push")]
[Authorize]
public class PushController : ControllerBase
{
    private const int MaxPretplataPoKorisniku = 10;

    private readonly IPushSubscriptionRepository _repository;
    private readonly IConfiguration _configuration;

    public PushController(IPushSubscriptionRepository repository, IConfiguration configuration)
    {
        _repository = repository;
        _configuration = configuration;
    }

    [HttpGet("public-key")]
    [AllowAnonymous]
    public IActionResult GetPublicKey()
    {
        var key = _configuration["VapidKeys:PublicKey"];
        if (string.IsNullOrEmpty(key)) return NotFound();
        return Content(key, "text/plain");
    }

    [HttpPost("subscribe")]
    public async Task<IActionResult> Subscribe([FromBody] PushSubscribeDto dto)
    {
        var userIdStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!int.TryParse(userIdStr, out var userId)) return Unauthorized();

        // Server kasnije šalje HTTP zahtjev na ovu adresu, pa prihvatamo samo prave push servise
        // browsera (inače bi korisnik mogao natjerati server da gađa interne adrese — SSRF)
        if (!PushEndpointValidator.IsAllowed(dto.Endpoint))
            return BadRequest("Nepodržana adresa za push obavještenja.");
        if (string.IsNullOrWhiteSpace(dto.P256dh) || dto.P256dh.Length > 200 ||
            string.IsNullOrWhiteSpace(dto.Auth) || dto.Auth.Length > 100)
            return BadRequest("Nevažeći ključevi pretplate.");

        var subscription = new PushSubscription
        {
            UserId = userId,
            Endpoint = dto.Endpoint,
            P256dh = dto.P256dh,
            Auth = dto.Auth
        };

        await _repository.SaveAsync(subscription);
        // Najviše MaxPretplataPoKorisniku uređaja po korisniku; najstarije se brišu
        await _repository.TrimForUserAsync(userId, MaxPretplataPoKorisniku);
        return Ok();
    }

    [HttpDelete("subscribe")]
    public async Task<IActionResult> Unsubscribe([FromBody] PushUnsubscribeDto dto)
    {
        var userIdStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!int.TryParse(userIdStr, out var userId)) return Unauthorized();

        if (string.IsNullOrWhiteSpace(dto.Endpoint)) return Ok();

        // Korisnik može obrisati samo svoju pretplatu
        var existing = await _repository.GetByEndpointAsync(dto.Endpoint);
        if (existing is null) return Ok();
        if (existing.UserId != userId) return Forbid();

        await _repository.DeleteByEndpointAsync(dto.Endpoint);
        return Ok();
    }
}

public record PushSubscribeDto(string Endpoint, string P256dh, string Auth);
public record PushUnsubscribeDto(string Endpoint);
