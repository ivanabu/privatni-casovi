using Core.Entities;

namespace Core.Interfaces;

public interface ITokenService
{
    string CreateAccessToken(User user);
    RefreshToken CreateRefreshToken(int userId);
}
