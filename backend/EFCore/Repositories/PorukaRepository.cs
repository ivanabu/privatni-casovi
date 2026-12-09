using Core.Entities;
using Core.Interfaces;
using EFCore.Data;
using Microsoft.EntityFrameworkCore;

namespace EFCore.Repositories;

public class PorukaRepository : IPorukaRepository
{
    private readonly AppDbContext _context;

    public PorukaRepository(AppDbContext context)
    {
        _context = context;
    }

    public async Task<List<Poruka>> GetAllAsync()
    {
        return await _context.Poruke
            .AsNoTracking()
            .Include(p => p.Posiljalac)
            .Include(p => p.Primalac)
            .OrderByDescending(p => p.Datum)
            .ToListAsync();
    }

    public async Task<Poruka?> GetByIdAsync(int id)
    {
        return await _context.Poruke
            .Include(p => p.Posiljalac)
            .Include(p => p.Primalac)
            .FirstOrDefaultAsync(p => p.Id == id);
    }

    public async Task<List<Poruka>> GetConversationAsync(int userId1, int userId2)
    {
        return await _context.Poruke
            .AsNoTracking()
            .Include(p => p.Posiljalac)
            .Include(p => p.Primalac)
            .Where(p => (p.PosiljalacId == userId1 && p.PrimalacId == userId2) ||
                       (p.PosiljalacId == userId2 && p.PrimalacId == userId1))
            .OrderBy(p => p.Datum)
            .ToListAsync();
    }

    public async Task<List<Poruka>> GetByUserIdAsync(int userId)
    {
        return await _context.Poruke
            .AsNoTracking()
            .Include(p => p.Posiljalac)
            .Include(p => p.Primalac)
            .Where(p => p.PosiljalacId == userId || p.PrimalacId == userId)
            .OrderByDescending(p => p.Datum)
            .ToListAsync();
    }

    public Task<Poruka?> GetByKlijentIdAsync(int posiljalacId, string klijentId)
    {
        return _context.Poruke
            .Include(p => p.Posiljalac)
            .Include(p => p.Primalac)
            .FirstOrDefaultAsync(p => p.PosiljalacId == posiljalacId && p.KlijentId == klijentId);
    }

    public async Task<Poruka> CreateAsync(Poruka poruka)
    {
        _context.Poruke.Add(poruka);
        await _context.SaveChangesAsync();
        return poruka;
    }

    public Task<int> CountUnreadAsync(int primalacId)
    {
        return _context.Poruke.CountAsync(p => p.PrimalacId == primalacId && !p.Procitana);
    }

    public async Task<Poruka?> MarkAsReadAsync(int id)
    {
        var poruka = await _context.Poruke.FindAsync(id);
        if (poruka == null) return null;

        poruka.Procitana = true;
        await _context.SaveChangesAsync();
        return poruka;
    }
}
