using System.Text.Json.Serialization;

namespace Core.Entities;

public class Ucenik
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public User User { get; set; } = null!;

    public string? NivoObrazovanja { get; set; } // 'osnovna', 'srednja', 'fakultet', 'ostalo'
    public string? Interesovanja { get; set; } // JSON array stored as string
}
