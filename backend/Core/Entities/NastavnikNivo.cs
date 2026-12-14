using System.Text.Json.Serialization;

namespace Core.Entities;

// Many-to-many relationship between Nastavnik and NivoObrazovanja
public class NastavnikNivo
{
    public int NastavnikId { get; set; }
    [JsonIgnore]
    public Nastavnik Nastavnik { get; set; } = null!;

    public int NivoObrazovanjaId { get; set; }
    public NivoObrazovanja NivoObrazovanja { get; set; } = null!;

    public decimal? Cijena { get; set; }
}
