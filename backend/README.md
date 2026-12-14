# Uputstvo za backend

Backend platforme Privatni Časovi napravljen je u .NET 8.0 i koristi SQL Server.

## Preduslovi

- [.NET 8.0 SDK](https://dotnet.microsoft.com/download/dotnet/8.0)
- [Docker](https://docs.docker.com/get-docker/) (za SQL Server)

## Brzi početak

### Opcija 1: Skripta za automatsko podešavanje (preporučeno)

Skripta automatski instalira i podešava SQL Server:

```bash
cd backend
./setup-sqlserver.sh
```

Skripta:
- provjerava da li je Docker instaliran i pokrenut
- traži unos sigurne lozinke
- preuzima i pokreće SQL Server u Docker kontejneru
- ispisuje podatke za povezivanje

### Opcija 2: Docker Compose

1. Napravi `.env` fajl na osnovu primjera:
   ```bash
   cp .env.example .env
   ```

2. U `.env` postavi jaku lozinku za `SA_PASSWORD`.

3. Pokreni SQL Server:
   ```bash
   docker-compose up -d
   ```

4. Provjeri status:
   ```bash
   docker-compose ps
   ```

5. Zaustavi SQL Server:
   ```bash
   docker-compose down
   ```

### Opcija 3: Ručno pokretanje Docker kontejnera

```bash
docker run -e "ACCEPT_EULA=Y" \
  -e "MSSQL_SA_PASSWORD=YourStrongPassword123!" \
  -p 1433:1433 \
  --name sqlserver \
  -d \
  mcr.microsoft.com/mssql/server:2022-latest
```

## Pokretanje aplikacije

1. Preuzmi zavisnosti:
   ```bash
   dotnet restore
   ```

2. Postavi connection string u `API/appsettings.Development.json`:
   ```json
   {
     "ConnectionStrings": {
       "DefaultConnection": "Server=localhost,1433;Database=YourDatabaseName;User Id=sa;Password=YourStrongPassword123!;TrustServerCertificate=True;"
     }
   }
   ```

3. Primijeni migracije baze:
   ```bash
   dotnet ef database update --project EFCore --startup-project API
   ```

4. Izgradi i pokreni aplikaciju:
   ```bash
   dotnet build
   dotnet run --project API/API.csproj
   ```

API je dostupan na `http://localhost:5000`. Na tu adresu lokalni Angular
frontend prosljeđuje zahtjeve (`web/proxy.conf.json`).

## Struktura projekta

- **API** – ASP.NET Core Web API projekat (ulazna tačka)
- **BusinessLayer** – poslovna logika i servisi
- **Core** – domenski modeli i interfejsi
- **EFCore** – pristup podacima preko Entity Framework Core-a

## Korisne komande

### Docker
```bash
# Pokretanje SQL Servera
docker start sqlserver

# Zaustavljanje SQL Servera
docker stop sqlserver

# Pregled logova
docker logs sqlserver

# Brisanje kontejnera
docker rm -f sqlserver
```

### .NET
```bash
# Preuzimanje paketa
dotnet restore

# Build rješenja
dotnet build

# Pokretanje API projekta
dotnet run --project API/API.csproj

# Pokretanje uz automatsko ponovno učitavanje (hot reload)
dotnet watch --project API/API.csproj

# Kreiranje migracije
dotnet ef migrations add NazivMigracije --project EFCore --startup-project API

# Ažuriranje baze
dotnet ef database update --project EFCore --startup-project API
```

## Rješavanje problema

### Docker nije pokrenut
Provjeri da li Docker radi: `docker info`.

### Povezivanje na SQL Server ne uspijeva
- Provjeri da li kontejner radi: `docker ps`
- Pregledaj logove: `docker logs sqlserver`
- Lozinka mora ispuniti uslove složenosti (najmanje 8 znakova, velika i mala slova, brojevi i simboli)
- Provjeri da port 1433 ne koristi neka druga aplikacija

### Greške pri buildu
- Provjeri da je instaliran .NET 8.0 SDK: `dotnet --version`
- Očisti i ponovo izgradi projekat: `dotnet clean && dotnet build`

## Razvoj

### API dokumentacija
U razvojnom okruženju (`Development`) Swagger UI je dostupan na
`http://localhost:5000/swagger`.

### Upravljanje bazom
Za rad sa SQL Server bazom može se koristiti neki od ovih alata:
- [Azure Data Studio](https://docs.microsoft.com/en-us/sql/azure-data-studio/download)
- [DBeaver](https://dbeaver.io/)
- [SQL Server Management Studio](https://docs.microsoft.com/en-us/sql/ssms/download-sql-server-management-studio-ssms) (samo Windows)

Podaci za povezivanje:
- Server: `localhost,1433`
- Autentifikacija: SQL Server Authentication
- Korisničko ime: `sa`
- Lozinka: postavljena SA lozinka

## Podešavanja na produkcijskom serveru (Hetzner)

`.dockerignore` namjerno ne kopira `appsettings.json` u Docker sliku (u njemu su tajni ključevi).
U produkciji se zato podešavanja čitaju iz `appsettings.Production.json` i iz **environment varijabli
na serveru** (dvostruka donja crta `__` zamjenjuje `:`). Na serveru moraju biti postavljene:

| Varijabla | Za šta služi |
|---|---|
| `ConnectionStrings__DefaultConnection` | baza |
| `Jwt__Key`, `Jwt__Issuer`, `Jwt__Audience` | prijava; `Jwt__Key` potpisuje i linkove za odjavu od emailova |
| `Smtp__Host`, `Smtp__Port`, `Smtp__Username`, `Smtp__Password`, `Smtp__FromEmail`, `Smtp__FromName` | slanje emailova |
| `VapidKeys__Subject`, `VapidKeys__PublicKey`, `VapidKeys__PrivateKey` | **push notifikacije** — bez njih push je potpuno isključen (`/api/push/public-key` vraća 404), a ni broj na ikonici aplikacije se ne mijenja dok je aplikacija zatvorena |
| `SeedAdmin__Password` | lozinka admin naloga pri prvom pokretanju |

VAPID ključevi moraju ostati isti kao ranije: promjena javnog ključa poništava sve postojeće
push pretplate, pa bi korisnici morali ponovo uključiti obavještenja.

Provjera poslije deploya: `curl https://api.privatnicasovi.me/api/push/public-key` mora vratiti ključ, a ne 404.
