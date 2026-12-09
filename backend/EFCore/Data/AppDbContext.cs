using Core.Entities;
using Microsoft.EntityFrameworkCore;

namespace EFCore.Data;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }

    public DbSet<User> Users { get; set; }
    public DbSet<Nastavnik> Nastavnici { get; set; }
    public DbSet<Ucenik> Ucenici { get; set; }
    public DbSet<Predmet> Predmeti { get; set; }
    public DbSet<NivoObrazovanja> NivoiObrazovanja { get; set; }
    public DbSet<Dostupnost> Dostupnosti { get; set; }
    public DbSet<Recenzija> Recenzije { get; set; }
    public DbSet<Rezervacija> Rezervacije { get; set; }
    public DbSet<Poruka> Poruke { get; set; }
    public DbSet<PushSubscription> PushSubscriptions { get; set; }
    public DbSet<RefreshToken> RefreshTokens { get; set; }
    public DbSet<AuthCode> AuthCodes { get; set; }
    public DbSet<Obavjestenje> Obavjestenja { get; set; }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        // User - Nastavnik relationship (one-to-one)
        modelBuilder.Entity<Nastavnik>()
            .HasOne(n => n.User)
            .WithOne(u => u.NastavnikProfile)
            .HasForeignKey<Nastavnik>(n => n.UserId)
            .OnDelete(DeleteBehavior.Cascade);

        // User - Ucenik relationship (one-to-one)
        modelBuilder.Entity<Ucenik>()
            .HasOne(u => u.User)
            .WithOne(u => u.UcenikProfile)
            .HasForeignKey<Ucenik>(u => u.UserId)
            .OnDelete(DeleteBehavior.Cascade);

        // Nastavnik - Predmet many-to-many relationship
        modelBuilder.Entity<NastavnikPredmet>()
            .HasKey(np => new { np.NastavnikId, np.PredmetId });

        modelBuilder.Entity<NastavnikPredmet>()
            .HasOne(np => np.Nastavnik)
            .WithMany(n => n.NastavnikPredmeti)
            .HasForeignKey(np => np.NastavnikId);

        modelBuilder.Entity<NastavnikPredmet>()
            .HasOne(np => np.Predmet)
            .WithMany(p => p.NastavnikPredmeti)
            .HasForeignKey(np => np.PredmetId);

        // Nastavnik - NivoObrazovanja many-to-many relationship
        modelBuilder.Entity<NastavnikNivo>()
            .HasKey(nn => new { nn.NastavnikId, nn.NivoObrazovanjaId });

        modelBuilder.Entity<NastavnikNivo>()
            .Property(nn => nn.Cijena)
            .HasPrecision(10, 2);

        modelBuilder.Entity<NastavnikNivo>()
            .HasOne(nn => nn.Nastavnik)
            .WithMany(n => n.NastavnikNivoi)
            .HasForeignKey(nn => nn.NastavnikId);

        modelBuilder.Entity<NastavnikNivo>()
            .HasOne(nn => nn.NivoObrazovanja)
            .WithMany(n => n.NastavnikNivoi)
            .HasForeignKey(nn => nn.NivoObrazovanjaId);

        // Nastavnik - Dostupnost relationship (one-to-many)
        modelBuilder.Entity<Dostupnost>()
            .HasOne(d => d.Nastavnik)
            .WithMany(n => n.Dostupnosti)
            .HasForeignKey(d => d.NastavnikId)
            .OnDelete(DeleteBehavior.Cascade);

        // Recenzija relationships (UcenikId -> Users.Id)
        modelBuilder.Entity<Recenzija>()
            .HasOne(r => r.Ucenik)
            .WithMany(u => u.Recenzije)
            .HasForeignKey(r => r.UcenikId)
            .OnDelete(DeleteBehavior.Restrict);

        // Jedan korisnik može ostaviti samo jednu recenziju istom nastavniku
        modelBuilder.Entity<Recenzija>()
            .HasIndex(r => new { r.UcenikId, r.NastavnikId })
            .IsUnique();

        modelBuilder.Entity<Recenzija>()
            .HasOne(r => r.Nastavnik)
            .WithMany(n => n.Recenzije)
            .HasForeignKey(r => r.NastavnikId)
            .OnDelete(DeleteBehavior.Cascade);

        // Rezervacija relationships
        modelBuilder.Entity<Rezervacija>()
            .HasOne(r => r.Nastavnik)
            .WithMany(n => n.Rezervacije)
            .HasForeignKey(r => r.NastavnikId)
            .OnDelete(DeleteBehavior.Restrict);

        modelBuilder.Entity<Rezervacija>()
            .HasOne(r => r.Ucenik)
            .WithMany(u => u.RezervacijeKaoUcenik)
            .HasForeignKey(r => r.UcenikId)
            .OnDelete(DeleteBehavior.Restrict);

        // Poruka relationships (self-referencing User entity)
        modelBuilder.Entity<Poruka>()
            .HasOne(p => p.Posiljalac)
            .WithMany(u => u.PosilatePoruke)
            .HasForeignKey(p => p.PosiljalacId)
            .OnDelete(DeleteBehavior.Restrict);

        modelBuilder.Entity<Poruka>()
            .HasOne(p => p.Primalac)
            .WithMany(u => u.PrimljenePoruke)
            .HasForeignKey(p => p.PrimalacId)
            .OnDelete(DeleteBehavior.Restrict);

        modelBuilder.Entity<Poruka>(e =>
        {
            e.Property(p => p.KlijentId).HasMaxLength(64);
            e.HasIndex(p => new { p.PosiljalacId, p.KlijentId })
                .IsUnique()
                .HasFilter("[KlijentId] IS NOT NULL");
            // Običan indeks na pošiljaocu (za SVE poruke). EF ga sam ne pravi jer misli da ga pokriva
            // indeks iznad, a taj je filtriran (samo poruke sa KlijentId), pa ga obične poruke ne koriste.
            // Treba za listu razgovora, razgovor sa kontaktom i brisanje naloga (FK provjera).
            e.HasIndex(p => p.PosiljalacId);
        });

        modelBuilder.Entity<Obavjestenje>(e =>
        {
            e.Property(o => o.Naslov).HasMaxLength(120).IsRequired();
            e.Property(o => o.Sadrzaj).HasMaxLength(2000).IsRequired();
            e.Property(o => o.Link).HasMaxLength(500);
            e.Property(o => o.LinkTekst).HasMaxLength(60);
            e.Property(o => o.Publika).HasMaxLength(20).IsRequired();
            e.HasIndex(o => o.Datum);
            e.HasIndex(o => new { o.PrimalacId, o.Datum });
            e.HasOne(o => o.Primalac)
                .WithMany()
                .HasForeignKey(o => o.PrimalacId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        // Decimal precision for prices
        modelBuilder.Entity<Nastavnik>()
            .Property(n => n.CijenaPoSatu)
            .HasColumnType("decimal(18,2)");

        modelBuilder.Entity<Nastavnik>()
            .Property(n => n.Ocjena)
            .HasColumnType("decimal(3,1)");

        modelBuilder.Entity<Rezervacija>()
            .Property(r => r.Cijena)
            .HasColumnType("decimal(18,2)");

        // Isto ograničenje kao u Core.Validation.OnlineCasLink.MaxDuzina
        modelBuilder.Entity<Rezervacija>()
            .Property(r => r.LinkZaCas)
            .HasMaxLength(500);

        // Search indexes - nastavnik search is the most frequent query
        modelBuilder.Entity<Nastavnik>()
            .HasIndex(n => n.Ocjena)
            .HasDatabaseName("IX_Nastavnici_Ocjena");

        modelBuilder.Entity<User>()
            .HasIndex(u => u.Grad)
            .HasDatabaseName("IX_Users_Grad");

        // Email je jedinstven (sprječava dupli nalog i kod istovremene registracije)
        modelBuilder.Entity<User>()
            .Property(u => u.Email)
            .HasMaxLength(256);

        modelBuilder.Entity<User>()
            .HasIndex(u => u.Email)
            .IsUnique();

        // Jedan red po nazivu predmeta (ranije je svaki predmet bio dupliran, pa su i nastavnici
        // bili vezani za obje kopije — vidi migraciju UklanjanjeDuplihPredmeta)
        modelBuilder.Entity<Predmet>()
            .HasIndex(p => p.Naziv)
            .IsUnique()
            .HasDatabaseName("IX_Predmeti_Naziv");

        modelBuilder.Entity<PushSubscription>()
            .HasOne(ps => ps.User)
            .WithMany()
            .HasForeignKey(ps => ps.UserId)
            .OnDelete(DeleteBehavior.Cascade);

        modelBuilder.Entity<PushSubscription>()
            .HasIndex(ps => ps.Endpoint)
            .IsUnique();

        // RefreshToken relationships
        modelBuilder.Entity<RefreshToken>()
            .HasOne(rt => rt.User)
            .WithMany()
            .HasForeignKey(rt => rt.UserId)
            .OnDelete(DeleteBehavior.Cascade);

        modelBuilder.Entity<RefreshToken>()
            .HasIndex(rt => rt.Token)
            .IsUnique();

        // Kodovi za verifikaciju emaila i reset lozinke
        modelBuilder.Entity<AuthCode>(b =>
        {
            b.Property(c => c.Purpose).HasMaxLength(32);
            b.Property(c => c.Email).HasMaxLength(256);
            b.Property(c => c.CodeHash).HasMaxLength(128);
            b.HasIndex(c => new { c.Purpose, c.Email }).IsUnique();
            b.HasIndex(c => c.ExpiresAt);
        });
    }
}
