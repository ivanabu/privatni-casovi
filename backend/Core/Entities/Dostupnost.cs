using System.Text.Json.Serialization;

namespace Core.Entities;

public class Dostupnost
{
    public int Id { get; set; }
    public int NastavnikId { get; set; }
    [JsonIgnore]
    public Nastavnik Nastavnik { get; set; } = null!;

    public string Dan { get; set; } = string.Empty; // 'Ponedeljak', 'Utorak', etc.
    public string Od { get; set; } = string.Empty; // e.g., '14:00'
    public string Do { get; set; } = string.Empty; // e.g., '20:00'
}
