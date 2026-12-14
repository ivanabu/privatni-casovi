using Core.Entities;
using Core.Security;
using Microsoft.EntityFrameworkCore;

namespace EFCore.Data;

public static class SeedData
{
    public static void Initialize(AppDbContext context)
    {
        // Ensure database is created
        context.Database.Migrate();

        // Check if data already exists. Provjeravamo i predmete: predmeti se upisuju prije korisnika,
        // pa ako je seed jednom pukao na pola, ranija provjera (samo Users) ih je upisivala ponovo.
        if (context.Users.Any() || context.Predmeti.Any() || context.NivoiObrazovanja.Any())
        {
            return; // DB has been seeded
        }

        // Seed Predmeti (without explicit IDs - let database auto-generate)
        var predmeti = new List<Predmet>
        {
            new() { Naziv = "Matematika" },
            new() { Naziv = "Fizika" },
            new() { Naziv = "Hemija" },
            new() { Naziv = "Biologija" },
            new() { Naziv = "Engleski jezik" },
            new() { Naziv = "Njemački jezik" },
            new() { Naziv = "Francuski jezik" },
            new() { Naziv = "Italijanski jezik" },
            new() { Naziv = "Srpski jezik" },
            new() { Naziv = "Crnogorski jezik" },
            new() { Naziv = "Informatika" },
            new() { Naziv = "Programiranje" },
            new() { Naziv = "Istorija" },
            new() { Naziv = "Geografija" },
            new() { Naziv = "Muzika" },
            new() { Naziv = "Ekonomija" }
        };
        context.Predmeti.AddRange(predmeti);
        context.SaveChanges();

        // Get the generated IDs
        var matematika = predmeti[0];
        var fizika = predmeti[1];
        var hemija = predmeti[2];
        var biologija = predmeti[3];
        var engleski = predmeti[4];
        var njemacki = predmeti[5];
        var francuski = predmeti[6];
        var italijanski = predmeti[7];
        var srpski = predmeti[8];
        var crnogorski = predmeti[9];
        var informatika = predmeti[10];
        var programiranje = predmeti[11];
        var istorija = predmeti[12];
        var geografija = predmeti[13];
        var muzika = predmeti[14];
        var ekonomija = predmeti[15];

        // Seed Nivoi Obrazovanja (without explicit IDs)
        var nivoi = new List<NivoObrazovanja>
        {
            new() { Naziv = "osnovna" },
            new() { Naziv = "srednja" },
            new() { Naziv = "fakultet" },
            new() { Naziv = "ostalo" }
        };
        context.NivoiObrazovanja.AddRange(nivoi);
        context.SaveChanges();

        var osnovna = nivoi[0];
        var srednja = nivoi[1];
        var fakultet = nivoi[2];
        var ostalo = nivoi[3];

        // Seed Users (Nastavnici)
        const string defaultPassword = "Test123!";
        PasswordHasher.CreateHash(defaultPassword, out var defaultHash, out var defaultSalt);

        var nastavnikUsers = new List<User>
        {
            new() { Email = "marko.petrovic@email.com", Ime = "Marko", Prezime = "Petrović", Uloga = "nastavnik", Grad = "Podgorica", Telefon = "+382 67 123 456", CreatedAt = new DateTime(2023, 1, 15), PasswordHash = defaultHash, PasswordSalt = defaultSalt },
            new() { Email = "ana.djurovic@email.com", Ime = "Ana", Prezime = "Đurović", Uloga = "nastavnik", Grad = "Nikšić", Telefon = "+382 68 234 567", CreatedAt = new DateTime(2022, 9, 1), PasswordHash = defaultHash, PasswordSalt = defaultSalt },
            new() { Email = "jovan.savic@email.com", Ime = "Jovan", Prezime = "Savić", Uloga = "nastavnik", Grad = "Podgorica", Telefon = "+382 69 345 678", CreatedAt = new DateTime(2023, 6, 20), PasswordHash = defaultHash, PasswordSalt = defaultSalt },
            new() { Email = "jelena.k@email.com", Ime = "Jelena", Prezime = "Kovačević", Uloga = "nastavnik", Grad = "Budva", Telefon = "+382 67 456 789", CreatedAt = new DateTime(2023, 3, 10), PasswordHash = defaultHash, PasswordSalt = defaultSalt },
            new() { Email = "milan.r@email.com", Ime = "Milan", Prezime = "Radović", Uloga = "nastavnik", Grad = "Herceg Novi", Telefon = "+382 68 567 890", CreatedAt = new DateTime(2022, 11, 5), PasswordHash = defaultHash, PasswordSalt = defaultSalt },
            new() { Email = "nina.m@email.com", Ime = "Nina", Prezime = "Mugoša", Uloga = "nastavnik", Grad = "Podgorica", Telefon = "+382 69 678 901", CreatedAt = new DateTime(2024, 1, 15), PasswordHash = defaultHash, PasswordSalt = defaultSalt },
            new() { Email = "dusan.v@email.com", Ime = "Dušan", Prezime = "Vujović", Uloga = "nastavnik", Grad = "Cetinje", Telefon = "+382 67 789 012", CreatedAt = new DateTime(2023, 8, 20), PasswordHash = defaultHash, PasswordSalt = defaultSalt },
            new() { Email = "sofija.d@email.com", Ime = "Sofija", Prezime = "Dragović", Uloga = "nastavnik", Grad = "Bar", Telefon = "+382 68 890 123", CreatedAt = new DateTime(2023, 11, 1), PasswordHash = defaultHash, PasswordSalt = defaultSalt }
        };
        context.Users.AddRange(nastavnikUsers);
        context.SaveChanges();

        // Seed Users (Ucenici)
        var ucenikUsers = new List<User>
        {
            new() { Email = "nikola.v@email.com", Ime = "Nikola", Prezime = "Vučinić", Uloga = "ucenik", Grad = "Podgorica", CreatedAt = DateTime.Now, PasswordHash = defaultHash, PasswordSalt = defaultSalt },
            new() { Email = "maja.k@email.com", Ime = "Maja", Prezime = "Knežević", Uloga = "ucenik", Grad = "Budva", CreatedAt = DateTime.Now, PasswordHash = defaultHash, PasswordSalt = defaultSalt },
            new() { Email = "stefan.d@email.com", Ime = "Stefan", Prezime = "Đorđević", Uloga = "ucenik", Grad = "Podgorica", CreatedAt = DateTime.Now, PasswordHash = defaultHash, PasswordSalt = defaultSalt },
            new() { Email = "luka.m@email.com", Ime = "Luka", Prezime = "Marković", Uloga = "ucenik", Grad = "Nikšić", CreatedAt = DateTime.Now, PasswordHash = defaultHash, PasswordSalt = defaultSalt },
            new() { Email = "petar.r@email.com", Ime = "Petar", Prezime = "Radulović", Uloga = "ucenik", Grad = "Podgorica", CreatedAt = DateTime.Now, PasswordHash = defaultHash, PasswordSalt = defaultSalt }
        };
        context.Users.AddRange(ucenikUsers);
        context.SaveChanges();

        // Seed Nastavnici profiles
        var nastavnici = new List<Nastavnik>
        {
            new() { UserId = nastavnikUsers[0].Id, Opis = "Diplomirani matematičar sa 8 godina iskustva u privatnim časovima. Specijalizovan za pripremu maturskih ispita i prijemnih na tehničkim fakultetima.", CijenaPoSatu = 15, Iskustvo = 8, Ocjena = 4.8m, BrojRecenzija = 47, Online = true, Lokacija = true, Verifikovan = true },
            new() { UserId = nastavnikUsers[1].Id, Opis = "Magistar anglistike sa Cambridge CELTA sertifikatom. Pripremam učenike za IELTS, TOEFL i Cambridge ispite.", CijenaPoSatu = 18, Iskustvo = 6, Ocjena = 4.9m, BrojRecenzija = 63, Online = true, Lokacija = false, Verifikovan = true },
            new() { UserId = nastavnikUsers[2].Id, Opis = "Senior programer sa 10+ godina iskustva u industriji. Predajem Python, JavaScript, Java i C++.", CijenaPoSatu = 25, Iskustvo = 10, Ocjena = 4.7m, BrojRecenzija = 31, Online = true, Lokacija = true, Verifikovan = true },
            new() { UserId = nastavnikUsers[3].Id, Opis = "Profesorica hemije i biologije sa 12 godina iskustva u školi. Specijalizovana za pripremu za takmičenja.", CijenaPoSatu = 12, Iskustvo = 12, Ocjena = 4.6m, BrojRecenzija = 28, Online = true, Lokacija = true, Verifikovan = false },
            new() { UserId = nastavnikUsers[4].Id, Opis = "Profesor istorije i geografije sa strašću za edukaciju. Koristim multimedijalne prezentacije i interaktivne kvizove.", CijenaPoSatu = 10, Iskustvo = 15, Ocjena = 4.5m, BrojRecenzija = 19, Online = true, Lokacija = true, Verifikovan = true },
            new() { UserId = nastavnikUsers[5].Id, Opis = "Diplomirani ekonomista sa iskustvom predavanja na univerzitetu. Posebno dobra u objašnjavanju složenih koncepata.", CijenaPoSatu = 20, Iskustvo = 5, Ocjena = 4.9m, BrojRecenzija = 22, Online = true, Lokacija = false, Verifikovan = true },
            new() { UserId = nastavnikUsers[6].Id, Opis = "Poliglota sa DALF C2 i CILS C1 sertifikatima. Živio 4 godine u Parizu i 2 u Rimu.", CijenaPoSatu = 22, Iskustvo = 7, Ocjena = 4.8m, BrojRecenzija = 15, Online = true, Lokacija = false, Verifikovan = true },
            new() { UserId = nastavnikUsers[7].Id, Opis = "Diplomirana muzičarka (klavir) i profesorica engleskog. Kreativni pristup nastavi.", CijenaPoSatu = 15, Iskustvo = 4, Ocjena = 4.7m, BrojRecenzija = 11, Online = true, Lokacija = true, Verifikovan = false }
        };
        context.Nastavnici.AddRange(nastavnici);
        context.SaveChanges();

        // Seed Ucenici profiles
        var ucenici = new List<Ucenik>
        {
            new() { UserId = ucenikUsers[0].Id, NivoObrazovanja = "srednja" },
            new() { UserId = ucenikUsers[1].Id, NivoObrazovanja = "srednja" },
            new() { UserId = ucenikUsers[2].Id, NivoObrazovanja = "srednja" },
            new() { UserId = ucenikUsers[3].Id, NivoObrazovanja = "fakultet" },
            new() { UserId = ucenikUsers[4].Id, NivoObrazovanja = "fakultet" }
        };
        context.Ucenici.AddRange(ucenici);
        context.SaveChanges();

        // Seed Nastavnik-Predmet relationships
        var nastavnikPredmeti = new List<NastavnikPredmet>
        {
            // Marko - Matematika, Fizika
            new() { NastavnikId = nastavnici[0].Id, PredmetId = matematika.Id },
            new() { NastavnikId = nastavnici[0].Id, PredmetId = fizika.Id },
            // Ana - Engleski, Njemački
            new() { NastavnikId = nastavnici[1].Id, PredmetId = engleski.Id },
            new() { NastavnikId = nastavnici[1].Id, PredmetId = njemacki.Id },
            // Jovan - Informatika, Programiranje
            new() { NastavnikId = nastavnici[2].Id, PredmetId = informatika.Id },
            new() { NastavnikId = nastavnici[2].Id, PredmetId = programiranje.Id },
            // Jelena - Hemija, Biologija
            new() { NastavnikId = nastavnici[3].Id, PredmetId = hemija.Id },
            new() { NastavnikId = nastavnici[3].Id, PredmetId = biologija.Id },
            // Milan - Istorija, Geografija, Crnogorski
            new() { NastavnikId = nastavnici[4].Id, PredmetId = istorija.Id },
            new() { NastavnikId = nastavnici[4].Id, PredmetId = geografija.Id },
            new() { NastavnikId = nastavnici[4].Id, PredmetId = crnogorski.Id },
            // Nina - Matematika, Ekonomija
            new() { NastavnikId = nastavnici[5].Id, PredmetId = matematika.Id },
            new() { NastavnikId = nastavnici[5].Id, PredmetId = ekonomija.Id },
            // Dušan - Francuski, Italijanski
            new() { NastavnikId = nastavnici[6].Id, PredmetId = francuski.Id },
            new() { NastavnikId = nastavnici[6].Id, PredmetId = italijanski.Id },
            // Sofija - Muzika, Engleski
            new() { NastavnikId = nastavnici[7].Id, PredmetId = muzika.Id },
            new() { NastavnikId = nastavnici[7].Id, PredmetId = engleski.Id }
        };
        context.Set<NastavnikPredmet>().AddRange(nastavnikPredmeti);
        context.SaveChanges();

        // Seed Nastavnik-Nivo relationships
        var nastavnikNivoi = new List<NastavnikNivo>
        {
            // Marko - srednja, fakultet
            new() { NastavnikId = nastavnici[0].Id, NivoObrazovanjaId = srednja.Id },
            new() { NastavnikId = nastavnici[0].Id, NivoObrazovanjaId = fakultet.Id },
            // Ana - osnovna, srednja, fakultet
            new() { NastavnikId = nastavnici[1].Id, NivoObrazovanjaId = osnovna.Id },
            new() { NastavnikId = nastavnici[1].Id, NivoObrazovanjaId = srednja.Id },
            new() { NastavnikId = nastavnici[1].Id, NivoObrazovanjaId = fakultet.Id },
            // Jovan - srednja, fakultet
            new() { NastavnikId = nastavnici[2].Id, NivoObrazovanjaId = srednja.Id },
            new() { NastavnikId = nastavnici[2].Id, NivoObrazovanjaId = fakultet.Id },
            // Jelena - osnovna, srednja
            new() { NastavnikId = nastavnici[3].Id, NivoObrazovanjaId = osnovna.Id },
            new() { NastavnikId = nastavnici[3].Id, NivoObrazovanjaId = srednja.Id },
            // Milan - osnovna, srednja
            new() { NastavnikId = nastavnici[4].Id, NivoObrazovanjaId = osnovna.Id },
            new() { NastavnikId = nastavnici[4].Id, NivoObrazovanjaId = srednja.Id },
            // Nina - srednja, fakultet
            new() { NastavnikId = nastavnici[5].Id, NivoObrazovanjaId = srednja.Id },
            new() { NastavnikId = nastavnici[5].Id, NivoObrazovanjaId = fakultet.Id },
            // Dušan - all levels
            new() { NastavnikId = nastavnici[6].Id, NivoObrazovanjaId = osnovna.Id },
            new() { NastavnikId = nastavnici[6].Id, NivoObrazovanjaId = srednja.Id },
            new() { NastavnikId = nastavnici[6].Id, NivoObrazovanjaId = fakultet.Id },
            new() { NastavnikId = nastavnici[6].Id, NivoObrazovanjaId = ostalo.Id },
            // Sofija - osnovna, srednja, ostalo
            new() { NastavnikId = nastavnici[7].Id, NivoObrazovanjaId = osnovna.Id },
            new() { NastavnikId = nastavnici[7].Id, NivoObrazovanjaId = srednja.Id },
            new() { NastavnikId = nastavnici[7].Id, NivoObrazovanjaId = ostalo.Id }
        };
        context.Set<NastavnikNivo>().AddRange(nastavnikNivoi);
        context.SaveChanges();

        // Seed Dostupnost
        var dostupnosti = new List<Dostupnost>
        {
            // Marko
            new() { NastavnikId = nastavnici[0].Id, Dan = "Ponedeljak", Od = "14:00", Do = "20:00" },
            new() { NastavnikId = nastavnici[0].Id, Dan = "Utorak", Od = "14:00", Do = "20:00" },
            new() { NastavnikId = nastavnici[0].Id, Dan = "Srijeda", Od = "14:00", Do = "20:00" },
            new() { NastavnikId = nastavnici[0].Id, Dan = "Četvrtak", Od = "14:00", Do = "20:00" },
            new() { NastavnikId = nastavnici[0].Id, Dan = "Petak", Od = "14:00", Do = "18:00" },
            new() { NastavnikId = nastavnici[0].Id, Dan = "Subota", Od = "10:00", Do = "14:00" },
            // Ana
            new() { NastavnikId = nastavnici[1].Id, Dan = "Ponedeljak", Od = "09:00", Do = "18:00" },
            new() { NastavnikId = nastavnici[1].Id, Dan = "Utorak", Od = "09:00", Do = "18:00" },
            new() { NastavnikId = nastavnici[1].Id, Dan = "Srijeda", Od = "09:00", Do = "18:00" },
            new() { NastavnikId = nastavnici[1].Id, Dan = "Četvrtak", Od = "09:00", Do = "18:00" },
            new() { NastavnikId = nastavnici[1].Id, Dan = "Petak", Od = "09:00", Do = "15:00" },
            // Jovan
            new() { NastavnikId = nastavnici[2].Id, Dan = "Ponedeljak", Od = "18:00", Do = "22:00" },
            new() { NastavnikId = nastavnici[2].Id, Dan = "Srijeda", Od = "18:00", Do = "22:00" },
            new() { NastavnikId = nastavnici[2].Id, Dan = "Petak", Od = "18:00", Do = "22:00" },
            new() { NastavnikId = nastavnici[2].Id, Dan = "Subota", Od = "10:00", Do = "18:00" },
            new() { NastavnikId = nastavnici[2].Id, Dan = "Nedjelja", Od = "10:00", Do = "16:00" }
        };
        context.Dostupnosti.AddRange(dostupnosti);
        context.SaveChanges();

        // Seed Recenzije
        var recenzije = new List<Recenzija>
        {
            new() { UcenikId = ucenici[0].UserId, NastavnikId = nastavnici[0].Id, Ocjena = 5, Komentar = "Odličan profesor! Konačno razumijem integralne račune. Strpljiv i detaljno objašnjava.", Datum = new DateTime(2024, 12, 10) },
            new() { UcenikId = ucenici[1].UserId, NastavnikId = nastavnici[0].Id, Ocjena = 5, Komentar = "Zahvaljujući Marku, položila sam prijemni na ETF! Toplo preporučujem.", Datum = new DateTime(2024, 11, 20) },
            new() { UcenikId = ucenici[2].UserId, NastavnikId = nastavnici[0].Id, Ocjena = 4, Komentar = "Vrlo dobar nastavnik, ali ponekad ide prebrzo. Generalno zadovoljan.", Datum = new DateTime(2024, 10, 5) },
            new() { UcenikId = ucenici[0].UserId, NastavnikId = nastavnici[1].Id, Ocjena = 5, Komentar = "Ana je fantastična! IELTS sam položio sa 7.5 zahvaljujući njoj.", Datum = new DateTime(2024, 12, 15) },
            new() { UcenikId = ucenici[3].UserId, NastavnikId = nastavnici[1].Id, Ocjena = 5, Komentar = "Najbolja profesorica engleskog koju sam imao. Komunikativna metoda je super.", Datum = new DateTime(2024, 11, 30) },
            new() { UcenikId = ucenici[4].UserId, NastavnikId = nastavnici[2].Id, Ocjena = 5, Komentar = "Jovan me naučio da programiram od nule. Sada radim kao junior developer. Hvala!", Datum = new DateTime(2024, 12, 1) }
        };
        context.Recenzije.AddRange(recenzije);
        context.SaveChanges();

        // Seed Rezervacije
        var rezervacije = new List<Rezervacija>
        {
            new() { NastavnikId = nastavnici[0].Id, UcenikId = ucenikUsers[0].Id, Predmet = "Matematika", Datum = new DateTime(2026, 2, 12), Vrijeme = "15:00", Trajanje = 60, Status = "potvrdjeno", Cijena = 15 },
            new() { NastavnikId = nastavnici[1].Id, UcenikId = ucenikUsers[0].Id, Predmet = "Engleski jezik", Datum = new DateTime(2026, 2, 14), Vrijeme = "10:00", Trajanje = 60, Status = "na_cekanju", Cijena = 18 },
            new() { NastavnikId = nastavnici[0].Id, UcenikId = ucenikUsers[1].Id, Predmet = "Fizika", Datum = new DateTime(2026, 2, 10), Vrijeme = "16:00", Trajanje = 90, Status = "zavrseno", Cijena = 22.5m }
        };
        context.Rezervacije.AddRange(rezervacije);
        context.SaveChanges();

        // Seed Poruke
        var poruke = new List<Poruka>
        {
            new() { PosiljalacId = ucenikUsers[0].Id, PrimalacId = nastavnikUsers[0].Id, Tekst = "Zdravo profesore, da li imate slobodan termin u srijedu?", Datum = new DateTime(2026, 2, 8, 10, 30, 0), Procitana = true },
            new() { PosiljalacId = nastavnikUsers[0].Id, PrimalacId = ucenikUsers[0].Id, Tekst = "Zdravo Nikola! Da, slobodan sam u srijedu od 14 do 18h. Koji termin ti odgovara?", Datum = new DateTime(2026, 2, 8, 11, 0, 0), Procitana = true },
            new() { PosiljalacId = ucenikUsers[0].Id, PrimalacId = nastavnikUsers[0].Id, Tekst = "Može li u 15h? Treba mi pomoć za integralne račune.", Datum = new DateTime(2026, 2, 8, 11, 15, 0), Procitana = true },
            new() { PosiljalacId = nastavnikUsers[0].Id, PrimalacId = ucenikUsers[0].Id, Tekst = "Važi, zakazano! Pripremi materijal iz predavanja da vidim šta ste prošli.", Datum = new DateTime(2026, 2, 8, 11, 30, 0), Procitana = false },
            new() { PosiljalacId = ucenikUsers[0].Id, PrimalacId = nastavnikUsers[1].Id, Tekst = "Zdravo, zanima me priprema za IELTS. Koji nivo bih mogao da očekujem?", Datum = new DateTime(2026, 2, 7, 9, 0, 0), Procitana = true },
            new() { PosiljalacId = nastavnikUsers[1].Id, PrimalacId = ucenikUsers[0].Id, Tekst = "Zdravo! Prvo bih uradila procjenu tvog nivoa, pa onda pravimo plan. Želiš li probni čas?", Datum = new DateTime(2026, 2, 7, 10, 0, 0), Procitana = false }
        };
        context.Poruke.AddRange(poruke);
        context.SaveChanges();
    }

    public static void SeedAdmin(AppDbContext context, string? adminPassword)
    {
        // Always ensure the admin user exists, regardless of other seed data
        if (context.Users.Any(u => u.Email == "privatnicasovi.me@gmail.com"))
            return;

        // Lozinka se čita iz konfiguracije (SeedAdmin:Password / env SeedAdmin__Password),
        // nikad se ne drži u kodu. Bez nje se admin ne kreira.
        if (string.IsNullOrWhiteSpace(adminPassword))
            return;
        PasswordHasher.CreateHash(adminPassword, out var hash, out var salt);

        var admin = new User
        {
            Email = "privatnicasovi.me@gmail.com",
            Ime = "Admin",
            Prezime = "Privatni Časovi",
            Uloga = "admin",
            PasswordHash = hash,
            PasswordSalt = salt,
            CreatedAt = DateTime.UtcNow
        };

        context.Users.Add(admin);
        context.SaveChanges();
    }
}
