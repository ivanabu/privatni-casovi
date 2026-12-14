using Core.Entities;

namespace Core.Interfaces;

public interface IRecenzijaRepository
{
    Task<List<Recenzija>> GetAllAsync();
    Task<Recenzija?> GetByIdAsync(int id);
    Task<List<Recenzija>> GetByNastavnikIdAsync(int nastavnikId);
    Task<List<Recenzija>> GetByUcenikUserIdAsync(int userId);
    Task<bool> ExistsAsync(int userId, int nastavnikId);
    Task<Recenzija> CreateAsync(Recenzija recenzija);
    Task DeleteAsync(Recenzija recenzija);
    /// <summary>Brisanje bez praćenog objekta — sigurno i kad se transakcija ponavlja.</summary>
    Task DeleteByIdAsync(int id);
    Task RecalculateNastavnikRatingAsync(int nastavnikId);
}
