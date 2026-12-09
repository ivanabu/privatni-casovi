using Core.Entities;
using Core.Interfaces;
using EFCore.Data;
using Microsoft.EntityFrameworkCore;

namespace EFCore.Repositories;

public class PredmetRepository : IPredmetRepository
{
    private readonly AppDbContext _context;

    public PredmetRepository(AppDbContext context)
    {
        _context = context;
    }

    public async Task<List<Predmet>> GetAllAsync()
    {
        return await _context.Predmeti.ToListAsync();
    }

    public async Task<Predmet?> GetByIdAsync(int id)
    {
        return await _context.Predmeti.FindAsync(id);
    }

    public async Task<Predmet> CreateAsync(Predmet predmet)
    {
        _context.Predmeti.Add(predmet);
        await _context.SaveChangesAsync();
        return predmet;
    }
}
