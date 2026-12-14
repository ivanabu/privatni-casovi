using API.Extensions;
using API.Responses;
using Core.Entities;
using Core.Exceptions;
using Core.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Caching.Memory;

namespace API.Controllers;

[ApiController]
[Route("api/[controller]")]
public class RecenzijeController : ControllerBase
{
    private const int MaxDuzinaKomentara = 2000;

    private readonly IRecenzijaService _service;
    private readonly IMemoryCache _cache;

    public RecenzijeController(IRecenzijaService service, IMemoryCache cache)
    {
        _service = service;
        _cache = cache;
    }

    // Javni GET endpointi koriste Viewer.Javno: email/telefon autora recenzije nikome ne trebaju,
    // a service worker ove odgovore kešira po URL-u (bez obzira ko je prijavljen)
    [HttpGet]
    public async Task<ActionResult<List<RecenzijaResponse>>> GetAll()
    {
        var recenzije = await _service.GetAllAsync();
        return Ok(recenzije.ToResponse(Viewer.Javno));
    }

    [HttpGet("{id}")]
    public async Task<ActionResult<RecenzijaResponse>> GetById(int id)
    {
        var recenzija = await _service.GetByIdAsync(id);
        if (recenzija is null) return NotFound();
        return Ok(recenzija.ToResponse(Viewer.Javno));
    }

    [HttpGet("nastavnik/{nastavnikId}")]
    public async Task<ActionResult<List<RecenzijaResponse>>> GetByNastavnikId(int nastavnikId)
    {
        var recenzije = await _service.GetByNastavnikIdAsync(nastavnikId);
        return Ok(recenzije.ToResponse(Viewer.Javno));
    }

    [HttpGet("ucenik/{userId}")]
    public async Task<ActionResult<List<RecenzijaResponse>>> GetByUcenikUserId(int userId)
    {
        var recenzije = await _service.GetByUcenikUserIdAsync(userId);
        return Ok(recenzije.ToResponse(Viewer.Javno));
    }

    [HttpPost]
    [Authorize]
    public async Task<ActionResult<RecenzijaResponse>> Create(CreateRecenzijaRequest dto)
    {
        var me = User.GetUserId();
        if (me is null) return Unauthorized();

        // Recenziju uvijek ostavlja prijavljeni korisnik, ne ID iz body-ja
        if (dto.UserId != 0 && dto.UserId != me)
            return Forbid();

        // Greške vraćamo kao { message }, isto kao kod rezervacija (frontend prikazuje err.error.message)
        if (dto.Ocjena is < 1 or > 5)
            return BadRequest(new { message = "Ocjena mora biti između 1 i 5." });

        var komentar = dto.Komentar?.Trim() ?? string.Empty;
        if (komentar.Length > MaxDuzinaKomentara)
            return BadRequest(new { message = $"Komentar može imati najviše {MaxDuzinaKomentara} karaktera." });

        try
        {
            var created = await _service.CreateForUserAsync(me.Value, dto.NastavnikId, dto.Ocjena, komentar);
            // Ocjena nastavnika se promijenila — javna lista u kešu više nije tačna
            _cache.Remove(NastavniciController.ListaCacheKey);
            return CreatedAtAction(nameof(GetById), new { id = created.Id }, created.ToResponse(Viewer.From(User)));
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

    [HttpDelete("{id}")]
    [Authorize]
    public async Task<ActionResult> Delete(int id)
    {
        var recenzija = await _service.GetByIdAsync(id);
        if (recenzija is null) return NotFound();

        // Brisati smije autor recenzije ili admin
        if (!User.IsAdmin() && recenzija.UcenikId != User.GetUserId())
            return Forbid();

        await _service.DeleteAsync(recenzija);
        _cache.Remove(NastavniciController.ListaCacheKey);
        return NoContent();
    }
}

public class CreateRecenzijaRequest
{
    public int UserId { get; set; }
    public int NastavnikId { get; set; }
    public int Ocjena { get; set; }
    public string Komentar { get; set; } = string.Empty;
}
