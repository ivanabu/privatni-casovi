using Core.Entities;
using Core.Interfaces;
using EFCore.Data;
using Microsoft.EntityFrameworkCore;

namespace EFCore.Repositories;

public class AuthCodeRepository : IAuthCodeRepository
{
    private readonly AppDbContext _context;

    public AuthCodeRepository(AppDbContext context)
    {
        _context = context;
    }

    public async Task SaveAsync(string purpose, string email, string codeHash, TimeSpan validFor)
    {
        var now = DateTime.UtcNow;

        // Usput čistimo istekle kodove svih korisnika (indeks na ExpiresAt)
        await _context.AuthCodes.Where(c => c.ExpiresAt < now).ExecuteDeleteAsync();

        // Jedan aktivan kod po (namjena, email): stari se zamjenjuje novim
        await _context.AuthCodes
            .Where(c => c.Purpose == purpose && c.Email == email)
            .ExecuteDeleteAsync();

        _context.AuthCodes.Add(new AuthCode
        {
            Purpose = purpose,
            Email = email,
            CodeHash = codeHash,
            Attempts = 0,
            ExpiresAt = now.Add(validFor),
            CreatedAt = now
        });
        await _context.SaveChangesAsync();
    }

    public Task<AuthCode?> GetActiveAsync(string purpose, string email)
    {
        var now = DateTime.UtcNow;
        return _context.AuthCodes.FirstOrDefaultAsync(c =>
            c.Purpose == purpose && c.Email == email && c.ExpiresAt > now);
    }

    public async Task<bool> TryUseAttemptAsync(int codeId, int maxAttempts)
    {
        // UPDATE ... SET Attempts = Attempts + 1 WHERE Id = @id AND Attempts < @max — jedan atomičan upit
        var promijenjeno = await _context.AuthCodes
            .Where(c => c.Id == codeId && c.Attempts < maxAttempts)
            .ExecuteUpdateAsync(s => s.SetProperty(c => c.Attempts, c => c.Attempts + 1));
        return promijenjeno == 1;
    }

    public Task<int> DeleteExpiredAsync(DateTime nowUtc)
    {
        return _context.AuthCodes.Where(c => c.ExpiresAt < nowUtc).ExecuteDeleteAsync();
    }

    public Task DeleteAsync(string purpose, string email)
    {
        return _context.AuthCodes
            .Where(c => c.Purpose == purpose && c.Email == email)
            .ExecuteDeleteAsync();
    }
}
