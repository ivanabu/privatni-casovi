namespace Core.Entities;

public class Poruka
{
    public int Id { get; set; }

    public int PosiljalacId { get; set; }
    public User Posiljalac { get; set; } = null!;

    public int PrimalacId { get; set; }
    public User Primalac { get; set; } = null!;

    public string Tekst { get; set; } = string.Empty;
    public DateTime Datum { get; set; }
    public bool Procitana { get; set; }

    /// <summary>
    /// ID koji poruci daje klijent (red poruka napisanih offline). Isti ID dvaput = ista poruka,
    /// pa ponovljeno slanje (izgubljen odgovor, aplikacija i service worker) ne pravi duplikat.
    /// </summary>
    public string? KlijentId { get; set; }
}
