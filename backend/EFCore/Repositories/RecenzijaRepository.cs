using Core.Entities;
using Core.Interfaces;
using EFCore.Data;
using Microsoft.EntityFrameworkCore;

namespace EFCore.Repositories;

public class RecenzijaRepository : IRecenzijaRepository
{
    private readonly AppDbContext _context;

    public RecenzijaRepository(AppDbContext context)
    {
        _context = context;
    }

    public async Task<List<Recenzija>> GetAllAsync()
    {
        return await _context.Recenzije
            .AsNoTracking()
            .Include(r => r.Ucenik)
            .OrderByDescending(r => r.Datum)
            .ToListAsync();
    }

    public async Task<Recenzija?> GetByIdAsync(int id)
    {
        return await _context.Recenzije
            .Include(r => r.Ucenik)
            .Include(r => r.Nastavnik).ThenInclude(n => n.User)
            .FirstOrDefaultAsync(r => r.Id == id);
    }

    public async Task<List<Recenzija>> GetByNastavnikIdAsync(int nastavnikId)
    {
        // Recenzija.Nastavnik se ne serijalizuje ([JsonIgnore]), pa ga ne učitavamo
        return await _context.Recenzije
            .AsNoTracking()
            .Include(r => r.Ucenik)
            .Where(r => r.NastavnikId == nastavnikId)
            .OrderByDescending(r => r.Datum)
            .ToListAsync();
    }

    public async Task<List<Recenzija>> GetByUcenikUserIdAsync(int userId)
    {
        return await _context.Recenzije
            .AsNoTracking()
            .Include(r => r.Ucenik)
            .Where(r => r.UcenikId == userId)
            .OrderByDescending(r => r.Datum)
            .ToListAsync();
    }

    public Task<bool> ExistsAsync(int userId, int nastavnikId)
    {
        return _context.Recenzije.AnyAsync(r => r.UcenikId == userId && r.NastavnikId == nastavnikId);
    }

    public async Task<Recenzija> CreateAsync(Recenzija recenzija)
    {
        _context.Recenzije.Add(recenzija);
        await _context.SaveChangesAsync();
        return recenzija;
    }

    public Task DeleteByIdAsync(int id) =>
        _context.Recenzije.Where(r => r.Id == id).ExecuteDeleteAsync();

    public async Task DeleteAsync(Recenzija recenzija)
    {
        _context.Recenzije.Remove(recenzija);
        await _context.SaveChangesAsync();
    }

    public Task RecalculateNastavnikRatingAsync(int nastavnikId)
    {
        return RatingCalculator.RecalculateAsync(_context, nastavnikId);
    }
}
