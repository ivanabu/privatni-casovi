using Core.Entities;

namespace Core.Interfaces;

public interface IPushSubscriptionRepository
{
    Task<PushSubscription?> GetByEndpointAsync(string endpoint);
    Task<List<PushSubscription>> GetByUserIdAsync(int userId);
    Task<PushSubscription> SaveAsync(PushSubscription subscription);
    Task DeleteByEndpointAsync(string endpoint);

    /// <summary>Ostavlja samo najnovijih maxCount pretplata korisnika, starije briše.</summary>
    Task TrimForUserAsync(int userId, int maxCount);
}
