using Core.Entities;

namespace Core.Interfaces;

public interface IPredmetService
{
    Task<List<Predmet>> GetAllAsync();
    Task<Predmet?> GetByIdAsync(int id);
    Task<Predmet> CreateAsync(Predmet predmet);
}
