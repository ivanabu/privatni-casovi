# Backend Setup Guide

This is the backend for the Naucime application, built with .NET 8.0 and SQL Server.

## Prerequisites

- [.NET 8.0 SDK](https://dotnet.microsoft.com/download/dotnet/8.0)
- [Docker Desktop](https://www.docker.com/products/docker-desktop) (for SQL Server)

## Quick Start

### Option 1: Automated Setup Script (Recommended)

Run the setup script to automatically install and configure SQL Server:

```bash
cd backend
./setup-sqlserver.sh
```

The script will:
- Check if Docker is installed and running
- Prompt you to create a secure password
- Pull and run SQL Server in a Docker container
- Display connection information

### Option 2: Using Docker Compose

1. Create a `.env` file from the example:
   ```bash
   cp .env.example .env
   ```

2. Edit `.env` and set a strong password for `SA_PASSWORD`

3. Start SQL Server:
   ```bash
   docker-compose up -d
   ```

4. Check status:
   ```bash
   docker-compose ps
   ```

5. Stop SQL Server:
   ```bash
   docker-compose down
   ```

### Option 3: Manual Docker Setup

```bash
docker run -e "ACCEPT_EULA=Y" \
  -e "MSSQL_SA_PASSWORD=YourStrongPassword123!" \
  -p 1433:1433 \
  --name sqlserver \
  -d \
  mcr.microsoft.com/mssql/server:2022-latest
```

## Running the Application

1. Restore dependencies:
   ```bash
   dotnet restore
   ```

2. Update the connection string in `API/appsettings.Development.json`:
   ```json
   {
     "ConnectionStrings": {
       "DefaultConnection": "Server=localhost,1433;Database=YourDatabaseName;User Id=sa;Password=YourStrongPassword123!;TrustServerCertificate=True;"
     }
   }
   ```

3. Run database migrations (if applicable):
   ```bash
   dotnet ef database update --project API
   ```

4. Build and run the application:
   ```bash
   dotnet build
   dotnet run --project API/API.csproj
   ```

The API will be available at `https://localhost:5001` (or the port specified in launchSettings.json).

## Project Structure

- **API** - ASP.NET Core Web API project (entry point)
- **BusinessLayer** - Business logic and services
- **Core** - Domain models and interfaces
- **EFCore** - Entity Framework Core data access layer

## Useful Commands

### Docker Commands
```bash
# Start SQL Server
docker start sqlserver

# Stop SQL Server
docker stop sqlserver

# View logs
docker logs sqlserver

# Remove container
docker rm -f sqlserver
```

### .NET Commands
```bash
# Restore packages
dotnet restore

# Build solution
dotnet build

# Run API project
dotnet run --project API/API.csproj

# Run with hot reload
dotnet watch --project API/API.csproj

# Create migration
dotnet ef migrations add MigrationName --project EFCore --startup-project API

# Update database
dotnet ef database update --project EFCore --startup-project API
```

## Troubleshooting

### Docker not running
Make sure Docker Desktop is running. Check the Docker icon in your menu bar.

### SQL Server connection fails
- Verify the container is running: `docker ps`
- Check logs: `docker logs sqlserver`
- Ensure the password meets complexity requirements (8+ chars, uppercase, lowercase, numbers, symbols)
- Verify port 1433 is not in use by another application

### Build errors
- Ensure .NET 8.0 SDK is installed: `dotnet --version`
- Clean and rebuild: `dotnet clean && dotnet build`

## Development

### API Documentation
Once the application is running, visit:
- Swagger UI: `https://localhost:5001/swagger`

### Database Management
You can use any of these tools to manage the SQL Server database:
- [Azure Data Studio](https://docs.microsoft.com/en-us/sql/azure-data-studio/download)
- [DBeaver](https://dbeaver.io/)
- [SQL Server Management Studio](https://docs.microsoft.com/en-us/sql/ssms/download-sql-server-management-studio-ssms) (Windows only)

Connection details:
- Server: `localhost,1433`
- Authentication: SQL Server Authentication
- Username: `sa`
- Password: [your configured password]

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
