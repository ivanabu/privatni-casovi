using Core.Exceptions;
using Core.Interfaces;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace EFCore.Data;

public class TransactionRunner : ITransactionRunner
{
    private const int LockTimeoutErrorNumber = 50001;

    private readonly AppDbContext _context;

    public TransactionRunner(AppDbContext context)
    {
        _context = context;
    }

    public async Task<T> RunLockedAsync<T>(string lockKey, Func<Task<T>> work, bool ocistiPracenje = false)
    {
        // EnableRetryOnFailure zahtijeva da se korisnička transakcija izvršava kroz execution strategy.
        // Napomena: "work" se kod prolazne greške može izvršiti ponovo, zato mora biti idempotentan
        // (nove entitete praviti unutar lambde, ne van nje).
        var strategy = _context.Database.CreateExecutionStrategy();
        var pokusaj = 0;
        try
        {
            return await strategy.ExecuteAsync(async () =>
            {
                // Ako je prethodni pokušaj pao, entiteti koje je on dodao su i dalje u change trackeru
                // (stanje Added) i sljedeći SaveChanges bi ih upisao još jednom → duplikati.
                // Zato prije ponovnog pokušaja praznimo tracker; "work" sve potrebno učitava iznova.
                var ponovniPokusaj = pokusaj++ > 0;
                if (ocistiPracenje || ponovniPokusaj)
                    _context.ChangeTracker.Clear();

                await using var tx = await _context.Database.BeginTransactionAsync();

                // Ekskluzivni SQL Server app-lock za ovaj ključ, oslobađa se automatski na kraju transakcije
                await _context.Database.ExecuteSqlInterpolatedAsync($@"
                    DECLARE @result int;
                    EXEC @result = sp_getapplock @Resource = {lockKey}, @LockMode = 'Exclusive', @LockOwner = 'Transaction', @LockTimeout = 10000;
                    IF @result < 0 THROW 50001, N'Resurs je trenutno zauzet, pokušajte ponovo.', 1;");

                var result = await work();
                await tx.CommitAsync();
                return result;
            });
        }
        catch (SqlException ex) when (ex.Number == LockTimeoutErrorNumber)
        {
            throw new KonfliktException("Resurs je trenutno zauzet, pokušajte ponovo za par sekundi.", ex);
        }
    }
}
