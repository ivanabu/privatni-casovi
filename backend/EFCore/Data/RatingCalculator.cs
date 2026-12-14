using Microsoft.EntityFrameworkCore;

namespace EFCore.Data;

public static class RatingCalculator
{
    /// <summary>
    /// Preračunava keširanu ocjenu i broj recenzija nastavnika jednim UPDATE-om u bazi.
    /// Idempotentno je (bezbjedno i ako execution strategy ponovi transakciju).
    /// </summary>
    public static Task RecalculateAsync(AppDbContext context, int nastavnikId)
    {
        return context.Nastavnici
            .Where(n => n.Id == nastavnikId)
            .ExecuteUpdateAsync(s => s
                .SetProperty(n => n.BrojRecenzija,
                    n => context.Recenzije.Count(r => r.NastavnikId == nastavnikId))
                .SetProperty(n => n.Ocjena,
                    n => Math.Round(
                        context.Recenzije
                            .Where(r => r.NastavnikId == nastavnikId)
                            .Average(r => (decimal?)r.Ocjena) ?? 0m,
                        1)));
    }
}
