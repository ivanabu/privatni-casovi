using System.Text.Json.Serialization;

namespace Core.Entities;

public class Rezervacija
{
    public int Id { get; set; }
    public int NastavnikId { get; set; }
    [JsonIgnore]
    public Nastavnik Nastavnik { get; set; } = null!;

    public int UcenikId { get; set; }
    public User Ucenik { get; set; } = null!;

    public string Predmet { get; set; } = string.Empty;
    public DateTime Datum { get; set; }
    public string Vrijeme { get; set; } = string.Empty; // e.g., '15:00'
    public int Trajanje { get; set; } // minutes
    public string Status { get; set; } = string.Empty; // 'na_cekanju', 'potvrdjeno', 'otkazano', 'zavrseno'
    public decimal Cijena { get; set; }
    public string? Napomena { get; set; }

    /// <summary>Čas se drži online (video poziv), a ne uživo. Bira učenik pri zakazivanju, ako nastavnik drži online časove.</summary>
    public bool Online { get; set; }

    /// <summary>
    /// Link za video poziv (Zoom, Google Meet…) koji upisuje nastavnik; vide ga samo nastavnik i učenik tog časa.
    /// Provjera adrese: Core.Validation.OnlineCasLink.
    /// </summary>
    public string? LinkZaCas { get; set; }

    /// <summary>
    /// Nastavniku je poslat podsjetnik da doda link (online čas bez linka, sat prije početka).
    /// Šalje se najviše jednom po času.
    /// </summary>
    [JsonIgnore]
    public bool PodsjetnikZaLinkPoslat { get; set; }
}
