# Izvještaj o integraciji platforme Privatni Časovi

Web aplikacija koristi Angular 17 i Ionic 7. Produkcijski frontend na Vercelu
poziva ASP.NET Core 8 API na `https://api.privatnicasovi.me/api`. API koristi
EF Core i SQL Server na Hetzneru.

## Veze između frontenda i API-ja

| Funkcionalnost | API |
|---|---|
| Registracija i prijava | `POST /api/auth/register`, `POST /api/auth/login` |
| Obnova sesije i odjava | `POST /api/auth/refresh`, `POST /api/auth/logout` |
| Čitanje i uređivanje korisničkog profila | `GET /api/users/me`, `PUT /api/users/me` |
| Lista i profili nastavnika | `GET /api/nastavnici`, `GET /api/nastavnici/{id}` |
| Uređivanje profila nastavnika | `PUT /api/nastavnici/{id}` |
| Rezervacije | `POST /api/rezervacije`, `PATCH /api/rezervacije/{id}/status` |
| Razgovori i poruke | `GET /api/poruke/conversation/{userId1}/{userId2}`, `POST /api/poruke` |
| Recenzije nastavnika | `GET /api/recenzije/nastavnik/{nastavnikId}`, `POST /api/recenzije` |

`AuthService` za prijavu koristi API i čuva pristupni i obnovljivi token.
Zaštićeni zahtjevi koriste Bearer JWT. Produkcijski `index.html` učitava
Google tag za Google Analytics.

## Provjera integracije

Za lokalno pokretanje prati [README](README.md) i
[uputstvo za backend](backend/README.md). U testnom okruženju koristi namjenske
naloge učenika i nastavnika.

1. Provjeri da se javna lista nastavnika i izabrani profil učitavaju.
2. Prijavi se, izmijeni profil i provjeri nakon ponovne prijave da je izmjena sačuvana.
3. Kreiraj probnu rezervaciju i provjeri promjenu statusa na oba naloga.
4. Pošalji probnu poruku i provjeri da je primalac vidi u razgovoru.
5. Pošalji recenziju s naloga koji ispunjava uslove i provjeri prikaz na profilu.

Za provjeru ponašanja bez mreže i poređenje produkcijske PWA konfiguracije s
konfiguracijom `nopwa` prati [uputstvo za mjerenja](UPUTSTVO.md).
