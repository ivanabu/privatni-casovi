using Core.Entities;
using Core.Interfaces;
using EFCore.Data;
using Microsoft.EntityFrameworkCore;

namespace EFCore.Repositories;

public class UserRepository : IUserRepository
{
    private readonly AppDbContext _context;

    public UserRepository(AppDbContext context)
    {
        _context = context;
    }

    public async Task<List<User>> GetAllAsync()
    {
        return await _context.Users.ToListAsync();
    }

    public async Task<User?> GetByIdAsync(int id)
    {
        return await _context.Users.FindAsync(id);
    }

    public async Task<User?> GetByEmailAsync(string email)
    {
        return await _context.Users.FirstOrDefaultAsync(u => u.Email == email);
    }

    public async Task<User> CreateAsync(User user)
    {
        _context.Users.Add(user);
        await _context.SaveChangesAsync();
        return user;
    }

    public async Task<User> UpdateAsync(User user)
    {
        _context.Users.Update(user);
        await _context.SaveChangesAsync();
        return user;
    }

    /// <summary>
    /// Briše korisnika zajedno sa podacima koji imaju Restrict FK (rezervacije, poruke,
    /// recenzije koje je ostavio). Ostalo (profil nastavnika/učenika, dostupnosti,
    /// predmeti, push pretplate, refresh tokeni) baza briše kaskadno.
    /// Sve se radi u jednoj transakciji.
    /// </summary>
    public async Task<bool> DeleteWithRelatedDataAsync(int id)
    {
        var strategy = _context.Database.CreateExecutionStrategy();
        return await strategy.ExecuteAsync(async () =>
        {
            await using var tx = await _context.Database.BeginTransactionAsync();

            if (!await _context.Users.AnyAsync(u => u.Id == id)) return false;

            var nastavnikId = await _context.Nastavnici
                .Where(n => n.UserId == id)
                .Select(n => (int?)n.Id)
                .FirstOrDefaultAsync();

            // Rezervacije: kao učenik (UcenikId = User.Id) i kao nastavnik
            await _context.Rezervacije.Where(r => r.UcenikId == id).ExecuteDeleteAsync();
            if (nastavnikId != null)
                await _context.Rezervacije.Where(r => r.NastavnikId == nastavnikId).ExecuteDeleteAsync();

            await _context.Poruke
                .Where(p => p.PosiljalacId == id || p.PrimalacId == id)
                .ExecuteDeleteAsync();

            // Recenzije koje je korisnik ostavio — zapamti nastavnike da im preračunamo ocjenu
            var ocijenjeniNastavnici = await _context.Recenzije
                .Where(r => r.UcenikId == id)
                .Select(r => r.NastavnikId)
                .Distinct()
                .ToListAsync();
            await _context.Recenzije.Where(r => r.UcenikId == id).ExecuteDeleteAsync();

            await _context.Obavjestenja.Where(o => o.PrimalacId == id).ExecuteDeleteAsync();
            await _context.Users.Where(u => u.Id == id).ExecuteDeleteAsync();

            foreach (var nId in ocijenjeniNastavnici.Where(n => n != nastavnikId))
                await RatingCalculator.RecalculateAsync(_context, nId);

            await tx.CommitAsync();
            return true;
        });
    }

    public async Task DeleteAsync(int id)
    {
        var user = await _context.Users.FindAsync(id);
        if (user != null)
        {
            _context.Users.Remove(user);
            await _context.SaveChangesAsync();
        }
    }
}
