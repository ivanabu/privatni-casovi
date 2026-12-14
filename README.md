# Privatni Časovi 🎓

**Autorka projekta:** [Ivana Bulatovic (@ivanabu)](https://github.com/ivanabu)

Platforma za pronalaženje i rezervaciju privatnih časova u Crnoj Gori.
Izgrađena sa **Angular 17 + Ionic 7** kao **Progressive Web App (PWA)**.

## Pokretanje

```bash
cd web
npm ci
npm start
# Otvori http://localhost:4200
```

Za lokalni frontend s lokalnim API-jem koristi
`npm start -- --configuration development`. Postavljanje API-ja i SQL Servera
opisano je u [uputstvu za backend](backend/README.md).

## Build za produkciju

```bash
cd web
npm run build -- --configuration production
# Izlaz: web/dist/privatni-casovi/ (iz korijena repozitorijuma)
```

Za provjeru prijave koristi namjenski testni nalog u okruženju koje testiraš.

## Funkcionalnosti

- Pretraga nastavnika po predmetu, nivou, gradu, cijeni, ocjeni
- Profili nastavnika sa recenzijama i zvjezdicama
- Rezervacija termina za privatne časove
- Chat / poruke sa nastavnicima
- Upravljanje rezervacijama (potvrdi / otkaži / završi)
- Instalabilna PWA sa keširanjem dijela sadržaja za rad bez mreže
- Potpuno na crnogorskom jeziku

## Tehnologije

Angular 17, Ionic 7, TypeScript, SCSS, PWA, RxJS

Produkcijski frontend je na Vercelu. ASP.NET Core 8 API i SQL Server su na
Hetzneru. Integracije su opisane u [INTEGRATION_REPORT.md](INTEGRATION_REPORT.md).
Za Lighthouse mjerenja vidi [UPUTSTVO.md](UPUTSTVO.md) i objavljene JSON
izvještaje u [rez/](rez/).
