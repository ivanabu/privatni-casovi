using API.Extensions;
using Core.Entities;
using Core.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace API.Controllers;

[ApiController]
[Route("api/[controller]")]
public class PredmetiController : ControllerBase
{
    private readonly IPredmetService _service;

    public PredmetiController(IPredmetService service)
    {
        _service = service;
    }

    [HttpGet]
    public async Task<ActionResult<List<Predmet>>> GetAll()
    {
        var predmeti = await _service.GetAllAsync();
        return Ok(predmeti);
    }

    [HttpGet("{id}")]
    public async Task<ActionResult<Predmet>> GetById(int id)
    {
        var predmet = await _service.GetByIdAsync(id);
        if (predmet is null) return NotFound();
        return Ok(predmet);
    }

    [HttpPost]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<Predmet>> Create(Predmet predmet)
    {
        var created = await _service.CreateAsync(predmet);
        return CreatedAtAction(nameof(GetById), new { id = created.Id }, created);
    }
}
