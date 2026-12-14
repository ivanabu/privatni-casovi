using Core.Entities;

namespace Core.DTOs;

/// <summary>Rezultat upisa linka za online čas: rezervacija i link koji je imala prije (za obavještenje učeniku).</summary>
public sealed record PromjenaLinka(Rezervacija Rezervacija, string? PrethodniLink)
{
    /// <summary>Učenika obavještavamo samo kad link postoji i razlikuje se od prethodnog.</summary>
    public bool TrebaObavijestiti =>
        Rezervacija.LinkZaCas is not null && Rezervacija.LinkZaCas != PrethodniLink;

    public bool PrviPut => PrethodniLink is null;
}
