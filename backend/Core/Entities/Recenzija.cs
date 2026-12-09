using System.Text.Json.Serialization;

namespace Core.Entities;

public class Recenzija
{
    public int Id { get; set; }
    // UcenikId je User.Id učenika — isto kao u Rezervacija (ranije je ovdje bio Ucenik.Id)
    public int UcenikId { get; set; }
    public User Ucenik { get; set; } = null!;

    public int NastavnikId { get; set; }
    [JsonIgnore]
    public Nastavnik Nastavnik { get; set; } = null!;

    public int Ocjena { get; set; }
    public string Komentar { get; set; } = string.Empty;
    public DateTime Datum { get; set; }
}
