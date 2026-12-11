# Uputstvo za mjerenja (poglavlje 4)

Ukupno vrijeme: oko 30 min priprema + oko 3 sata mjerenje (samo radi, ne treba sjediti uz njega) + 20 min offline test.

## 1. Priprema (jednom)

### 1.1 Verzija B (PWA) – živi sajt
A i B moraju biti napravljene iz **istog koda**, razlikuje se samo service worker.
Zabilježi commit produkcijskog frontenda i koristi isti commit za verziju A.
Provjeri da produkcijski API na Hetzneru dozvoljava zahtjeve s adrese verzije A.

Provjera – na živom sajtu mora postojati keširanje API-ja sa punim adresama (broj 6 i 4, ne 3 i 3):

```bash
curl -s https://www.privatnicasovi.me/ngsw.json | python3 -c "import sys,json; print([(g['name'], len(g['patterns'])) for g in json.load(sys.stdin)['dataGroups']])"
```

### 1.2 Verzija A (bez PWA) – poseban Vercel projekat, isti commit
Iz foldera `web`, na istom commitu kao verzija B:

```bash
cd web
npx vercel login                      # jednom, prijava na Vercel nalog
npx vercel link                       # "Link to existing project?" -> No; ime projekta: naucime-nopwa
npx vercel deploy --prod --build-env NG_CONFIG=nopwa
```

Projekat **ne povezuj sa Gitom** – deployuje se samo ovom komandom, pa verzija A ostaje ista tokom cijelog mjerenja.

Na kraju ispiše adresu. Ako nije tačno `https://naucime-nopwa.vercel.app` (npr. ime je bilo zauzeto),
upiši pravu adresu u `mjeri.sh` (varijabla `A`) i u `backend/API/appsettings.Production.json` (CORS), pa pushuj.

### 1.3 Provjera obje verzije
U Chrome-u otvori obje adrese, DevTools (F12) > Application > Service workers:
- `https://www.privatnicasovi.me/` – postoji `ngsw-worker.js`, status *activated and is running*
- `https://naucime-nopwa.vercel.app/` – **nema** service workera, a lista nastavnika se učitava (znači da CORS radi)

`mjeri.sh` očekuje HTTP 200 na `/` za obje verzije i provjerava service
worker nakon zagrijavanja. Oznaka `home` u imenima JSON fajlova označava početnu stranicu.

## 2. Mjerenje performansi (S1–S3), oko 3 sata

1. Laptop na struju, zatvori ostale programe (posebno browser, VS Code, Slack…), stabilan internet. Ne koristi računar dok radi.
2. U `mjeri.sh` provjeri adrese A i B i `NASTAVNIK_ID` (sada `n20`).
3. Iz korijena projekta pokreni:
   ```bash
   bash mjeri.sh
   ```
   Sve je automatski: S1 sa praznim kešom, zatim dva probna prolaza da se keš i service worker pripreme
   (ne ulaze u rezultate), pa S2 i S3. Verzije A i B se smjenjuju u svakom ponavljanju.
   Ako se prekine, samo ga pokreni ponovo – urađena mjerenja preskače.
   Za potpuno novo mjerenje koristi svjež radni direktorijum bez postojećeg
   foldera `rez/` i iz njega pokreni skriptu njenom punom putanjom. Skripta
   tamo pravi `rez/`. Iz istog direktorijuma pokreni i `obradi.py` punom putanjom.
4. Kad završi:
   ```bash
   python3 obradi.py
   ```
   Napravi:
   - `tabele.html` – Tabele 9–12 popunjene u formatu iz rada, Slika 2 i tabele za prilog. Otvori u Chrome-u, označi tabelu, kopiraj u Word.
   - `slika2_lcp.svg` – Slika 2 (u Wordu: Insert > Pictures, SVG ostaje oštar i pri štampi)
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

## 4. Tabela 8 – već poznato za ovaj računar
| Parametar | Vrijednost |
|---|---|
| Računar | AMD Ryzen 7 7435HS (8 jezgara / 16 niti), 24 GB RAM |
| Operativni sistem | Pop!_OS 24.04 LTS (Linux 7.1) |
| Preglednik | Google Chrome 154.0.8037.97 (headless) |
| Alat | Google Lighthouse 12.8.2 (CLI, devtools ograničenje mreže i procesora) |
| Adresa verzije A | https://naucime-nopwa.vercel.app |
| Adresa verzije B | https://www.privatnicasovi.me |

Dopuni sama: model laptopa, tip i brzinu interneta (npr. Wi‑Fi, izmjereno na speedtest.net neposredno prije), datum i sat mjerenja.

## 5. Šta mi šalješ
- `tabele.html` (ili `rezultati.csv`)
- Da/Ne za Tabelu 13 (obje verzije)
- dopunu za Tabelu 8
