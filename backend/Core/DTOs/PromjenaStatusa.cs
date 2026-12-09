using Core.Entities;

namespace Core.DTOs;

/// <summary>Rezultat promjene statusa rezervacije: rezervacija i status koji je imala prije promjene.</summary>
public sealed record PromjenaStatusa(Rezervacija Rezervacija, string? PrethodniStatus)
{
    /// <summary>False ako je postavljen isti status koji je već bio (npr. dupli klik) — tada se ne šalju obavještenja.</summary>
    public bool Promijenjen =>
        !string.Equals(PrethodniStatus?.Trim(), Rezervacija.Status, StringComparison.OrdinalIgnoreCase);
}
