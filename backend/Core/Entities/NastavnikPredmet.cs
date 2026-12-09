using System.Text.Json.Serialization;

namespace Core.Entities;

// Many-to-many relationship between Nastavnik and Predmet
public class NastavnikPredmet
{
    public int NastavnikId { get; set; }
    [JsonIgnore]
    public Nastavnik Nastavnik { get; set; } = null!;

    public int PredmetId { get; set; }
    public Predmet Predmet { get; set; } = null!;
}
