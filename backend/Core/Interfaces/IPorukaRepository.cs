using Core.Entities;

namespace Core.Interfaces;

public interface IPorukaRepository
{
    Task<List<Poruka>> GetAllAsync();
    Task<Poruka?> GetByIdAsync(int id);
    Task<List<Poruka>> GetConversationAsync(int userId1, int userId2);
    Task<List<Poruka>> GetByUserIdAsync(int userId);
    Task<Poruka> CreateAsync(Poruka poruka);
    Task<Poruka?> GetByKlijentIdAsync(int posiljalacId, string klijentId);
    Task<Poruka?> MarkAsReadAsync(int id);

    /// <summary>Broj nepročitanih poruka korisnika — za broj na ikonici aplikacije (push).</summary>
    Task<int> CountUnreadAsync(int primalacId);
}
