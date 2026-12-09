using System.Text.Json.Serialization;

namespace Core.Entities;

public class User
{
    public int Id { get; set; }
    public string Email { get; set; } = string.Empty;
    public string Ime { get; set; } = string.Empty;
    public string Prezime { get; set; } = string.Empty;
    public string Uloga { get; set; } = string.Empty; // 'nastavnik' or 'ucenik'
    public string? Avatar { get; set; }
    public string? Telefon { get; set; }
    public string? Grad { get; set; }
    public string? DioGrada { get; set; }
    [JsonIgnore]
    public string? PasswordHash { get; set; }
    [JsonIgnore]
    public string? PasswordSalt { get; set; }
    public DateTime CreatedAt { get; set; }
    /// <summary>Do kog trenutka je korisnik pregledao obavještenja (za broj nepročitanih).</summary>
    [JsonIgnore]
    public DateTime? ObavjestenjaProcitanaDo { get; set; }
    /// <summary>Ne želi emailove sa novostima (objave admina). Emailovi o rezervacijama i terminima i dalje stižu.</summary>
    [JsonIgnore]
    public bool OdjavljenOdNovosti { get; set; }

    // Navigation properties - Ignore to prevent circular references
    [JsonIgnore]
    public Nastavnik? NastavnikProfile { get; set; }
    [JsonIgnore]
    public Ucenik? UcenikProfile { get; set; }
    [JsonIgnore]
    public List<Rezervacija> RezervacijeKaoUcenik { get; set; } = new();
    [JsonIgnore]
    public List<Poruka> PosilatePoruke { get; set; } = new();
    [JsonIgnore]
    public List<Poruka> PrimljenePoruke { get; set; } = new();
    [JsonIgnore]
    public List<Recenzija> Recenzije { get; set; } = new();
}
