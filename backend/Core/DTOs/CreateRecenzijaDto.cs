namespace Core.DTOs;

public class CreateRecenzijaDto
{
    public int UcenikId { get; set; }
    public int NastavnikId { get; set; }
    public int Ocjena { get; set; }
    public string Komentar { get; set; } = string.Empty;
}
