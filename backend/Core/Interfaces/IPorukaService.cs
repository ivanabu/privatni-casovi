using Core.Entities;

namespace Core.Interfaces;

public interface IPorukaService
{
    Task<List<Poruka>> GetAllAsync();
    Task<Poruka?> GetByIdAsync(int id);
    Task<List<Poruka>> GetConversationAsync(int userId1, int userId2);
    Task<List<Poruka>> GetByUserIdAsync(int userId);
    Task<Poruka> CreateAsync(Poruka poruka);
    Task<Poruka?> GetByKlijentIdAsync(int posiljalacId, string klijentId);
    Task<Poruka?> MarkAsReadAsync(int id);
}
