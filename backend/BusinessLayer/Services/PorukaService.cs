using Core.Entities;
using Core.Interfaces;

namespace BusinessLayer.Services;

public class PorukaService : IPorukaService
{
    private readonly IPorukaRepository _repository;

    public PorukaService(IPorukaRepository repository)
    {
        _repository = repository;
    }

    public async Task<List<Poruka>> GetAllAsync()
    {
        return await _repository.GetAllAsync();
    }

    public async Task<Poruka?> GetByIdAsync(int id)
    {
        return await _repository.GetByIdAsync(id);
    }

    public async Task<List<Poruka>> GetConversationAsync(int userId1, int userId2)
    {
        return await _repository.GetConversationAsync(userId1, userId2);
    }

    public async Task<List<Poruka>> GetByUserIdAsync(int userId)
    {
        return await _repository.GetByUserIdAsync(userId);
    }

    public Task<Poruka?> GetByKlijentIdAsync(int posiljalacId, string klijentId)
    {
        return _repository.GetByKlijentIdAsync(posiljalacId, klijentId);
    }

    public async Task<Poruka> CreateAsync(Poruka poruka)
    {
        poruka.Datum = DateTime.UtcNow;
        poruka.Procitana = false;
        return await _repository.CreateAsync(poruka);
    }

    public async Task<Poruka?> MarkAsReadAsync(int id)
    {
        return await _repository.MarkAsReadAsync(id);
    }
}
