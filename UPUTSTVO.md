# Uputstvo za mjerenja (poglavlje 4)

Procijenjeno trajanje: priprema oko 30 min, automatsko mjerenje oko 3 sata, test bez mreže oko 20 min.

## 1. Priprema (jednom)

### 1.1 Verzija B (PWA) – živi sajt
A i B moraju biti napravljene iz **istog koda**, razlikuje se samo service worker.
Zabilježi commit produkcijskog frontenda i koristi isti commit za verziju A.
Provjeri da produkcijski API na Hetzneru dozvoljava zahtjeve s adrese verzije A.

### 1.2 Verzija A (bez PWA) – poseban Vercel projekat, isti commit
Iz foldera `web`, na istom commitu kao verzija B:

```bash
cd web
npx vercel login                      # jednom, prijava na Vercel nalog
npx vercel link                       # "Link to existing project?" -> No; ime projekta: naucime-nopwa
npx vercel deploy --prod --build-env NG_CONFIG=nopwa
```

Projekat **ne povezuj sa Gitom** – deployuje se samo ovom komandom, pa verzija A ostaje ista tokom cijelog mjerenja.

Komanda na kraju ispisuje adresu deploya. Ako se razlikuje od `https://naucime-nopwa.vercel.app` (npr. jer je ime zauzeto),
adresu treba upisati u `mjeri.sh` (varijabla `A`) i u `backend/API/appsettings.Production.json` (CORS).

### 1.3 Provjera obje verzije
U Chrome-u otvori obje adrese, DevTools (F12) > Application > Service workers:
- `https://www.privatnicasovi.me/` – postoji `ngsw-worker.js`, status *activated and is running*
- `https://naucime-nopwa.vercel.app/` – **nema** service workera, a lista nastavnika se učitava (znači da CORS radi)

`mjeri.sh` očekuje HTTP 200 na `/` za obje verzije i provjerava service
worker nakon zagrijavanja. Oznaka `home` u imenima JSON fajlova označava početnu stranicu.

## 2. Mjerenje performansi (S1–S3), oko 3 sata

1. Računar treba da bude priključen na napajanje, sa stabilnom internet vezom i bez drugih pokrenutih programa. Tokom mjerenja računar se ne koristi.
2. U `mjeri.sh` provjeri adrese A i B i `NASTAVNIK_ID` (sada `n20`).
3. Iz korijena projekta pokreni:
   ```bash
   bash mjeri.sh
   ```
   Skripta automatski izvršava S1 sa praznim kešom, zatim dva probna prolaza da se keš i service worker pripreme
   (ne ulaze u rezultate), pa S2 i S3. Verzije A i B se smjenjuju u svakom ponavljanju.
   Ako se izvršavanje prekine, ponovno pokretanje preskače već završena mjerenja.
   Za potpuno novo mjerenje koristi svjež radni direktorijum bez postojećeg
   foldera `rez/` i iz njega pokreni skriptu njenom punom putanjom. Skripta
   tamo pravi `rez/`. Iz istog direktorijuma pokreni i `obradi.py` punom putanjom.
4. Kad završi:
   ```bash
   python3 obradi.py
   ```
   Skripta generiše:
   - `tabele.html` – Tabele 9–12 popunjene u formatu iz rada, Slika 2 i tabele za prilog. Tabele se iz preglednika mogu kopirati u Word.
   - `slika2_lcp.svg` – Slika 2 (vektorski format, pogodan za umetanje u dokument)
   - `rezultati.csv` – sve vrijednosti (medijana, SD, min, max)

## 3. Test bez mreže (S4), oko 20 minuta, za obje verzije
Za svaku verziju posebno, u **novom** Chrome profilu (da keš jedne ne utiče na drugu):

```bash
google-chrome --user-data-dir=/tmp/s4-A https://naucime-nopwa.vercel.app/
google-chrome --user-data-dir=/tmp/s4-B https://www.privatnicasovi.me/
```

1. Prijavi se namjenskim testnim nalogom učenika.
2. Otvori: listu nastavnika, profil jednog nastavnika, Rezervacije, jedan razgovor u Porukama. Sačekaj 40 s.
3. DevTools > Network > izaberi **Offline**, pa osvježi stranicu (F5).
4. Za svaku stavku iz Tabele 13 zapiši Da/Ne i napravi snimak ekrana (za prilog):
   - otvaranje aplikacije, lista nastavnika, profil nastavnika, rezervacije, istorija poruka
   - stranica koja ranije **nije** posjećena (npr. `/casovi/fizika` ili profil drugog nastavnika)
   - slanje poruke, kreiranje rezervacije (očekivano Ne u obje verzije)
   - da li se pojavljuje traka „Nema internet konekcije – prikazani su sačuvani podaci“

## 4. Tabela 8 – okruženje mjerenja
| Parametar | Vrijednost |
|---|---|
| Računar | AMD Ryzen 7 7435HS (8 jezgara / 16 niti), 24 GB RAM |
| Operativni sistem | Pop!_OS 24.04 LTS (Linux 7.1) |
| Alat | Google Lighthouse 12.8.2 (CLI, devtools ograničenje mreže i procesora) |
| Adresa verzije A | https://naucime-nopwa.vercel.app |
| Adresa verzije B | https://www.privatnicasovi.me |
