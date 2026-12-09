/**
 * Brisanje privatnih podataka iz keša service workera pri odjavi.
 *
 * ngsw-config.json kešira rezervacije i poruke (grupa "api-korisnicki-podaci") da bi aplikacija
 * radila i bez interneta. Ti podaci ne smiju ostati u browseru kad se korisnik odjavi
 * (npr. na dijeljenom računaru), pa ih ovdje brišemo — offline rad za prijavljenog korisnika ostaje.
 *
 * Angular service worker (17.x) imenuje keševe ovako:
 *   ngsw:/:1:data:<ime grupe>:cache       — sami odgovori
 *   ngsw:/:db:1:data:<ime grupe>:lru|age  — pomoćne tabele
 * Brišemo SADRŽAJ tih keševa (a ne same keševe), jer service worker drži otvoren Cache objekat:
 * obrisan keš bi on i dalje čitao do svog restarta, a obrisane stavke odmah nestaju i za njega.
 */

/** Grupa iz ngsw-config.json sa rezervacijama i porukama — briše se cijela. */
const PRIVATNA_GRUPA = 'api-korisnicki-podaci';

/** Javna grupa — iz nje brišemo samo sopstveni profil nastavnika (sadrži njegov email i telefon). */
const JAVNA_GRUPA = 'api-javni-podaci';
const SOPSTVENI_PROFIL = '/api/nastavnici/user/';

export async function obrisiPrivatniKes(): Promise<void> {
  if (typeof caches === 'undefined') return;
  try {
    const imena = await caches.keys();
    await Promise.all(
      imena.map(async (ime) => {
        if (ime.includes(`:${PRIVATNA_GRUPA}:`)) {
          await isprazni(ime, () => true);
        } else if (ime.includes(`:${JAVNA_GRUPA}:`)) {
          // U tabelama (lru/age) ključ je sam URL, u kešu odgovora je zahtjev sa tim URL-om
          await isprazni(ime, (url) => url.includes(SOPSTVENI_PROFIL));
        }
      }),
    );
  } catch {
    // Keš nije dostupan (npr. privatni prozor ili blokirani podaci sajta) — nema šta da se briše
  }
}

async function isprazni(ime: string, brisi: (url: string) => boolean): Promise<void> {
  const cache = await caches.open(ime);
  const zahtjevi = await cache.keys();
  await Promise.all(
    zahtjevi.filter((z) => brisi(z.url)).map((z) => cache.delete(z)),
  );
}
