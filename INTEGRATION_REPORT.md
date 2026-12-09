# Integration Report - Naucime Platform

## Pregled projekta

**Frontend:** Angular 14+ (Ionic UI), Firebase Authentication
**Backend:** ASP.NET Core 8.0, EF Core, SQL Server 2022 (Docker)
**Auth:** Firebase Auth (JWT tokens) + custom backend user sync

---

## 1. Mapiranje funkcionalnosti

### Legenda statusa

| Status | Značenje |
|--------|----------|
| **(A)** | Povezano i radi end-to-end |
| **(B)** | Djelimično povezano (radi uz ograničenja) |
| **(C)** | Nepovezano (mock/lokalno, nema API poziva) |

---

### Tabela mapiranja

| # | Frontend Feature | Angular Service Method | Backend Endpoint | Status | Napomena |
|---|-----------------|----------------------|-----------------|--------|---------|
| 1 | Login (email/pass) | `AuthService.login()` | Firebase Auth | **(A)** | Firebase handles auth |
| 2 | Registracija | `AuthService.register()` | `POST /api/users/sync` + `POST /api/nastavnici` | **(A)** | Kreira korisnika i nastavnika u bazi |
| 3 | Google login | `AuthService.loginWithGoogle()` | `POST /api/users/sync` | **(A)** | Firebase + sync |
| 4 | Facebook login | `AuthService.loginWithFacebook()` | `POST /api/users/sync` | **(A)** | Firebase + sync |
| 5 | Sync profila (auto) | `AuthService.syncUserProfile()` | `GET /api/users/me` + `GET /api/nastavnici/user/{id}` | **(A)** | Na svakom auth state change |
| 6 | Logout | `AuthService.logout()` | Firebase signOut | **(A)** | - |
| 7 | **Ažuriranje profila** | `AuthService.updateProfile()` | `PUT /api/users/me` + `PUT /api/nastavnici/{id}` | **(C→A)** | **POPRAVLJENO** - prije je bio samo localStorage |
| 8 | Lista nastavnika | `DataService.getNastavnici()` | `GET /api/nastavnici` | **(A)** | Sa fallback na mock podatke |
| 9 | Filtriranje nastavnika | `DataService.filterNastavnici()` | `GET /api/nastavnici` + lokalno filtriranje | **(A)** | Backend vraća sve, frontend filtrira |
| 10 | Profil nastavnika | `DataService.getNastavnikById()` | `GET /api/nastavnici/{id}` | **(A)** | Sa fallback na mock |
| 11 | Kreiranje rezervacije | `DataService.createRezervacija()` | `POST /api/rezervacije` | **(A)** | Radi end-to-end |
| 12 | Lista rezervacija | `DataService.getRezervacije()` | `GET /api/rezervacije/nastavnik/{id}` ili `/ucenik/{id}` | **(A)** | Zavisi od uloge |
| 13 | Update statusa rez. | `DataService.updateRezervacija()` | `PATCH /api/rezervacije/{id}/status` | **(A)** | - |
| 14 | Lista konverzacija | `DataService.getKonverzacije()` | `GET /api/poruke/user/{userId}` | **(A)** | Gradi konverzacije iz poruka |
| 15 | Dohvat poruka | `DataService.getPoruke()` | `GET /api/poruke/conversation/{u1}/{u2}` | **(A)** | - |
| 16 | Slanje poruka | `DataService.sendPoruka()` | `POST /api/poruke` | **(A)** | Sa error handling za 4xx |
| 17 | **Dodavanje recenzija** | `DataService.addRecenzija()` | `POST /api/recenzije` | **(C→A)** | **POPRAVLJENO** - prije lokalno, sad API |
| 18 | Auth guard | `authGuard` | Firebase check | **(A)** | Štiti `/dashboard`, `/poruke`, `/rezervacije`, `/profil` |
| 19 | Auth interceptor | `authInterceptor` | Bearer token na `/api/*` | **(A)** | Firebase ID token |
| 20 | PayPal donacije | HomeComponent | N/A (eksterni servis) | **(B)** | Placeholder email `YOUR_PAYPAL_EMAIL@example.com` |

---

## 2. Pronađeni problemi i rješenja

### Problem 1: Ažuriranje profila - samo localStorage (C→A)

**Opis:** `AuthService.updateProfile()` je samo ažurirao lokalni state i localStorage. Promjene su se gubile pri ponovnom loginu ili refreshu browsera.

**Rješenje:**
- **Backend:** Dodan `PUT /api/users/me` endpoint u `UsersController` koji koristi Firebase token za identifikaciju korisnika i ažurira ime, prezime, telefon, grad
- **Backend:** Dodan `UpdateAsync(User user)` u `IUserService` i `UserService`
- **Backend:** Popravljen `NastavnikService.UpdateAsync()` da radi merge polja u postojeći entitet umjesto zamjene (sprečava gubitak podataka)
- **Frontend:** `updateProfile()` sada poziva `PUT /api/users/me` za korisničke podatke i `PUT /api/nastavnici/{id}` za nastavničke podatke, sa fallback na lokalni update ako je backend nedostupan

**Promijenjeni fajlovi:**
- `backend/Core/Interfaces/IUserService.cs` - dodana `UpdateAsync` metoda
- `backend/BusinessLayer/Services/UserService.cs` - implementiran `UpdateAsync`
- `backend/API/Controllers/UsersController.cs` - dodan `PUT me` endpoint + `UpdateUserRequest` DTO
- `backend/BusinessLayer/Services/NastavnikService.cs` - popravljen `UpdateAsync` za merge
- `web/src/app/services/auth.service.ts` - `updateProfile()` sada poziva backend
- `web/src/app/pages/profile-edit/profile-edit.component.ts` - dodan error handling

### Problem 2: Recenzije - samo lokalne (C→A)

**Opis:** `DataService.addRecenzija()` je imao komentar "Backend currently has no endpoint" i koristio samo lokalni niz. Backend JEST imao `POST /api/recenzije` endpoint, ali frontend ga nije koristio jer `Recenzija.UcenikId` referencira `Ucenik.Id` (ne `User.Id`), a frontend poznaje samo `User.Id`.

**Rješenje:**
- **Backend:** `RecenzijeController.Create` promijenjen da prihvata `CreateRecenzijaRequest` DTO sa `UserId` poljem. Controller interno resolve-uje `User.Id → Ucenik.Id` koristeći DbContext lookup
- **Frontend:** `addRecenzija()` sada šalje `userId` i `nastavnikId` na `POST /api/recenzije`
- **Frontend:** `submitReview()` u `TeacherProfileComponent` sada ažurira UI (listu recenzija, prosjek, broj) i ima error handling

**Promijenjeni fajlovi:**
- `backend/API/Controllers/RecenzijeController.cs` - novi DTO, userId resolution, DbContext injection
- `web/src/app/services/data.service.ts` - `addRecenzija()` sada poziva API
- `web/src/app/pages/teacher-profile/teacher-profile.component.ts` - UI update + error handling

### Problem 3: NastavnikService.UpdateAsync gubi podatke (B→A)

**Opis:** `UpdateAsync` je zamjenjivao cijeli Nastavnik entitet umjesto da merge-uje polja. Slanje parcijalnog update-a bi obrisalo ostala polja.

**Rješenje:** Promijenjen da čita postojeći entitet iz baze i samo ažurira relevantna polja (Opis, CijenaPoSatu, Iskustvo, Online, Lokacija, Verifikovan).

**Promijenjeni fajlovi:**
- `backend/BusinessLayer/Services/NastavnikService.cs`

---

## 3. Poznata ograničenja (B status)

### 3.1 Fallback na mock podatke

`DataService` sadrži hardcoded niz od 8 nastavnika koji služi kao fallback kada API nije dostupan. Ovo je **by design** za graceful degradation, ali znači:
- Aplikacija radi i bez backend-a (demo mode)
- Za nove nastavnike (koji nisu u mock listi), polja kao `instrumenti`, `priprema`, `grupniCasovi`, `dioGrada` neće imati fallback vrijednosti

### 3.2 Polja koja backend ne podržava

Sljedeća polja postoje u frontend modelu ali **ne u backend šemi**:
- `instrumenti` (muzički instrumenti)
- `priprema` (vrsta ispitne pripreme: prijemni/maturski)
- `grupniCasovi`, `grupnePonude`, `grupniTermini`
- `dioGrada` (dio grada unutar grada)

Ova polja se popunjavaju iz mock fallback podataka za seed nastavnike, ali za nove nastavnike će biti prazna. Za potpunu podršku potrebno je proširiti backend šemu (nove kolone/tabele + migracije).

### 3.3 PayPal integracija

`HomeComponent` ima PayPal dugme sa placeholder emailom `YOUR_PAYPAL_EMAIL@example.com`. Ovo je eksterni servis, ne backend integracija.

### 3.4 Production environment

`environment.prod.ts` ima placeholder Firebase kredencijale (`YOUR_API_KEY` itd.). Potrebno konfigurirati za production deployment.

---

## 4. Svi promijenjeni fajlovi

### Backend (ASP.NET Core)

| Fajl | Promjena |
|------|----------|
| `backend/Core/Interfaces/IUserService.cs` | Dodana `UpdateAsync(User)` metoda |
| `backend/BusinessLayer/Services/UserService.cs` | Implementiran `UpdateAsync` |
| `backend/API/Controllers/UsersController.cs` | Dodan `PUT /api/users/me` endpoint + `UpdateUserRequest` DTO |
| `backend/API/Controllers/RecenzijeController.cs` | Novi `CreateRecenzijaRequest` DTO, userId→ucenikId resolution, DbContext injection |
| `backend/BusinessLayer/Services/NastavnikService.cs` | Popravljen `UpdateAsync` za field merge |

### Frontend (Angular)

| Fajl | Promjena |
|------|----------|
| `web/src/app/services/auth.service.ts` | `updateProfile()` poziva backend API umjesto localStorage-only |
| `web/src/app/services/data.service.ts` | `addRecenzija()` poziva `POST /api/recenzije` |
| `web/src/app/pages/profile-edit/profile-edit.component.ts` | Error handling za save |
| `web/src/app/pages/teacher-profile/teacher-profile.component.ts` | UI update + error handling za recenzije |

---

## 5. Kako lokalno pokrenuti i testirati

### Preduvjeti
- Node.js 18+
- .NET 8 SDK
- Docker (za SQL Server)

### 1. Pokretanje baze podataka
```bash
cd backend
docker compose up -d
```
Čekaj da SQL Server bude zdrav (healthcheck svakih 10s).

### 2. Pokretanje backend-a
```bash
cd backend/API
dotnet run
```
Backend će biti dostupan na `http://localhost:5000`.
Swagger UI: `http://localhost:5000/swagger`

**Napomena:** Potreban je `firebase-service-account.json` u `backend/API/` direktoriju za Firebase auth validaciju.

### 3. Pokretanje frontend-a
```bash
cd web
npm install
npx ng serve
```
Frontend na `http://localhost:4200`. Proxy konfiguracija (`proxy.conf.json`) preusmjerava `/api/*` na `http://localhost:5000`.

### 4. Testiranje integracije

#### Profil update (popravljen)
```bash
# Dobij Firebase token (loguj se kroz UI pa koristi DevTools → Application → IndexedDB)
# Ili koristi Swagger sa tokenom

# Test: Update korisničkog profila
curl -X PUT http://localhost:5000/api/users/me \
  -H "Authorization: Bearer <FIREBASE_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"ime": "Novo Ime", "prezime": "Novo Prezime", "telefon": "+382 67 111 222", "grad": "Podgorica"}'
```

#### Recenzije (popravljeno)
```bash
# Test: Kreiranje recenzije (userId je User.Id, ne Ucenik.Id)
curl -X POST http://localhost:5000/api/recenzije \
  -H "Authorization: Bearer <FIREBASE_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"userId": 9, "nastavnikId": 1, "ocjena": 5, "komentar": "Odličan nastavnik!"}'
```

#### Ostali endpoint-i (već radili)
```bash
# Lista nastavnika
curl http://localhost:5000/api/nastavnici

# Nastavnik po ID-u
curl http://localhost:5000/api/nastavnici/1

# Kreiranje rezervacije
curl -X POST http://localhost:5000/api/rezervacije \
  -H "Content-Type: application/json" \
  -d '{"nastavnikId": 1, "ucenikId": 9, "predmet": "Matematika", "datum": "2026-03-01", "vrijeme": "15:00", "trajanje": 60, "cijena": 15}'

# Slanje poruke
curl -X POST http://localhost:5000/api/poruke \
  -H "Content-Type: application/json" \
  -d '{"posiljalacId": 9, "primalacId": 1, "tekst": "Zdravo!", "procitana": false}'

# Dohvat konverzacija
curl http://localhost:5000/api/poruke/user/9

# Update statusa rezervacije
curl -X PATCH http://localhost:5000/api/rezervacije/1/status \
  -H "Content-Type: application/json" \
  -d '"potvrdjeno"'
```

---

## 6. Rezime

| Kategorija | Prije | Poslije |
|------------|-------|---------|
| Ukupno feature-a | 20 | 20 |
| (A) Potpuno povezano | 16 | 18 |
| (B) Djelimično | 2 | 2 |
| (C) Nepovezano | 2 | 0 |

**Popravljene integracije:**
1. Ažuriranje korisničkog profila (C→A)
2. Kreiranje recenzija (C→A)

**Preostala ograničenja (B):**
1. PayPal placeholder email (eksterni servis)
2. Frontend polja bez backend podrške (instrumenti, priprema, grupni časovi, dioGrada)
