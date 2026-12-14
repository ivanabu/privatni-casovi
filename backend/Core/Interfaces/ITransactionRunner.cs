namespace Core.Interfaces;

/// <summary>
/// Izvršava posao u transakciji uz ekskluzivno zaključavanje po ključu,
/// tako da se dva istovremena zahtjeva za isti resurs (npr. isti učenik)
/// ne mogu preklopiti (provjera + upis su atomični).
/// </summary>
public interface ITransactionRunner
{
    /// <param name="ocistiPracenje">
    /// true: prije posla se isprazni change tracker, pa "work" sve čita svježe iz baze (unutar lock-a),
    /// a ne preko entiteta koje je request učitao ranije i koji su možda zastarjeli.
    /// </param>
    Task<T> RunLockedAsync<T>(string lockKey, Func<Task<T>> work, bool ocistiPracenje = false);
}
