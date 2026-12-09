using Core.Entities;

namespace Core.Interfaces;

public interface IRecenzijaService
{
    Task<List<Recenzija>> GetAllAsync();
    Task<Recenzija?> GetByIdAsync(int id);
    Task<List<Recenzija>> GetByNastavnikIdAsync(int nastavnikId);
    Task<List<Recenzija>> GetByUcenikUserIdAsync(int userId);

    /// <summary>Kreira recenziju u ime korisnika. Baca InvalidOperationException ako recenzija već postoji.</summary>
    Task<Recenzija> CreateForUserAsync(int userId, int nastavnikId, int ocjena, string komentar);

    Task DeleteAsync(Recenzija recenzija);
}
