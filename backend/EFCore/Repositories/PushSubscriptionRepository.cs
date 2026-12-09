using Core.Entities;
using Core.Interfaces;
using EFCore.Data;
using Microsoft.EntityFrameworkCore;

namespace EFCore.Repositories;

public class PushSubscriptionRepository : IPushSubscriptionRepository
{
    private readonly AppDbContext _context;

    public PushSubscriptionRepository(AppDbContext context)
    {
        _context = context;
    }

    public async Task<PushSubscription?> GetByEndpointAsync(string endpoint)
    {
        return await _context.PushSubscriptions
            .FirstOrDefaultAsync(ps => ps.Endpoint == endpoint);
    }

    public async Task<List<PushSubscription>> GetByUserIdAsync(int userId)
    {
        return await _context.PushSubscriptions
            .Where(ps => ps.UserId == userId)
            .ToListAsync();
    }

    public async Task<PushSubscription> SaveAsync(PushSubscription subscription)
    {
        var existing = await GetByEndpointAsync(subscription.Endpoint);
        if (existing is not null)
        {
            existing.P256dh = subscription.P256dh;
            existing.Auth = subscription.Auth;
            existing.UserId = subscription.UserId;
            // Osvježena pretplata se računa kao nova (bitno za limit broja uređaja po korisniku)
            existing.CreatedAt = DateTime.UtcNow;
            await _context.SaveChangesAsync();
            return existing;
        }

        _context.PushSubscriptions.Add(subscription);
        await _context.SaveChangesAsync();
        return subscription;
    }

    public async Task TrimForUserAsync(int userId, int maxCount)
    {
        var visak = await _context.PushSubscriptions
            .Where(ps => ps.UserId == userId)
            .OrderByDescending(ps => ps.CreatedAt)
            .ThenByDescending(ps => ps.Id)
            .Skip(maxCount)
            .Select(ps => ps.Id)
            .ToListAsync();
        if (visak.Count == 0) return;

        await _context.PushSubscriptions
            .Where(ps => visak.Contains(ps.Id))
            .ExecuteDeleteAsync();
    }

    public async Task DeleteByEndpointAsync(string endpoint)
    {
        var subscription = await GetByEndpointAsync(endpoint);
        if (subscription is not null)
        {
            _context.PushSubscriptions.Remove(subscription);
            await _context.SaveChangesAsync();
        }
    }
}
