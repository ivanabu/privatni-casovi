using Core.Interfaces;

namespace API.Services;

/// <summary>
/// Pozadinski zadatak koji svakih 5 minuta:
///  - zahtjeve "na čekanju" kojima je prošao rok (sat vremena prije časa) označava kao "istekao"
///    i obavještava učenika da zatraži novi termin;
///  - potvrđene časove koji su se završili označava kao "završeno";
///  - nastavniku šalje podsjetnik ako online čas počinje za sat vremena, a link još nije dodat.
/// </summary>
public class RezervacijeRokoviService : BackgroundService
{
    private static readonly TimeSpan Interval = TimeSpan.FromMinutes(5);
    private static readonly TimeSpan IntervalCiscenja = TimeSpan.FromDays(1);
    private DateTime _poslednjeCiscenje = DateTime.MinValue;

    private readonly IServiceScopeFactory _scopeFactory;
    private readonly ILogger<RezervacijeRokoviService> _logger;

    public RezervacijeRokoviService(IServiceScopeFactory scopeFactory, ILogger<RezervacijeRokoviService> logger)
    {
        _scopeFactory = scopeFactory;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        try
        {
            // Kratka pauza da se aplikacija (i migracije) potpuno pokrenu
            await Task.Delay(TimeSpan.FromSeconds(30), stoppingToken);

            using var timer = new PeriodicTimer(Interval);
            do
            {
                await ObradiAsync();
                await OcistiStaraObavjestenjaAsync();
            }
            while (await timer.WaitForNextTickAsync(stoppingToken));
        }
        catch (OperationCanceledException)
        {
            // Aplikacija se gasi
        }
    }

    private async Task OcistiStaraObavjestenjaAsync()
    {
        if (DateTime.UtcNow - _poslednjeCiscenje < IntervalCiscenja) return;
        _poslednjeCiscenje = DateTime.UtcNow;
        try
        {
            using var scope = _scopeFactory.CreateScope();
            var obrisano = await scope.ServiceProvider.GetRequiredService<ObavjestenjaService>().ObrisiStaraLicnaAsync();
            if (obrisano > 0) _logger.LogInformation("Obrisano {Broj} starih ličnih obavještenja.", obrisano);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Brisanje starih obavještenja nije uspjelo.");
        }
    }

    private async Task ObradiAsync()
    {
        // Greška ne smije da sruši aplikaciju — samo se loguje i pokušava ponovo za 5 minuta
        try
        {
            using var scope = _scopeFactory.CreateScope();
            var service = scope.ServiceProvider.GetRequiredService<IRezervacijaService>();

            var rezultat = await service.ObradiRokoveAsync(DateTime.UtcNow);
            if (rezultat.Istekli > 0 || rezultat.Zavrseni > 0)
            {
                _logger.LogInformation(
                    "Obrada rezervacija: {Istekli} isteklo, {Zavrseni} završeno.",
                    rezultat.Istekli, rezultat.Zavrseni);
            }

            foreach (var id in rezultat.IstekliZaObavjestenje)
                await ObavijestiUcenikaAsync(scope.ServiceProvider, id);

            foreach (var id in rezultat.PodsjetnikZaLink)
                await PodsjetiNastavnikaZaLinkAsync(scope.ServiceProvider, id);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Obrada isteklih rezervacija nije uspjela.");
        }
    }

    private async Task PodsjetiNastavnikaZaLinkAsync(IServiceProvider sp, int rezervacijaId)
    {
        try
        {
            var service = sp.GetRequiredService<IRezervacijaService>();
            var obavjestenja = sp.GetRequiredService<ObavjestenjaService>();
            var email = sp.GetRequiredService<IEmailService>();

            var r = await service.GetByIdAsync(rezervacijaId);
            // Nastavnik je možda dodao link baš u međuvremenu
            if (r?.Nastavnik is null || r.LinkZaCas is not null) return;

            var ucenikIme = r.Ucenik != null ? $"{r.Ucenik.Ime} {r.Ucenik.Prezime}" : "Učenik";

            await obavjestenja.ObavijestiAsync(
                r.Nastavnik.UserId,
                "Dodajte link za online čas",
                $"Online čas iz {r.Predmet} u {r.Vrijeme} ({ucenikIme}) još nema link za video poziv. Dodajte ga u Terminima.",
                "/rezervacije"
            );

            if (r.Nastavnik.User?.Email is string nastavnikEmail)
            {
                await email.SendOnlineLinkReminderAsync(
                    nastavnikEmail, ucenikIme, r.Predmet, r.Datum, r.Vrijeme);
            }
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Podsjetnik za link online časa {Id} nije poslat.", rezervacijaId);
        }
    }

    private async Task ObavijestiUcenikaAsync(IServiceProvider sp, int rezervacijaId)
    {
        try
        {
            var service = sp.GetRequiredService<IRezervacijaService>();
            var obavjestenja = sp.GetRequiredService<ObavjestenjaService>();
            var email = sp.GetRequiredService<IEmailService>();

            var r = await service.GetByIdAsync(rezervacijaId);
            if (r is null) return;

            var nastavnikIme = r.Nastavnik?.User != null
                ? $"{r.Nastavnik.User.Ime} {r.Nastavnik.User.Prezime}"
                : "Nastavnik";

            await obavjestenja.ObavijestiAsync(
                r.UcenikId,
                "Zahtjev za čas je istekao",
                $"{nastavnikIme} nije potvrdio/la čas iz {r.Predmet} na vrijeme. Zatražite novi termin.",
                $"/nastavnik/n{r.NastavnikId}"
            );

            if (r.Ucenik?.Email is string ucenikEmail)
            {
                await email.SendReservationExpiredAsync(
                    ucenikEmail, nastavnikIme, r.Predmet, r.Datum, r.Vrijeme, r.NastavnikId);
            }
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Obavještenje o isteklom zahtjevu {Id} nije poslato.", rezervacijaId);
        }
    }
}
