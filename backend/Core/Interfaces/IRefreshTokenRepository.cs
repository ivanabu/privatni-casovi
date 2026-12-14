using Core.Entities;

namespace Core.Interfaces;

public interface IRefreshTokenRepository
{
    Task<RefreshToken> CreateAsync(RefreshToken token);
    Task<RefreshToken?> GetByTokenAsync(string token);
    Task RevokeAsync(RefreshToken token);
    /// <summary>Opoziva token samo ako još nije opozvan; vraća false ako ga je neko već iskoristio.</summary>
    Task<bool> TryRevokeAsync(int id);
    Task RevokeAllForUserAsync(int userId);

    /// <summary>Briše istekle tokene i tokene opozvane prije više od 7 dana. Vraća broj obrisanih.</summary>
    Task<int> DeleteStaleAsync(DateTime nowUtc);
}
