using System.Text.Json.Serialization;

namespace Core.Entities;

public class NivoObrazovanja
{
    public int Id { get; set; }
    public string Naziv { get; set; } = string.Empty; // 'osnovna', 'srednja', 'fakultet', 'ostalo'

    // Navigation properties
    [JsonIgnore]
    public List<NastavnikNivo> NastavnikNivoi { get; set; } = new();
}
