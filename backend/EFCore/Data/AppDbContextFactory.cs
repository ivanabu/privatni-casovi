using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace EFCore.Data;

/// <summary>
/// Koristi se samo za "dotnet ef" komande (pravljenje migracija), ne u radu aplikacije.
/// Zahvaljujući njoj alat ne pokreće Program.cs, pa ne trebaju JWT ključ, SMTP i ostala podešavanja.
/// Za "migrations add" nije potrebna veza sa bazom; connection string je samo placeholder.
/// </summary>
public class AppDbContextFactory : IDesignTimeDbContextFactory<AppDbContext>
{
    public AppDbContext CreateDbContext(string[] args)
    {
        var connectionString = Environment.GetEnvironmentVariable("ConnectionStrings__DefaultConnection")
            ?? "Server=localhost,1433;Database=appdb;User Id=sa;Password=placeholder;TrustServerCertificate=True";

        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseSqlServer(connectionString)
            .Options;

        return new AppDbContext(options);
    }
}
