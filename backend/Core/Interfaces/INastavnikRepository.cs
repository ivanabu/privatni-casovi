using Core.DTOs;
using Core.Entities;

namespace Core.Interfaces;

public interface INastavnikRepository
{
    Task<List<Nastavnik>> GetAllAsync();
    Task<Nastavnik?> GetByIdAsync(int id);
    Task<Nastavnik?> GetByUserIdAsync(int userId);
    Task<List<Nastavnik>> GetByPredmetAsync(string predmet);
    Task<Nastavnik> CreateAsync(Nastavnik nastavnik);
    Task<Nastavnik> CreateWithDetailsAsync(Nastavnik nastavnik, List<string>? predmeti, List<NivoSaCijenom>? nivoi, List<Dostupnost>? dostupnosti);
    Task<Nastavnik?> UpdateAsync(Nastavnik nastavnik);
    Task<Nastavnik?> UpdateDetailsAsync(int id, Nastavnik nastavnik, List<string>? predmeti, List<NivoSaCijenom>? nivoi, List<Dostupnost>? dostupnosti);
    Task<bool> DeleteAsync(int id);
    Task<int?> GetUserIdAsync(int nastavnikId);
    Task<int?> GetIdByUserIdAsync(int userId);
    Task<NastavnikBookingInfo?> GetBookingInfoAsync(int nastavnikId);
}
