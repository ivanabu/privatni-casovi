using Core.Entities;
using Core.Interfaces;
using EFCore.Data;
using Microsoft.EntityFrameworkCore;

namespace EFCore.Repositories;

public class RefreshTokenRepository : IRefreshTokenRepository
{
    private readonly AppDbContext _context;

    public RefreshTokenRepository(AppDbContext context)
    {
        _context = context;
    }

    public async Task<RefreshToken> CreateAsync(RefreshToken token)
    {
        _context.RefreshTokens.Add(token);
        await _context.SaveChangesAsync();
        return token;
    }

    public async Task<RefreshToken?> GetByTokenAsync(string token)
    {
        return await _context.RefreshTokens
            .Include(rt => rt.User)
            .FirstOrDefaultAsync(rt => rt.Token == token);
    }

    public async Task<bool> TryRevokeAsync(int id)
    {
        var izmijenjeno = await _context.RefreshTokens
            .Where(rt => rt.Id == id && rt.RevokedAt == null)
            .ExecuteUpdateAsync(s => s.SetProperty(rt => rt.RevokedAt, DateTime.UtcNow));
        return izmijenjeno == 1;
    }

    public async Task RevokeAsync(RefreshToken token)
    {
        token.RevokedAt = DateTime.UtcNow;
        await _context.SaveChangesAsync();
    }

    public Task<int> DeleteStaleAsync(DateTime nowUtc)
    {
        var opozvanPrije = nowUtc.AddDays(-7);
        return _context.RefreshTokens
            .Where(rt => rt.ExpiresAt < nowUtc || (rt.RevokedAt != null && rt.RevokedAt < opozvanPrije))
            .ExecuteDeleteAsync();
    }

    public async Task RevokeAllForUserAsync(int userId)
    {
        var tokens = await _context.RefreshTokens
            .Where(rt => rt.UserId == userId && rt.RevokedAt == null)
            .ToListAsync();
        foreach (var t in tokens)
            t.RevokedAt = DateTime.UtcNow;
        await _context.SaveChangesAsync();
    }
}
