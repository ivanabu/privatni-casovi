using Core.Entities;

namespace Core.Interfaces;

public interface IRezervacijaRepository
{
    Task<List<Rezervacija>> GetAllAsync();
    Task<Rezervacija?> GetByIdAsync(int id);
    Task<List<Rezervacija>> GetByNastavnikIdAsync(int nastavnikId);
    Task<List<Rezervacija>> GetByUcenikIdAsync(int ucenikId);
    Task<List<Rezervacija>> GetActiveByUcenikAndDateAsync(int ucenikId, DateTime datum);
    Task<List<Rezervacija>> GetConfirmedByNastavnikAndDateAsync(int nastavnikId, DateTime datum);
    Task<Rezervacija> CreateAsync(Rezervacija rezervacija);
    Task<Rezervacija?> UpdateStatusAsync(int id, string status);
    Task<string?> GetCurrentStatusAsync(int id);
    Task<bool> HasCompletedAsync(int ucenikUserId, int nastavnikId);
    Task<List<Rezervacija>> GetOpenBeforeAsync(DateTime datumDo);
    Task<bool> TryChangeStatusAsync(int id, string? fromStatus, string toStatus);
    /// <summary>Upisuje link samo ako je čas online i na čekanju ili potvrđen (jednim uslovnim UPDATE-om).</summary>
    Task<bool> TryPostaviLinkZaCasAsync(int id, string? link);
    /// <summary>
    /// Označava da je nastavniku poslat podsjetnik za link — samo ako je čas i dalje potvrđen, online,
    /// bez linka i bez ranijeg podsjetnika. Vraća false ako podsjetnik ne treba slati.
    /// </summary>
    Task<bool> TryOznaciPodsjetnikZaLinkAsync(int id);
}
