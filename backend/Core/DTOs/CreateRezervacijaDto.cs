namespace Core.DTOs;

public class CreateRezervacijaDto
{
    public int NastavnikId { get; set; }
    public int UcenikId { get; set; }
    public string Predmet { get; set; } = string.Empty;
    public DateTime Datum { get; set; }
    public string Vrijeme { get; set; } = string.Empty;
    public int Trajanje { get; set; }
    public decimal Cijena { get; set; }
    public string? Napomena { get; set; }
}
