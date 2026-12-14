using Core.DTOs;
using Core.Entities;
using Core.Interfaces;

namespace BusinessLayer.Services;

public class UserService : IUserService
{
    private readonly IUserRepository _userRepository;

    public UserService(IUserRepository userRepository)
    {
        _userRepository = userRepository;
    }

    public async Task<List<User>> GetAllAsync()
    {
        return await _userRepository.GetAllAsync();
    }

    public async Task<User?> GetByIdAsync(int id)
    {
        return await _userRepository.GetByIdAsync(id);
    }

    public async Task<User> CreateAsync(CreateUserDto dto)
    {
        var user = new User
        {
            Ime = dto.Name,
            Prezime = dto.Surname,
            Uloga = dto.RoleId == 1 ? "nastavnik" : "ucenik",
            Grad = dto.City,
            Email = dto.Email,
            CreatedAt = DateTime.UtcNow
        };

        return await _userRepository.CreateAsync(user);
    }

    public async Task<User> UpdateAsync(User user)
    {
        return await _userRepository.UpdateAsync(user);
    }

    public Task<bool> DeleteWithRelatedDataAsync(int id) => _userRepository.DeleteWithRelatedDataAsync(id);

    public async Task DeleteAsync(int id)
    {
        await _userRepository.DeleteAsync(id);
    }
}
