using Core.Entities;

namespace Core.Interfaces;

public interface IAuthCodeRepository
{
    /// <summary>Snima novi kod (zamjenjuje postojeći za istu namjenu i email) i briše istekle kodove.</summary>
    Task SaveAsync(string purpose, string email, string codeHash, TimeSpan validFor);

    /// <summary>Vraća kod koji još nije istekao, ili null.</summary>
    Task<AuthCode?> GetActiveAsync(string purpose, string email);

    Task DeleteAsync(string purpose, string email);

    /// <summary>
    /// Atomično troši jedan pokušaj unosa koda. Vraća false ako je kod već iskoristio sve pokušaje
    /// (ili više ne postoji). Atomičnost sprječava da paralelni zahtjevi zaobiđu limit pokušaja.
    /// </summary>
    Task<bool> TryUseAttemptAsync(int codeId, int maxAttempts);

    /// <summary>Briše sve istekle kodove. Vraća broj obrisanih.</summary>
    Task<int> DeleteExpiredAsync(DateTime nowUtc);
}
