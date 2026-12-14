namespace Core.DTOs;

/// <summary>Rezultat periodične obrade rezervacija (istekli zahtjevi i završeni časovi).</summary>
public class ObradaRokovaResult
{
    /// <summary>Zahtjevi koji su upravo istekli i o kojima treba obavijestiti učenika.</summary>
    public List<int> IstekliZaObavjestenje { get; } = new();
    /// <summary>Potvrđeni online časovi bez linka za koje nastavniku treba poslati podsjetnik.</summary>
    public List<int> PodsjetnikZaLink { get; } = new();
    public int Istekli { get; set; }
    public int Zavrseni { get; set; }
}
