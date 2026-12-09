using Core.Exceptions;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace API.Extensions;

/// <summary>
/// Pretvara poznate greške u odgovarajuće HTTP odgovore umjesto opšte greške 500:
/// poslovna pravila → 400/409 sa porukom za korisnika, a dupli upis (unique indeks u bazi) → 409.
/// Sve ostale greške idu dalje u standardni ProblemDetails 500, bez internih detalja.
/// </summary>
public sealed class ApiExceptionHandler : IExceptionHandler
{
    // SQL Server: 2601 = duplikat u unique indeksu, 2627 = povreda unique/primary key ograničenja
    private static readonly int[] UniqueViolationNumbers = { 2601, 2627 };
    // 547 = povreda stranog ključa, npr. zahtjev sa tokenom naloga koji je u međuvremenu obrisan
    private const int ForeignKeyViolation = 547;

    private readonly ILogger<ApiExceptionHandler> _logger;

    public ApiExceptionHandler(ILogger<ApiExceptionHandler> logger)
    {
        _logger = logger;
    }

    public async ValueTask<bool> TryHandleAsync(HttpContext httpContext, Exception exception, CancellationToken cancellationToken)
    {
        int status;
        string message;

        switch (exception)
        {
            case NevazeciZahtjevException:
                status = StatusCodes.Status400BadRequest;
                message = exception.Message;
                break;
            case KonfliktException:
                status = StatusCodes.Status409Conflict;
                message = exception.Message;
                break;
            case DbUpdateConcurrencyException:
                // Red koji je zahtjev mijenjao/brisao je u međuvremenu promijenio neko drugi
                _logger.LogWarning(exception, "Istovremena izmjena istih podataka");
                status = StatusCodes.Status409Conflict;
                message = "Podaci su u međuvremenu promijenjeni. Osvježite stranicu i pokušajte ponovo.";
                break;
            case DbUpdateException { InnerException: SqlException sql } when UniqueViolationNumbers.Contains(sql.Number):
                _logger.LogWarning(exception, "Dupli upis odbijen (unique indeks)");
                status = StatusCodes.Status409Conflict;
                message = "Ovaj podatak već postoji. Osvježite stranicu i pokušajte ponovo.";
                break;
            case DbUpdateException { InnerException: SqlException sql } when sql.Number == ForeignKeyViolation:
                _logger.LogWarning(exception, "Upis odbijen: povezani podatak ne postoji");
                status = StatusCodes.Status409Conflict;
                message = "Povezani podatak više ne postoji (npr. nalog je obrisan). Osvježite stranicu.";
                break;
            default:
                return false;
        }

        httpContext.Response.StatusCode = status;
        // Isti oblik kao greške iz kontrolera: { message }
        await httpContext.Response.WriteAsJsonAsync(new { message }, cancellationToken);
        return true;
    }
}
