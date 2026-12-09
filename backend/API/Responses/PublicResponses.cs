using System.Security.Claims;
using API.Extensions;
using Core.Entities;

namespace API.Responses;

// Odgovori za javne endpointe (nastavnici, recenzije).
// Oblik JSON-a je isti kao ranije, ali korisnik (User) više ne nosi email i telefon,
// osim kad podatke gleda sam taj korisnik ili admin.

public class UserSummaryResponse
{
    public int Id { get; set; }
    public string Ime { get; set; } = string.Empty;
    public string Prezime { get; set; } = string.Empty;
    public string Uloga { get; set; } = string.Empty;
    public string? Avatar { get; set; }
    public string? Grad { get; set; }
    public string? DioGrada { get; set; }
    public DateTime CreatedAt { get; set; }

    // Popunjeno samo za vlasnika naloga ili admina (inače se ne serijalizuje)
    public string? Email { get; set; }
    public string? Telefon { get; set; }
}

public class RecenzijaResponse
{
    public int Id { get; set; }
    public int UcenikId { get; set; }
    public int NastavnikId { get; set; }
    public int Ocjena { get; set; }
    public string Komentar { get; set; } = string.Empty;
    public DateTime Datum { get; set; }
    public UserSummaryResponse? Ucenik { get; set; }
}

public class NastavnikResponse
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public UserSummaryResponse? User { get; set; }
    public string Opis { get; set; } = string.Empty;
    public decimal CijenaPoSatu { get; set; }
    public int Iskustvo { get; set; }
    public decimal Ocjena { get; set; }
    public int BrojRecenzija { get; set; }
    public bool Online { get; set; }
    public bool Lokacija { get; set; }
    public bool Verifikovan { get; set; }

    // Ovi entiteti nemaju lične podatke, a njihove povratne veze ka Nastavniku su [JsonIgnore]
    public List<NastavnikPredmet> NastavnikPredmeti { get; set; } = new();
    public List<NastavnikNivo> NastavnikNivoi { get; set; } = new();
    public List<Dostupnost> Dostupnosti { get; set; } = new();

    public List<RecenzijaResponse> Recenzije { get; set; } = new();
}

public class PorukaResponse
{
    public int Id { get; set; }
    public int PosiljalacId { get; set; }
    public int PrimalacId { get; set; }
    public string Tekst { get; set; } = string.Empty;
    public DateTime Datum { get; set; }
    public bool Procitana { get; set; }
    public UserSummaryResponse? Posiljalac { get; set; }
    public UserSummaryResponse? Primalac { get; set; }
}

public class RezervacijaNastavnikResponse
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public UserSummaryResponse? User { get; set; }
}

public class RezervacijaResponse
{
    public int Id { get; set; }
    public int NastavnikId { get; set; }
    public int UcenikId { get; set; }
    public string Predmet { get; set; } = string.Empty;
    public DateTime Datum { get; set; }
    public string Vrijeme { get; set; } = string.Empty;
    public int Trajanje { get; set; }
    public string Status { get; set; } = string.Empty;
    public decimal Cijena { get; set; }
    public string? Napomena { get; set; }
    public bool Online { get; set; }
    /// <summary>Link za video poziv; rezervacije vide samo njeni učesnici (i admin).</summary>
    public string? LinkZaCas { get; set; }

    // Ime nastavnika treba učeniku (ranije je Nastavnik bio [JsonIgnore], pa je ime bilo prazno)
    public RezervacijaNastavnikResponse? Nastavnik { get; set; }
    public UserSummaryResponse? Ucenik { get; set; }
}

/// <summary>Ko gleda podatke — od toga zavisi da li se vide email i telefon.</summary>
public readonly record struct Viewer(int? UserId, bool IsAdmin)
{
    public static Viewer From(ClaimsPrincipal user) => new(user.GetUserId(), user.IsAdmin());

    /// <summary>
    /// Anonimni posmatrač: nikad ne vidi kontakt podatke. Koristi se za javne liste koje service worker
    /// kešira po URL-u — odgovor ne smije zavisiti od toga ko je prijavljen, inače bi se npr. adminov
    /// odgovor (sa emailovima) na istom uređaju prikazao sljedećem korisniku.
    /// </summary>
    public static Viewer Javno => new(null, false);

    public bool CanSeeContactOf(int userId) => IsAdmin || UserId == userId;
}

public static class PublicResponseMapper
{
    public static UserSummaryResponse? ToSummary(this User? user, Viewer viewer)
    {
        if (user is null) return null;

        var showContact = viewer.CanSeeContactOf(user.Id);
        return new UserSummaryResponse
        {
            Id = user.Id,
            Ime = user.Ime,
            Prezime = user.Prezime,
            Uloga = user.Uloga,
            Avatar = user.Avatar,
            Grad = user.Grad,
            DioGrada = user.DioGrada,
            CreatedAt = user.CreatedAt,
            Email = showContact ? user.Email : null,
            Telefon = showContact ? user.Telefon : null
        };
    }

    public static RecenzijaResponse ToResponse(this Recenzija r, Viewer viewer) => new()
    {
        Id = r.Id,
        UcenikId = r.UcenikId,
        NastavnikId = r.NastavnikId,
        Ocjena = r.Ocjena,
        Komentar = r.Komentar,
        Datum = r.Datum,
        Ucenik = ((User?)r.Ucenik).ToSummary(viewer)
    };

    public static NastavnikResponse ToResponse(this Nastavnik n, Viewer viewer) => new()
    {
        Id = n.Id,
        UserId = n.UserId,
        User = ((User?)n.User).ToSummary(viewer),
        Opis = n.Opis,
        CijenaPoSatu = n.CijenaPoSatu,
        Iskustvo = n.Iskustvo,
        Ocjena = n.Ocjena,
        BrojRecenzija = n.BrojRecenzija,
        Online = n.Online,
        Lokacija = n.Lokacija,
        Verifikovan = n.Verifikovan,
        NastavnikPredmeti = n.NastavnikPredmeti,
        NastavnikNivoi = n.NastavnikNivoi,
        Dostupnosti = n.Dostupnosti,
        Recenzije = n.Recenzije.Select(r => r.ToResponse(viewer)).ToList()
    };

    public static PorukaResponse ToResponse(this Poruka p, Viewer viewer) => new()
    {
        Id = p.Id,
        PosiljalacId = p.PosiljalacId,
        PrimalacId = p.PrimalacId,
        Tekst = p.Tekst,
        Datum = p.Datum,
        Procitana = p.Procitana,
        // Navigacija može biti null (npr. odmah poslije upisa) — tada se polje ne serijalizuje
        Posiljalac = ((User?)p.Posiljalac).ToSummary(viewer),
        Primalac = ((User?)p.Primalac).ToSummary(viewer)
    };

    public static List<PorukaResponse> ToResponse(this IEnumerable<Poruka> items, Viewer viewer) =>
        items.Select(p => p.ToResponse(viewer)).ToList();

    public static RezervacijaResponse ToResponse(this Rezervacija r, Viewer viewer)
    {
        var nastavnik = (Nastavnik?)r.Nastavnik;
        return new RezervacijaResponse
        {
            Id = r.Id,
            NastavnikId = r.NastavnikId,
            UcenikId = r.UcenikId,
            Predmet = r.Predmet,
            Datum = r.Datum,
            Vrijeme = r.Vrijeme,
            Trajanje = r.Trajanje,
            Status = r.Status,
            Cijena = r.Cijena,
            Napomena = r.Napomena,
            Online = r.Online,
            LinkZaCas = r.LinkZaCas,
            Nastavnik = nastavnik is null
                ? null
                : new RezervacijaNastavnikResponse
                {
                    Id = nastavnik.Id,
                    UserId = nastavnik.UserId,
                    User = ((User?)nastavnik.User).ToSummary(viewer)
                },
            Ucenik = ((User?)r.Ucenik).ToSummary(viewer)
        };
    }

    public static List<RezervacijaResponse> ToResponse(this IEnumerable<Rezervacija> items, Viewer viewer) =>
        items.Select(r => r.ToResponse(viewer)).ToList();

    public static List<NastavnikResponse> ToResponse(this IEnumerable<Nastavnik> items, Viewer viewer) =>
        items.Select(n => n.ToResponse(viewer)).ToList();

    public static List<RecenzijaResponse> ToResponse(this IEnumerable<Recenzija> items, Viewer viewer) =>
        items.Select(r => r.ToResponse(viewer)).ToList();
}
