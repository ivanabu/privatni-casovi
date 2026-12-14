using Core.DTOs;
using Core.Entities;
using Core.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using API.Extensions;

namespace API.Controllers;

[ApiController]
[Route("api/[controller]")]
public class UsersController : ControllerBase
{
    private const int MaxNameLength = 100;
    private const int MaxTelefonLength = 30;
    private const int MaxGradLength = 100;

    private readonly IUserService _userService;

    public UsersController(IUserService userService)
    {
        _userService = userService;
    }

    [HttpGet]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<List<User>>> GetAll()
    {
        var users = await _userService.GetAllAsync();
        return Ok(users);
    }

    // Frontend ovaj endpoint ne koristi; bio je javan, pa je svako mogao redom (po ID-ju)
    // izlistati imena svih korisnika, i učenika. Sada samo vlasnik naloga ili admin.
    [HttpGet("{id:int}")]
    [Authorize]
    public async Task<ActionResult<User>> GetById(int id)
    {
        if (User.GetUserId() != id && !User.IsAdmin()) return Forbid();

        var user = await _userService.GetByIdAsync(id);
        if (user is null) return NotFound();
        return Ok(user);
    }

    [HttpGet("me")]
    [Authorize]
    public async Task<ActionResult<User>> GetCurrentUser()
    {
        var userId = GetUserIdFromClaims();
        if (userId is null) return Unauthorized("User token is required");

        var user = await _userService.GetByIdAsync(userId.Value);
        if (user is null) return NotFound("User profile not found");

        return Ok(user);
    }

    [HttpPut("me")]
    [Authorize]
    public async Task<ActionResult<User>> UpdateCurrentUser(UpdateUserRequest dto)
    {
        var userId = GetUserIdFromClaims();
        if (userId is null) return Unauthorized("User token is required");

        var user = await _userService.GetByIdAsync(userId.Value);
        if (user is null) return NotFound("User profile not found");

        if (dto.Ime?.Trim().Length > MaxNameLength || dto.Prezime?.Trim().Length > MaxNameLength ||
            dto.Telefon?.Trim().Length > MaxTelefonLength ||
            dto.Grad?.Trim().Length > MaxGradLength || dto.DioGrada?.Trim().Length > MaxGradLength)
        {
            return BadRequest("Neko od polja je predugačko.");
        }
        if (dto.Ime != null && string.IsNullOrWhiteSpace(dto.Ime) ||
            dto.Prezime != null && string.IsNullOrWhiteSpace(dto.Prezime))
        {
            return BadRequest("Ime i prezime ne mogu biti prazni.");
        }

        if (dto.Ime != null) user.Ime = dto.Ime.Trim();
        if (dto.Prezime != null) user.Prezime = dto.Prezime.Trim();
        if (dto.Telefon != null) user.Telefon = dto.Telefon.Trim();
        if (dto.Grad != null) user.Grad = dto.Grad.Trim();
        if (dto.DioGrada != null) user.DioGrada = dto.DioGrada.Trim();
        if (dto.Uloga != null)
        {
            var novaUloga = dto.Uloga.ToLower().Trim();
            // Korisnik smije birati samo ucenik/nastavnik; admin ne može sam sebi promijeniti ulogu
            if (novaUloga == user.Uloga)
            {
                // nema promjene
            }
            else if (!Roles.IsSelfAssignable(novaUloga))
                return BadRequest("Nedozvoljena uloga.");
            else if (user.Uloga == Roles.Admin)
                return BadRequest("Uloga administratora se ne može mijenjati.");
            else
                user.Uloga = novaUloga;
        }

        var updated = await _userService.UpdateAsync(user);
        return Ok(updated);
    }

    [HttpDelete("me")]
    [Authorize]
    public async Task<IActionResult> DeleteCurrentUser()
    {
        var userId = GetUserIdFromClaims();
        if (userId is null) return Unauthorized("User token is required");

        var user = await _userService.GetByIdAsync(userId.Value);
        if (user is null) return NotFound("User profile not found");

        // Briše i rezervacije, poruke i recenzije korisnika (inače FK Restrict ruši brisanje)
        var deleted = await _userService.DeleteWithRelatedDataAsync(userId.Value);
        if (!deleted) return NotFound("User profile not found");
        return NoContent();
    }

    [HttpPost]
    [Authorize(Roles = Roles.Admin)]
    public async Task<ActionResult<User>> Create(CreateUserRequest dto)
    {
        var ime = (dto.Ime ?? dto.Name)?.Trim();
        var prezime = (dto.Prezime ?? dto.Surname)?.Trim();
        var grad = (dto.Grad ?? dto.City)?.Trim();
        var email = dto.Email?.Trim();

        if (string.IsNullOrWhiteSpace(ime) ||
            string.IsNullOrWhiteSpace(prezime) ||
            string.IsNullOrWhiteSpace(email))
        {
            return BadRequest("Polja ime, prezime i email su obavezna.");
        }

        var roleId = dto.RoleId ?? (dto.Uloga?.ToLower() == "nastavnik" ? 1 : 2);

        var createDto = new CreateUserDto
        {
            Name = ime,
            Surname = prezime,
            City = grad ?? string.Empty,
            Email = email,
            RoleId = roleId
        };

        var user = await _userService.CreateAsync(createDto);
        return CreatedAtAction(nameof(GetById), new { id = user.Id }, user);
    }

    private int? GetUserIdFromClaims() => User.GetUserId();
}

public class CreateUserRequest
{
    // Existing API shape
    public string? Name { get; set; }
    public string? Surname { get; set; }
    public int? RoleId { get; set; }
    public string? City { get; set; }

    // Frontend shape
    public string? Ime { get; set; }
    public string? Prezime { get; set; }
    public string? Uloga { get; set; } // "nastavnik" | "ucenik"
    public string? Grad { get; set; }

    [EmailAddress]
    public string? Email { get; set; }
}

public class UpdateUserRequest
{
    public string? Ime { get; set; }
    public string? Prezime { get; set; }
    public string? Telefon { get; set; }
    public string? Grad { get; set; }
    public string? DioGrada { get; set; }
    public string? Uloga { get; set; }
}
