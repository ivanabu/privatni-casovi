# Privatni Časovi 🎓

**Autorka projekta:** [Ivana Bulatovic (@ivanabu)](https://github.com/ivanabu)

Platforma za pronalaženje i rezervaciju privatnih časova u Crnoj Gori.
Izgrađena sa **Angular 17 + Ionic 7** kao **Progressive Web App (PWA)**.

## Pokretanje

```bash
npm install
ng serve
# Otvori http://localhost:4200
```

Za lokalni API kopiraj `backend/API/appsettings.example.json` u
`backend/API/appsettings.json` i popuni lokalne vrijednosti.

## Build za produkciju

```bash
ng build --configuration=production
# Output: dist/privatni-casovi/browser/
```

## Demo nalozi

| Uloga | Email | Lozinka |
|-------|-------|---------|
| Nastavnik | marko@test.com | bilo koja |
| Nastavnik | ana@test.com | bilo koja |
| Učenik | nikola@test.com | bilo koja |
| Učenik | maja@test.com | bilo koja |

## Funkcionalnosti

- Pretraga nastavnika po predmetu, nivou, gradu, cijeni, ocjeni
- Profili nastavnika sa recenzijama i zvjezdicama
- Rezervacija termina za privatne časove
- Chat / poruke sa nastavnicima
- Upravljanje rezervacijama (potvrdi / otkaži / završi)
- PWA — instalira se na telefon, radi offline
- Potpuno na crnogorskom jeziku

## Tehnologije

Angular 17, Ionic 7, TypeScript, SCSS, PWA, RxJS

> Aplikacija koristi mock podatke. Za produkciju povezati sa backend API-jem.
