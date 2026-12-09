using Core.Interfaces;

namespace API.Services;

/// <summary>
/// Pozadinski zadatak koji svakih 6 sati briše podatke koji više ne trebaju:
/// istekle i davno opozvane refresh tokene i istekle verifikacione kodove / reset tokene.
/// Bez ovoga tabela RefreshTokens raste sa svakom prijavom i osvježavanjem tokena.
/// </summary>
public class CiscenjeBazeService : BackgroundService
{
    private static readonly TimeSpan Interval = TimeSpan.FromHours(6);

    private readonly IServiceScopeFactory _scopeFactory;
    private readonly ILogger<CiscenjeBazeService> _logger;

    public CiscenjeBazeService(IServiceScopeFactory scopeFactory, ILogger<CiscenjeBazeService> logger)
    {
        _scopeFactory = scopeFactory;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        try
        {
            // Ne opterećujemo bazu odmah pri startu (migracije, prvi zahtjevi)
            await Task.Delay(TimeSpan.FromMinutes(2), stoppingToken);

            using var timer = new PeriodicTimer(Interval);
            do
            {
                await OcistiAsync();
            }
            while (await timer.WaitForNextTickAsync(stoppingToken));
        }
        catch (OperationCanceledException)
        {
            // Aplikacija se gasi
        }
    }

    private async Task OcistiAsync()
    {
        try
        {
            using var scope = _scopeFactory.CreateScope();
            var refreshTokens = scope.ServiceProvider.GetRequiredService<IRefreshTokenRepository>();
            var authCodes = scope.ServiceProvider.GetRequiredService<IAuthCodeRepository>();

            var now = DateTime.UtcNow;
            var tokena = await refreshTokens.DeleteStaleAsync(now);
            var kodova = await authCodes.DeleteExpiredAsync(now);

            if (tokena > 0 || kodova > 0)
            {
                _logger.LogInformation(
                    "Čišćenje baze: obrisano {Tokena} refresh tokena i {Kodova} kodova.", tokena, kodova);
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Čišćenje baze nije uspjelo.");
        }
    }
}
