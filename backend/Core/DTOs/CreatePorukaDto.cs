namespace Core.DTOs;

public class CreatePorukaDto
{
    public int PosiljalacId { get; set; }
    public int PrimalacId { get; set; }
    public string Tekst { get; set; } = string.Empty;
}
