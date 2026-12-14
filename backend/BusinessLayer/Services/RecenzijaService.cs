using Core.Entities;
using Core.Exceptions;
using Core.Interfaces;

namespace BusinessLayer.Services;

public class RecenzijaService : IRecenzijaService
{
    private readonly IRecenzijaRepository _repository;
    private readonly INastavnikRepository _nastavnikRepository;
    private readonly IRezervacijaRepository _rezervacijaRepository;
    private readonly ITransactionRunner _transactions;

    public RecenzijaService(
        IRecenzijaRepository repository,
        INastavnikRepository nastavnikRepository,
        IRezervacijaRepository rezervacijaRepository,
        ITransactionRunner transactions)
    {
        _repository = repository;
        _nastavnikRepository = nastavnikRepository;
        _rezervacijaRepository = rezervacijaRepository;
        _transactions = transactions;
    }

    public Task<List<Recenzija>> GetAllAsync() => _repository.GetAllAsync();

    public Task<Recenzija?> GetByIdAsync(int id) => _repository.GetByIdAsync(id);

    public Task<List<Recenzija>> GetByNastavnikIdAsync(int nastavnikId) => _repository.GetByNastavnikIdAsync(nastavnikId);

    public Task<List<Recenzija>> GetByUcenikUserIdAsync(int userId) => _repository.GetByUcenikUserIdAsync(userId);

    public async Task<Recenzija> CreateForUserAsync(int userId, int nastavnikId, int ocjena, string komentar)
    {
        var nastavnikUserId = await _nastavnikRepository.GetUserIdAsync(nastavnikId)
            ?? throw new NevazeciZahtjevException("Nastavnik ne postoji.");
        if (nastavnikUserId == userId)
            throw new NevazeciZahtjevException("Ne možete ocijeniti sami sebe.");

        // Isto pravilo kao na frontendu: recenzija tek posle bar jednog održanog (završenog) časa
        if (!await _rezervacijaRepository.HasCompletedAsync(userId, nastavnikId))
            throw new NevazeciZahtjevException("Recenziju možete ostaviti tek nakon što održite bar jedan čas kod ovog nastavnika.");

        // Zaključavanje po korisniku: dvije istovremene recenzije istog korisnika
        // ne mogu obje proći provjeru duplikata (u bazi je i unique indeks kao zadnja odbrana)
        return await _transactions.RunLockedAsync($"recenzija-user:{userId}", async () =>
        {
            if (await _repository.ExistsAsync(userId, nastavnikId))
                throw new KonfliktException("Već ste ostavili recenziju ovom nastavniku.");

            var recenzija = new Recenzija
            {
                UcenikId = userId,
                NastavnikId = nastavnikId,
                Ocjena = ocjena,
                Komentar = komentar,
                Datum = DateTime.UtcNow
            };

            await _repository.CreateAsync(recenzija);
            await _repository.RecalculateNastavnikRatingAsync(nastavnikId);
            return recenzija;
        });
    }

    public async Task DeleteAsync(Recenzija recenzija)
    {
        var nastavnikId = recenzija.NastavnikId;
        var id = recenzija.Id;
        // Brisanje i preračun ocjene u istoj transakciji (kao i kod kreiranja): inače bi greška
        // u preračunu ostavila staru ocjenu nastavnika iako je recenzija obrisana
        await _transactions.RunLockedAsync($"recenzija-nastavnik:{nastavnikId}", async () =>
        {
            await _repository.DeleteByIdAsync(id);
            await _repository.RecalculateNastavnikRatingAsync(nastavnikId);
            return true;
        });
    }
}
