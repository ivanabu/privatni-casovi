using System.Text.Json.Serialization;

namespace Core.Entities;

public class Predmet
{
    public int Id { get; set; }
    public string Naziv { get; set; } = string.Empty;

    // Navigation properties
    [JsonIgnore]
    public List<NastavnikPredmet> NastavnikPredmeti { get; set; } = new();
}
