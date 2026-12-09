namespace Core.Entities;

public class Nastavnik
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public User User { get; set; } = null!;

    public string Opis { get; set; } = string.Empty;
    public decimal CijenaPoSatu { get; set; }
    public int Iskustvo { get; set; } // years
    public decimal Ocjena { get; set; }
    public int BrojRecenzija { get; set; }
    public bool Online { get; set; }
    public bool Lokacija { get; set; }
    public bool Verifikovan { get; set; }

    // Navigation properties
    public List<NastavnikPredmet> NastavnikPredmeti { get; set; } = new();
    public List<NastavnikNivo> NastavnikNivoi { get; set; } = new();
    public List<Dostupnost> Dostupnosti { get; set; } = new();
    public List<Recenzija> Recenzije { get; set; } = new();
    public List<Rezervacija> Rezervacije { get; set; } = new();
}
