using Core.DTOs;
using Core.Entities;

namespace Core.Interfaces;

public interface IRezervacijaService
{
    Task<List<Rezervacija>> GetAllAsync();
    Task<Rezervacija?> GetByIdAsync(int id);
    Task<List<Rezervacija>> GetByNastavnikIdAsync(int nastavnikId);
    Task<List<Rezervacija>> GetByUcenikIdAsync(int ucenikId);
    Task<Rezervacija> CreateAsync(Rezervacija rezervacija);
    /// <summary>Mijenja status; vraća i prethodni status (pročitan unutar lock-a), ili null ako rezervacija ne postoji.</summary>
    Task<PromjenaStatusa?> UpdateStatusAsync(int id, string status);

    /// <summary>
    /// Upisuje (ili briše, kad je link prazan) link za online čas. Dozvoljeno samo za online čas koji je
    /// na čekanju ili potvrđen. Vraća null ako rezervacija ne postoji.
    /// </summary>
    Task<PromjenaLinka?> PostaviLinkZaCasAsync(int id, string? link);

    /// <summary>Označava istekle zahtjeve i završene časove. Poziva ga pozadinski servis.</summary>
    Task<ObradaRokovaResult> ObradiRokoveAsync(DateTime nowUtc);
}
