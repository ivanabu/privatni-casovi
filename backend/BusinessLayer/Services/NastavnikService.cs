using Core.DTOs;
using Core.Entities;
using Core.Exceptions;
using Core.Interfaces;

namespace BusinessLayer.Services;

public class NastavnikService : INastavnikService
{
    /// <summary>
    /// Sva čuvanja profila nastavnika idu jedno po jedno (jedan app-lock u bazi) i svako je u jednoj
    /// transakciji. Ranije su osnovni podaci i predmeti/nivoi/dostupnost snimani odvojeno, pa je greška
    /// na pola ostavljala polovičan profil; dupli klik na "Sačuvaj" je davao grešku 500, a dva nastavnika
    /// koja istovremeno dodaju isti novi predmet — grešku zbog unique indeksa. Čuvanja profila su
    /// rijetka, pa jedan zajednički lock ne usporava ništa primjetno.
    /// </summary>
    private const string ProfilLock = "nastavnik-profil";

    private readonly INastavnikRepository _repository;
    private readonly ITransactionRunner _transactions;

    public NastavnikService(INastavnikRepository repository, ITransactionRunner transactions)
    {
        _repository = repository;
        _transactions = transactions;
    }

    public async Task<List<Nastavnik>> GetAllAsync()
    {
        return await _repository.GetAllAsync();
    }

    public async Task<Nastavnik?> GetByIdAsync(int id)
    {
        return await _repository.GetByIdAsync(id);
    }

    public async Task<Nastavnik?> GetByUserIdAsync(int userId)
    {
        return await _repository.GetByUserIdAsync(userId);
    }

    public async Task<List<Nastavnik>> GetByPredmetAsync(string predmet)
    {
        return await _repository.GetByPredmetAsync(predmet);
    }

    public async Task<Nastavnik> CreateAsync(Nastavnik nastavnik)
    {
        return await _repository.CreateAsync(nastavnik);
    }

    public Task<Nastavnik> CreateWithDetailsAsync(Nastavnik nastavnik, List<string>? predmeti, List<NivoSaCijenom>? nivoi, List<Dostupnost>? dostupnosti)
    {
        return _transactions.RunLockedAsync(ProfilLock, async () =>
        {
            // Provjera unutar lock-a: dva istovremena zahtjeva ne mogu oba napraviti profil
            if (await _repository.GetByUserIdAsync(nastavnik.UserId) is not null)
                throw new KonfliktException("Profil nastavnika za ovog korisnika već postoji.");

            // Novi objekat u svakom pokušaju: ako se transakcija ponovi, stari je već dobio Id
            var novi = new Nastavnik
            {
                UserId = nastavnik.UserId,
                Opis = nastavnik.Opis,
                CijenaPoSatu = nastavnik.CijenaPoSatu,
                Iskustvo = nastavnik.Iskustvo,
                Ocjena = nastavnik.Ocjena,
                BrojRecenzija = nastavnik.BrojRecenzija,
                Online = nastavnik.Online,
                Lokacija = nastavnik.Lokacija,
                Verifikovan = nastavnik.Verifikovan
            };
            return await _repository.CreateWithDetailsAsync(novi, predmeti, nivoi, dostupnosti);
        }, ocistiPracenje: true);
    }

    public async Task<Nastavnik?> UpdateAsync(int id, Nastavnik nastavnik)
    {
        var existing = await _repository.GetByIdAsync(id);
        if (existing == null) return null;

        existing.Opis = nastavnik.Opis;
        existing.CijenaPoSatu = nastavnik.CijenaPoSatu;
        existing.Iskustvo = nastavnik.Iskustvo;
        existing.Online = nastavnik.Online;
        existing.Lokacija = nastavnik.Lokacija;
        existing.Verifikovan = nastavnik.Verifikovan;

        return await _repository.UpdateAsync(existing);
    }

    public Task<Nastavnik?> UpdateDetailsAsync(int id, Nastavnik nastavnik, List<string>? predmeti, List<NivoSaCijenom>? nivoi, List<Dostupnost>? dostupnosti)
    {
        return _transactions.RunLockedAsync(ProfilLock, async () =>
        {
            // Profil se čita svjež unutar lock-a (prazan change tracker), pa drugi od dva
            // ista zahtjeva radi nad stanjem koje je ostavio prvi, a ne nad zastarjelim
            var existing = await _repository.GetByIdAsync(id);
            if (existing == null) return null;

            existing.Opis = nastavnik.Opis;
            existing.CijenaPoSatu = nastavnik.CijenaPoSatu;
            existing.Iskustvo = nastavnik.Iskustvo;
            existing.Online = nastavnik.Online;
            existing.Lokacija = nastavnik.Lokacija;
            existing.Verifikovan = nastavnik.Verifikovan;

            return await _repository.UpdateDetailsAsync(id, existing, predmeti, nivoi, dostupnosti);
        }, ocistiPracenje: true);
    }

    public Task<int?> GetUserIdAsync(int nastavnikId) => _repository.GetUserIdAsync(nastavnikId);

    public Task<int?> GetIdByUserIdAsync(int userId) => _repository.GetIdByUserIdAsync(userId);

    public async Task<bool> DeleteAsync(int id)
    {
        return await _repository.DeleteAsync(id);
    }
}
