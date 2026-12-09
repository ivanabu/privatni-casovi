using Core.Entities;
using Core.Interfaces;
using EFCore.Data;
using Microsoft.EntityFrameworkCore;

namespace EFCore.Repositories;

public class RezervacijaRepository : IRezervacijaRepository
{
    private readonly AppDbContext _context;

    public RezervacijaRepository(AppDbContext context)
    {
        _context = context;
    }

    public async Task<List<Rezervacija>> GetAllAsync()
    {
        return await _context.Rezervacije
            .AsNoTracking()
            .Include(r => r.Nastavnik).ThenInclude(n => n.User)
            .Include(r => r.Ucenik)
            .OrderByDescending(r => r.Datum)
            .ToListAsync();
    }

    public async Task<Rezervacija?> GetByIdAsync(int id)
    {
        return await _context.Rezervacije
            .Include(r => r.Nastavnik).ThenInclude(n => n.User)
            .Include(r => r.Ucenik)
            .FirstOrDefaultAsync(r => r.Id == id);
    }

    public async Task<List<Rezervacija>> GetByNastavnikIdAsync(int nastavnikId)
    {
        return await _context.Rezervacije
            .AsNoTracking()
            .Include(r => r.Nastavnik).ThenInclude(n => n.User)
            .Include(r => r.Ucenik)
            .Where(r => r.NastavnikId == nastavnikId)
            .OrderByDescending(r => r.Datum)
            .ToListAsync();
    }

    public async Task<List<Rezervacija>> GetByUcenikIdAsync(int ucenikId)
    {
        return await _context.Rezervacije
            .AsNoTracking()
            .Include(r => r.Nastavnik).ThenInclude(n => n.User)
            .Include(r => r.Ucenik)
            .Where(r => r.UcenikId == ucenikId)
            .OrderByDescending(r => r.Datum)
            .ToListAsync();
    }

    // Uslovi su napisani tako da SQL Server može koristiti indekse:
    // opseg datuma umjesto Datum.Date, i bez ToLower() (kolacija baze je case-insensitive).
    // Datum je UTC trenutak lokalnog dana (lokalno podne ili ponoć), pa se uzima dan prije i poslije:
    // tako se hvataju i termini preko ponoći, a tačno preklapanje servis računa u UTC trenucima.
    public async Task<List<Rezervacija>> GetActiveByUcenikAndDateAsync(int ucenikId, DateTime datum)
    {
        var od = datum.Date.AddDays(-1);
        var doDatuma = datum.Date.AddDays(2);
        return await _context.Rezervacije
            .AsNoTracking()
            .Where(r =>
                r.UcenikId == ucenikId
                && r.Datum >= od && r.Datum < doDatuma
                && r.Status != RezervacijaStatus.Otkazano
                && r.Status != RezervacijaStatus.Zavrseno
                && r.Status != RezervacijaStatus.Istekao)
            .ToListAsync();
    }

    public async Task<List<Rezervacija>> GetConfirmedByNastavnikAndDateAsync(int nastavnikId, DateTime datum)
    {
        var od = datum.Date.AddDays(-1);
        var doDatuma = datum.Date.AddDays(2);
        return await _context.Rezervacije
            .AsNoTracking()
            .Where(r =>
                r.NastavnikId == nastavnikId
                && r.Datum >= od && r.Datum < doDatuma
                && r.Status == RezervacijaStatus.Potvrdjeno)
            .ToListAsync();
    }

    public async Task<Rezervacija> CreateAsync(Rezervacija rezervacija)
    {
        _context.Rezervacije.Add(rezervacija);
        await _context.SaveChangesAsync();
        return rezervacija;
    }

    /// <summary>Otvorene rezervacije (na čekanju ili potvrđene) sa datumom prije zadatog.</summary>
    public Task<List<Rezervacija>> GetOpenBeforeAsync(DateTime datumDo)
    {
        return _context.Rezervacije
            .AsNoTracking()
            .Where(r =>
                (r.Status == RezervacijaStatus.NaCekanju || r.Status == RezervacijaStatus.Potvrdjeno)
                && r.Datum < datumDo)
            .ToListAsync();
    }

    /// <summary>
    /// Mijenja status samo ako je rezervacija i dalje u očekivanom statusu (atomično u bazi).
    /// Vraća false ako ju je u međuvremenu neko već promijenio (npr. nastavnik potvrdio).
    /// </summary>
    public async Task<bool> TryChangeStatusAsync(int id, string? fromStatus, string toStatus)
    {
        var promijenjeno = await _context.Rezervacije
            .Where(r => r.Id == id && r.Status == fromStatus)
            .ExecuteUpdateAsync(s => s.SetProperty(r => r.Status, toStatus));
        return promijenjeno == 1;
    }

    public async Task<bool> TryPostaviLinkZaCasAsync(int id, string? link)
    {
        // Uslov u istom UPDATE-u: pozadinski servis može u međuvremenu promijeniti status (npr. istekao)
        var promijenjeno = await _context.Rezervacije
            .Where(r => r.Id == id && r.Online &&
                        (r.Status == RezervacijaStatus.NaCekanju || r.Status == RezervacijaStatus.Potvrdjeno))
            .ExecuteUpdateAsync(s => s.SetProperty(r => r.LinkZaCas, link));
        return promijenjeno == 1;
    }

    public async Task<bool> TryOznaciPodsjetnikZaLinkAsync(int id)
    {
        // Provjera i oznaka u istom UPDATE-u: podsjetnik ide samo jednom, i samo ako link i dalje nedostaje
        var promijenjeno = await _context.Rezervacije
            .Where(r => r.Id == id && r.Online && r.LinkZaCas == null && !r.PodsjetnikZaLinkPoslat
                        && r.Status == RezervacijaStatus.Potvrdjeno)
            .ExecuteUpdateAsync(s => s.SetProperty(r => r.PodsjetnikZaLinkPoslat, true));
        return promijenjeno == 1;
    }

    /// <summary>Da li je učenik imao bar jedan završen čas kod nastavnika (uslov za recenziju).</summary>
    public Task<bool> HasCompletedAsync(int ucenikUserId, int nastavnikId)
    {
        return _context.Rezervacije.AnyAsync(r =>
            r.UcenikId == ucenikUserId
            && r.NastavnikId == nastavnikId
            && r.Status == RezervacijaStatus.Zavrseno);
    }

    /// <summary>Svjež status direktno iz baze (zaobilazi eventualno zastarjeli praćeni entitet).</summary>
    public Task<string?> GetCurrentStatusAsync(int id)
    {
        return _context.Rezervacije
            .AsNoTracking()
            .Where(r => r.Id == id)
            .Select(r => (string?)r.Status)
            .FirstOrDefaultAsync();
    }

    public async Task<Rezervacija?> UpdateStatusAsync(int id, string status)
    {
        var rezervacija = await _context.Rezervacije.FindAsync(id);
        if (rezervacija == null) return null;

        rezervacija.Status = status;
        await _context.SaveChangesAsync();
        return rezervacija;
    }
}
