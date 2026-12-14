using Core.Entities;
using Core.DTOs;
using Core.Exceptions;
using Core.Interfaces;
using Core.Time;
using Core.Validation;

namespace BusinessLayer.Services;

public class RezervacijaService : IRezervacijaService
{
    private readonly IRezervacijaRepository _repository;
    private readonly INastavnikRepository _nastavnikRepository;
    private readonly ITransactionRunner _transactions;

    public RezervacijaService(
        IRezervacijaRepository repository,
        INastavnikRepository nastavnikRepository,
        ITransactionRunner transactions)
    {
        _repository = repository;
        _nastavnikRepository = nastavnikRepository;
        _transactions = transactions;
    }

    public async Task<List<Rezervacija>> GetAllAsync()
    {
        return await _repository.GetAllAsync();
    }

    public async Task<Rezervacija?> GetByIdAsync(int id)
    {
        return await _repository.GetByIdAsync(id);
    }

    public async Task<List<Rezervacija>> GetByNastavnikIdAsync(int nastavnikId)
    {
        return await _repository.GetByNastavnikIdAsync(nastavnikId);
    }

    public async Task<List<Rezervacija>> GetByUcenikIdAsync(int ucenikId)
    {
        return await _repository.GetByUcenikIdAsync(ucenikId);
    }

    public async Task<Rezervacija> CreateAsync(Rezervacija rezervacija)
    {
        // Pravila koja ne smiju zavisiti od toga šta pošalje frontend
        var info = await _nastavnikRepository.GetBookingInfoAsync(rezervacija.NastavnikId)
            ?? throw new NevazeciZahtjevException("Nastavnik ne postoji.");

        var pocetak = LokalnoVrijeme.PocetakUtc(rezervacija.Datum, rezervacija.Vrijeme)
            ?? throw new NevazeciZahtjevException("Nevažeće vrijeme termina.");
        if (pocetak - RezervacijaRokovi.RokZaPotvrdu <= DateTime.UtcNow)
            throw new NevazeciZahtjevException("Termin morate zakazati najmanje sat vremena unaprijed.");

        ProvjeriDostupnost(info, rezervacija);
        ProvjeriPredmet(info, rezervacija);
        rezervacija.Cijena = IzracunajCijenu(info, rezervacija.Cijena, rezervacija.Trajanje);

        // Nastavnik koji drži samo online časove: čas je online i kad klijent to nije poslao (npr. stariji offline red)
        if (info.Online && !info.Lokacija)
            rezervacija.Online = true;
        if (rezervacija.Online && !info.Online)
            throw new NevazeciZahtjevException("Ovaj nastavnik ne drži online časove. Izaberite čas uživo.");
        // Link upisuje samo nastavnik, poslije zakazivanja (PostaviLinkZaCasAsync)
        rezervacija.LinkZaCas = null;

        // Provjera preklapanja i upis su atomični za istog učenika,
        // pa dva istovremena zahtjeva ne mogu napraviti preklopljene termine
        return await _transactions.RunLockedAsync($"rezervacija-ucenik:{rezervacija.UcenikId}", async () =>
        {
            var sameDay = await _repository.GetActiveByUcenikAndDateAsync(
                rezervacija.UcenikId,
                rezervacija.Datum
            );

            if (HasOverlap(rezervacija, sameDay))
            {
                throw new KonfliktException(
                    "Učenik već ima zakazan termin koji se preklapa sa izabranim vremenom."
                );
            }

            // Termin koji je nastavnik već potvrdio drugom učeniku se ne može ni zatražiti
            // (zahtjev se nikad ne bi mogao potvrditi i samo bi istekao)
            var zauzeto = await _repository.GetConfirmedByNastavnikAndDateAsync(
                rezervacija.NastavnikId,
                rezervacija.Datum
            );
            if (HasOverlap(rezervacija, zauzeto))
            {
                throw new KonfliktException("Termin je zauzet. Izaberite drugo vrijeme.");
            }

            // Novi objekat unutar lambde: ako se transakcija ponovi, ne pokušavamo
            // ponovo da ubacimo entitet koji je već dobio Id
            return await _repository.CreateAsync(Copy(rezervacija));
        });
    }

    public async Task<PromjenaStatusa?> UpdateStatusAsync(int id, string status)
    {
        status = (status ?? string.Empty).Trim().ToLowerInvariant();
        if (!RezervacijaStatus.JeValidanZaKorisnika(status))
            throw new NevazeciZahtjevException("Nevažeći status.");

        var rezervacija = await _repository.GetByIdAsync(id);
        if (rezervacija is null) return null;

        // Sve promjene statusa jednog nastavnika idu jedna po jedna, a status se čita svjež
        // iz baze unutar lock-a — tako npr. istovremena potvrda i otkazivanje ne mogu proći oba
        return await _transactions.RunLockedAsync($"rezervacija-nastavnik:{rezervacija.NastavnikId}", async () =>
        {
            var trenutniStatus = await _repository.GetCurrentStatusAsync(id);

            if (!RezervacijaStatus.JeDozvoljenPrelaz(trenutniStatus, status))
            {
                throw new KonfliktException(
                    $"Status rezervacije se ne može promijeniti iz '{trenutniStatus}' u '{status}'."
                );
            }

            if (status == RezervacijaStatus.Otkazano &&
                trenutniStatus == RezervacijaStatus.Potvrdjeno &&
                LokalnoVrijeme.PocetakUtc(rezervacija.Datum, rezervacija.Vrijeme) is DateTime pocetakCasa &&
                pocetakCasa <= DateTime.UtcNow)
            {
                // Održan (ili započet) čas se ne otkazuje: učenik bi dobio lažno obavještenje
                // i ne bi mogao ostaviti recenziju
                throw new KonfliktException("Čas je već počeo, pa se više ne može otkazati.");
            }

            if (status == RezervacijaStatus.Zavrseno &&
                RezervacijaRokovi.KrajUtc(rezervacija) is DateTime kraj && kraj > DateTime.UtcNow)
            {
                // Inače bi se recenzija mogla ostaviti za čas koji se još nije ni održao
                throw new KonfliktException("Čas možete označiti kao završen tek nakon što se održi.");
            }

            if (status == RezervacijaStatus.Potvrdjeno)
            {
                // Zahtjev se može potvrditi najkasnije sat vremena prije početka časa,
                // poslije toga je istekao i učenik treba da zatraži novi termin
                if (RezervacijaRokovi.JeProsaoRokZaPotvrdu(rezervacija, DateTime.UtcNow))
                {
                    throw new KonfliktException(
                        "Zahtjev je istekao: čas se mora potvrditi najkasnije sat vremena prije početka. Učenik treba da zatraži novi termin."
                    );
                }

                var sameDay = await _repository.GetConfirmedByNastavnikAndDateAsync(
                    rezervacija.NastavnikId,
                    rezervacija.Datum
                );

                // Exclude current reservation if already confirmed
                sameDay = sameDay.Where(r => r.Id != rezervacija.Id).ToList();

                if (HasOverlap(rezervacija, sameDay))
                {
                    throw new KonfliktException(
                        "Nastavnik već ima potvrđen termin koji se preklapa sa ovim vremenom."
                    );
                }
            }

            // Upis je uslovan: prolazi samo ako je status u bazi i dalje onaj koji smo pročitali.
            // Pozadinski servis mijenja status bez ovog lock-a (npr. na_cekanju → istekao),
            // pa bezuslovni upis ne bi smio da pregazi takvu promjenu.
            if (!await _repository.TryChangeStatusAsync(id, trenutniStatus, status))
            {
                throw new KonfliktException(
                    "Status rezervacije je u međuvremenu promijenjen. Osvježite stranicu i pokušajte ponovo."
                );
            }

            // Napomena: "rezervacija" može biti isti praćeni objekat koji je učitao i kontroler,
            // pa prethodni status vraćamo posebno (pročitan iz baze unutar lock-a)
            rezervacija.Status = status;
            return new PromjenaStatusa(rezervacija, trenutniStatus);
        });
    }

    /// <summary>
    /// Isto pravilo kao na frontendu: ako nastavnik za taj dan ima unesene termine dostupnosti,
    /// čas mora cijeli stati u jedan od njih; dan bez unesenih termina znači da je slobodan cijeli dan.
    /// </summary>
    private static void ProvjeriDostupnost(NastavnikBookingInfo info, Rezervacija rezervacija)
    {
        if (info.Dostupnosti.Count == 0) return;

        var dan = LokalnoVrijeme.NazivDana(LokalnoVrijeme.LokalniDatum(rezervacija.Datum));
        var terminiDana = info.Dostupnosti.Where(d => d.Dan == dan).ToList();
        if (terminiDana.Count == 0) return;

        if (!LokalnoVrijeme.TryParseVrijeme(rezervacija.Vrijeme, out var pocetak))
            throw new NevazeciZahtjevException("Nevažeće vrijeme termina.");
        var kraj = pocetak.Add(TimeSpan.FromMinutes(rezervacija.Trajanje));

        var uklapaSe = terminiDana.Any(d =>
            LokalnoVrijeme.TryParseVrijeme(d.Od, out var od) &&
            LokalnoVrijeme.TryParseVrijeme(d.Do, out var @do) &&
            pocetak >= od && kraj <= @do);

        if (!uklapaSe)
            throw new NevazeciZahtjevException("Nastavnik nije dostupan u izabranom terminu.");
    }

    /// <summary>
    /// Cijenu računa server iz cjenovnika nastavnika (cijena po satu ili cijena za nivo).
    /// Cijena sa frontenda se prihvata samo ako odgovara nekoj od tih stopa.
    /// </summary>
    private static decimal IzracunajCijenu(NastavnikBookingInfo info, decimal trazenaCijena, int trajanjeMinuta)
    {
        var stope = info.NivoCijene.Append(info.CijenaPoSatu).Distinct();
        foreach (var stopa in stope)
        {
            var cijena = Math.Round(stopa * trajanjeMinuta / 60m, 2, MidpointRounding.AwayFromZero);
            if (Math.Abs(cijena - trazenaCijena) <= 0.01m) return cijena;
        }

        throw new NevazeciZahtjevException("Cijena ne odgovara cjenovniku nastavnika. Osvježite stranicu i pokušajte ponovo.");
    }

    private static Rezervacija Copy(Rezervacija r) => new()
    {
        NastavnikId = r.NastavnikId,
        UcenikId = r.UcenikId,
        Predmet = r.Predmet,
        Datum = r.Datum,
        Vrijeme = r.Vrijeme,
        Trajanje = r.Trajanje,
        Status = r.Status,
        Cijena = r.Cijena,
        Napomena = r.Napomena,
        Online = r.Online
    };

    public async Task<PromjenaLinka?> PostaviLinkZaCasAsync(int id, string? link)
    {
        var noviLink = OnlineCasLink.Normalizuj(link);

        var rezervacija = await _repository.GetByIdAsync(id);
        if (rezervacija is null) return null;
        if (!rezervacija.Online)
            throw new NevazeciZahtjevException("Ovo nije online čas, pa nema link.");

        var prethodniLink = rezervacija.LinkZaCas;
        if (!await _repository.TryPostaviLinkZaCasAsync(id, noviLink))
            throw new KonfliktException("Link se može upisati samo za čas koji je na čekanju ili potvrđen.");

        // Upis je išao mimo praćenog objekta; usklađujemo ga za odgovor
        rezervacija.LinkZaCas = noviLink;
        return new PromjenaLinka(rezervacija, prethodniLink);
    }

    public async Task<ObradaRokovaResult> ObradiRokoveAsync(DateTime nowUtc)
    {
        var rezultat = new ObradaRokovaResult();

        // Datum u bazi je kalendarski dan; uzimamo sve do prekosutra pa tačan rok računamo u memoriji
        var kandidati = await _repository.GetOpenBeforeAsync(nowUtc.Date.AddDays(2));

        foreach (var r in kandidati)
        {
            var status = (r.Status ?? string.Empty).Trim().ToLowerInvariant();

            if (status == RezervacijaStatus.NaCekanju)
            {
                var rok = RezervacijaRokovi.RokZaPotvrduUtc(r);
                if (rok is null || rok > nowUtc) continue;

                if (await _repository.TryChangeStatusAsync(r.Id, RezervacijaStatus.NaCekanju, RezervacijaStatus.Istekao))
                {
                    rezultat.Istekli++;

                    // Obavještavamo samo o svježe isteklim zahtjevima, ne o starim od prije uvođenja ove funkcije
                    if (nowUtc - rok.Value <= TimeSpan.FromHours(24))
                        rezultat.IstekliZaObavjestenje.Add(r.Id);
                }
            }
            else if (status == RezervacijaStatus.Potvrdjeno)
            {
                var kraj = RezervacijaRokovi.KrajUtc(r);
                if (kraj is null) continue;

                if (kraj <= nowUtc)
                {
                    if (await _repository.TryChangeStatusAsync(r.Id, RezervacijaStatus.Potvrdjeno, RezervacijaStatus.Zavrseno))
                        rezultat.Zavrseni++;
                    continue;
                }

                // Online čas bez linka: nastavnik dobija jedan podsjetnik, sat prije početka
                if (r.Online && r.LinkZaCas is null && !r.PodsjetnikZaLinkPoslat
                    && RezervacijaRokovi.JeVrijemeZaPodsjetnikZaLink(r, nowUtc)
                    && await _repository.TryOznaciPodsjetnikZaLinkAsync(r.Id))
                {
                    rezultat.PodsjetnikZaLink.Add(r.Id);
                }
            }
        }

        return rezultat;
    }

    /// <summary>
    /// Preklapanje se računa u stvarnim (UTC) trenucima početka i kraja, ne po vremenu dana:
    /// tako se ispravno porede i termini različitih datuma, uključujući čas preko ponoći.
    /// </summary>
    private static bool HasOverlap(Rezervacija incoming, List<Rezervacija> existing)
    {
        if (LokalnoVrijeme.PocetakUtc(incoming.Datum, incoming.Vrijeme) is not DateTime noviPocetak)
            return false;
        var noviKraj = noviPocetak.AddMinutes(incoming.Trajanje);

        foreach (var r in existing)
        {
            if (LokalnoVrijeme.PocetakUtc(r.Datum, r.Vrijeme) is not DateTime pocetak) continue;
            var kraj = pocetak.AddMinutes(r.Trajanje);
            if (noviPocetak < kraj && pocetak < noviKraj) return true;
        }
        return false;
    }

    /// <summary>Rezervacija mora biti za predmet koji nastavnik predaje (frontend nudi samo takve).</summary>
    private static void ProvjeriPredmet(NastavnikBookingInfo info, Rezervacija rezervacija)
    {
        if (info.Predmeti.Count == 0) return; // stariji profil bez predmeta: ne blokiramo
        var predmet = (rezervacija.Predmet ?? string.Empty).Trim();
        if (!info.Predmeti.Any(p => string.Equals(p.Trim(), predmet, StringComparison.OrdinalIgnoreCase)))
            throw new NevazeciZahtjevException("Nastavnik ne predaje izabrani predmet.");
    }
}
