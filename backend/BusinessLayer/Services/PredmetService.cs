using Core.Entities;
using Core.Interfaces;

namespace BusinessLayer.Services;

public class PredmetService : IPredmetService
{
    private readonly IPredmetRepository _repository;

    public PredmetService(IPredmetRepository repository)
    {
        _repository = repository;
    }

    public async Task<List<Predmet>> GetAllAsync()
    {
        return await _repository.GetAllAsync();
    }

    public async Task<Predmet?> GetByIdAsync(int id)
    {
        return await _repository.GetByIdAsync(id);
    }

    public async Task<Predmet> CreateAsync(Predmet predmet)
    {
        return await _repository.CreateAsync(predmet);
    }
}
