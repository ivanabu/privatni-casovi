namespace Core.DTOs;

public class CreateNastavnikDto
{
    public int UserId { get; set; }
    public string Opis { get; set; } = string.Empty;
    public decimal CijenaPoSatu { get; set; }
    public int Iskustvo { get; set; }
    public bool Online { get; set; }
    public bool Lokacija { get; set; }
}
