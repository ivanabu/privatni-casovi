namespace Core.DTOs;

public class CreateUserDto
{
    public string Name { get; set; } = string.Empty;
    public string Surname { get; set; } = string.Empty;
    public int RoleId { get; set; }
    public string City { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
}
