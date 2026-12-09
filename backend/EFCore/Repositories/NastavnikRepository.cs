using Core.DTOs;
using Core.Entities;
using Core.Exceptions;
using Core.Interfaces;
using Core.Katalog;
using EFCore.Data;
using Microsoft.EntityFrameworkCore;

namespace EFCore.Repositories;

public class NastavnikRepository : INastavnikRepository
{
    private readonly AppDbContext _context;

    public NastavnikRepository(AppDbContext context)
    {
        _context = context;
    }

    /// <summary>
    /// Svi detalji profila. AsSplitQuery dijeli upit na više manjih umjesto jednog
    /// JOIN-a preko 6 tabela (izbjegava "cartesian explosion" kod recenzija/predmeta).
    /// </summary>
    private static IQueryable<Nastavnik> WithDetails(IQueryable<Nastavnik> query) => query
        .Include(n => n.User)
        .Include(n => n.NastavnikPredmeti).ThenInclude(np => np.Predmet)
        .Include(n => n.NastavnikNivoi).ThenInclude(nn => nn.NivoObrazovanja)
        .Include(n => n.Dostupnosti)
        .Include(n => n.Recenzije).ThenInclude(r => r.Ucenik)
        .AsSplitQuery();

    public async Task<List<Nastavnik>> GetAllAsync()
    {
        return await WithDetails(_context.Nastavnici.AsNoTracking()).ToListAsync();
    }

    public async Task<Nastavnik?> GetByIdAsync(int id)
    {
        // Tracking ostaje jer servis ovaj objekat mijenja i snima
        return await WithDetails(_context.Nastavnici).FirstOrDefaultAsync(n => n.Id == id);
    }

    public async Task<Nastavnik?> GetByUserIdAsync(int userId)
    {
        return await WithDetails(_context.Nastavnici.AsNoTracking()).FirstOrDefaultAsync(n => n.UserId == userId);
    }

    public async Task<List<Nastavnik>> GetByPredmetAsync(string predmet)
    {
        return await WithDetails(_context.Nastavnici.AsNoTracking()
                .Where(n => n.NastavnikPredmeti.Any(np => np.Predmet.Naziv == predmet)))
            .ToListAsync();
    }

    public async Task<NastavnikBookingInfo?> GetBookingInfoAsync(int nastavnikId)
    {
        var info = await _context.Nastavnici
            .AsNoTracking()
            .Where(n => n.Id == nastavnikId)
            .Select(n => new NastavnikBookingInfo
            {
                UserId = n.UserId,
                CijenaPoSatu = n.CijenaPoSatu,
                Online = n.Online,
                Lokacija = n.Lokacija,
                NivoCijene = n.NastavnikNivoi
                    .Where(nn => nn.Cijena != null)
                    .Select(nn => nn.Cijena!.Value)
                    .ToList(),
                Predmeti = n.NastavnikPredmeti.Select(np => np.Predmet.Naziv).ToList()
            })
            .FirstOrDefaultAsync();
        if (info == null) return null;

        info.Dostupnosti = await _context.Dostupnosti
            .AsNoTracking()
            .Where(d => d.NastavnikId == nastavnikId)
            .ToListAsync();
        return info;
    }

    public Task<int?> GetIdByUserIdAsync(int userId)
    {
        return _context.Nastavnici
            .Where(n => n.UserId == userId)
            .Select(n => (int?)n.Id)
            .FirstOrDefaultAsync();
    }

    public Task<int?> GetUserIdAsync(int nastavnikId)
    {
        return _context.Nastavnici
            .Where(n => n.Id == nastavnikId)
            .Select(n => (int?)n.UserId)
            .FirstOrDefaultAsync();
    }

    public async Task<Nastavnik> CreateAsync(Nastavnik nastavnik)
    {
        _context.Nastavnici.Add(nastavnik);
        await _context.SaveChangesAsync();
        return nastavnik;
    }

    public async Task<Nastavnik> CreateWithDetailsAsync(Nastavnik nastavnik, List<string>? predmeti, List<NivoSaCijenom>? nivoi, List<Dostupnost>? dostupnosti)
    {
        _context.Nastavnici.Add(nastavnik);
        await _context.SaveChangesAsync();

        await UpdateRelationsAsync(nastavnik.Id, predmeti, nivoi, dostupnosti);
        return await GetByIdAsync(nastavnik.Id) ?? nastavnik;
    }

    public async Task<Nastavnik?> UpdateAsync(Nastavnik nastavnik)
    {
        AttachIfDetached(nastavnik);
        await _context.SaveChangesAsync();
        return nastavnik;
    }

    public async Task<Nastavnik?> UpdateDetailsAsync(int id, Nastavnik nastavnik, List<string>? predmeti, List<NivoSaCijenom>? nivoi, List<Dostupnost>? dostupnosti)
    {
        AttachIfDetached(nastavnik);
        await _context.SaveChangesAsync();

        await UpdateRelationsAsync(id, predmeti, nivoi, dostupnosti);
        return await GetByIdAsync(id);
    }

    /// <summary>
    /// Ako je entitet već praćen (učitan u ovom requestu), EF sam zna šta je promijenjeno.
    /// Update() bi označio cijeli graf (User, recenzije...) kao izmijenjen i prepisao sve kolone.
    /// </summary>
    private void AttachIfDetached(Nastavnik nastavnik)
    {
        if (_context.Entry(nastavnik).State == EntityState.Detached)
            _context.Nastavnici.Update(nastavnik);
    }

    public async Task<bool> DeleteAsync(int id)
    {
        // Rezervacije imaju Restrict FK prema nastavniku, pa ih brišemo prvo;
        // predmete, nivoe, dostupnosti i recenzije baza briše kaskadno
        var strategy = _context.Database.CreateExecutionStrategy();
        return await strategy.ExecuteAsync(async () =>
        {
            await using var tx = await _context.Database.BeginTransactionAsync();

            if (!await _context.Nastavnici.AnyAsync(n => n.Id == id)) return false;

            await _context.Rezervacije.Where(r => r.NastavnikId == id).ExecuteDeleteAsync();
            await _context.Nastavnici.Where(n => n.Id == id).ExecuteDeleteAsync();

            await tx.CommitAsync();
            return true;
        });
    }

    private async Task UpdateRelationsAsync(int nastavnikId, List<string>? predmeti, List<NivoSaCijenom>? nivoi, List<Dostupnost>? dostupnosti)
    {
        var nastavnik = await _context.Nastavnici
            .Include(n => n.NastavnikPredmeti).ThenInclude(np => np.Predmet)
            .Include(n => n.NastavnikNivoi).ThenInclude(nn => nn.NivoObrazovanja)
            .Include(n => n.Dostupnosti)
            .FirstOrDefaultAsync(n => n.Id == nastavnikId);

        if (nastavnik == null) return;

        if (predmeti != null)
        {
            // Kanonski nazivi: "matematika", "MATEMATIKA " i "Matematika" su isti predmet iz kataloga
            var trazeni = predmeti
                .Where(p => !string.IsNullOrWhiteSpace(p))
                .Select(p => PredmetiKatalog.Pronadji(p) ?? p.Trim())
                .GroupBy(KatalogTekst.Kljuc)
                .Select(g => g.First())
                .ToList();

            var uBazi = await _context.Predmeti
                .Where(p => trazeni.Contains(p.Naziv))
                .OrderBy(p => p.Id)
                .ToListAsync();

            // Tačno JEDAN predmet po nazivu (najstariji). Novi red u tabeli Predmeti nastaje samo za
            // predmet iz kataloga — proizvoljan naziv se odbija (inače bi svako mogao praviti javne
            // landing stranice /casovi/{bilo-sta} preko sitemap-a).
            var izabrani = new List<Predmet>();
            var nepoznati = new List<string>();
            foreach (var naziv in trazeni)
            {
                var kljuc = KatalogTekst.Kljuc(naziv);
                var predmet = uBazi.FirstOrDefault(p => KatalogTekst.Kljuc(p.Naziv) == kljuc);
                if (predmet is null)
                {
                    var izKataloga = PredmetiKatalog.Pronadji(naziv);
                    if (izKataloga is null)
                    {
                        nepoznati.Add(naziv);
                        continue;
                    }
                    predmet = new Predmet { Naziv = izKataloga };
                    _context.Predmeti.Add(predmet);
                    uBazi.Add(predmet);
                }
                if (!izabrani.Contains(predmet)) izabrani.Add(predmet);
            }

            if (nepoznati.Count > 0)
            {
                throw new NevazeciZahtjevException(
                    $"Nepoznat predmet: {string.Join(", ", nepoznati)}. Izaberite predmete sa ponuđene liste.");
            }

            nastavnik.NastavnikPredmeti.Clear();
            foreach (var predmet in izabrani)
            {
                nastavnik.NastavnikPredmeti.Add(new NastavnikPredmet
                {
                    NastavnikId = nastavnikId,
                    PredmetId = predmet.Id,
                    Predmet = predmet
                });
            }
        }

        if (nivoi != null)
        {
            var normalizedNivoi = nivoi
                .Where(n => !string.IsNullOrWhiteSpace(n.Naziv))
                .Select(n => new NivoSaCijenom { Naziv = n.Naziv.Trim().ToLower(), Cijena = n.Cijena })
                .GroupBy(n => n.Naziv)
                .Select(g => g.First())
                .ToList();

            var names = normalizedNivoi.Select(n => n.Naziv).ToList();
            // Po Id-ju, da se uvijek bira isti (najstariji) red kad bi naziv postojao više puta
            var existingNivoi = await _context.NivoiObrazovanja
                .Where(n => names.Contains(n.Naziv))
                .OrderBy(n => n.Id)
                .ToListAsync();

            foreach (var item in normalizedNivoi)
            {
                if (!existingNivoi.Any(n => n.Naziv.Equals(item.Naziv, StringComparison.OrdinalIgnoreCase)))
                {
                    var newNivo = new NivoObrazovanja { Naziv = item.Naziv };
                    _context.NivoiObrazovanja.Add(newNivo);
                    existingNivoi.Add(newNivo);
                }
            }

            nastavnik.NastavnikNivoi.Clear();
            foreach (var item in normalizedNivoi)
            {
                var nivo = existingNivoi.First(n => n.Naziv.Equals(item.Naziv, StringComparison.OrdinalIgnoreCase));
                nastavnik.NastavnikNivoi.Add(new NastavnikNivo
                {
                    NastavnikId = nastavnikId,
                    NivoObrazovanjaId = nivo.Id,
                    NivoObrazovanja = nivo,
                    Cijena = item.Cijena
                });
            }
        }

        if (dostupnosti != null)
        {
            nastavnik.Dostupnosti.Clear();
            foreach (var d in dostupnosti)
            {
                if (string.IsNullOrWhiteSpace(d.Dan) ||
                    string.IsNullOrWhiteSpace(d.Od) ||
                    string.IsNullOrWhiteSpace(d.Do))
                {
                    continue;
                }

                nastavnik.Dostupnosti.Add(new Dostupnost
                {
                    NastavnikId = nastavnikId,
                    Dan = d.Dan.Trim(),
                    Od = d.Od.Trim(),
                    Do = d.Do.Trim()
                });
            }
        }

        await _context.SaveChangesAsync();
    }
}
