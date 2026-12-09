using Core.DTOs;
using Core.Entities;

namespace Core.Interfaces;

public interface IUserService
{
    Task<List<User>> GetAllAsync();
    Task<User?> GetByIdAsync(int id);
    Task<User> CreateAsync(CreateUserDto dto);
    Task<User> UpdateAsync(User user);
    Task DeleteAsync(int id);
    Task<bool> DeleteWithRelatedDataAsync(int id);
}
