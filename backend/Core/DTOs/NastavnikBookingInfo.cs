using Core.Entities;

namespace Core.DTOs;

/// <summary>Podaci o nastavniku potrebni za provjeru nove rezervacije (cjenovnik i dostupnost).</summary>
public class NastavnikBookingInfo
{
    public int UserId { get; set; }
    public decimal CijenaPoSatu { get; set; }
    /// <summary>Nastavnik drži online časove (samo tada učenik smije zakazati online čas).</summary>
    public bool Online { get; set; }
    /// <summary>Nastavnik drži časove uživo; ako ne drži, svaki čas kod njega je online.</summary>
    public bool Lokacija { get; set; }
    public List<decimal> NivoCijene { get; set; } = new();
    public List<Dostupnost> Dostupnosti { get; set; } = new();
    /// <summary>Nazivi predmeta koje nastavnik predaje (rezervacija mora biti za jedan od njih).</summary>
    public List<string> Predmeti { get; set; } = new();
}
