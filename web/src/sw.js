/*
 * Service worker aplikacije: Angular service worker (keširanje, ažuriranja, push)
 * + Background Sync za poruke napisane bez interneta.
 *
 * Chrome pokreće događaj "sync" čim se veza vrati, i kad je aplikacija zatvorena.
 * Safari i Firefox ne podržavaju Background Sync; tamo poruke šalje sama aplikacija
 * (PorukeOutboxService) kad se veza vrati ili pri sljedećem otvaranju.
 *
 * Baza i oznaka moraju odgovarati src/app/utils/offline-db.ts.
 */
importScripts('./ngsw-worker.js');

const OFFLINE_DB = 'naucime-offline';
const STORE_PORUKE = 'poruke';
const STORE_KV = 'kv';
const SYNC_TAG_PORUKE = 'posalji-poruke';

// Broj na ikonici aplikacije i kad je aplikacija zatvorena. Notifikaciju i dalje
// prikazuje Angular service worker; backend u push šalje broj nepročitanih poruka.
self.addEventListener('push', (event) => {
  let broj;
  try {
    broj = event.data?.json()?.notification?.data?.brojNeprocitanih;
  } catch {
    return;
  }
  if (typeof broj !== 'number' || !self.navigator.setAppBadge) return;
  event.waitUntil(
    (broj > 0 ? self.navigator.setAppBadge(broj) : self.navigator.clearAppBadge()).catch(() => {}),
  );
});

self.addEventListener('sync', (event) => {
  if (event.tag === SYNC_TAG_PORUKE) event.waitUntil(posaljiPoruke());
});

function otvoriBazu() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(OFFLINE_DB, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_PORUKE)) {
        db.createObjectStore(STORE_PORUKE, { keyPath: 'tempId' });
      }
      if (!db.objectStoreNames.contains(STORE_KV)) db.createObjectStore(STORE_KV);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function zahtjev(db, store, mode, rad) {
  return new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const req = rad(t.objectStore(store));
    t.oncomplete = () => resolve(req ? req.result : undefined);
    t.onerror = () => reject(t.error);
  });
}

/** Čitanje + brisanje u jednoj transakciji, da poruku ne pošalju i aplikacija i service worker. */
function preuzmi(db, tempId) {
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE_PORUKE, 'readwrite');
    const s = t.objectStore(STORE_PORUKE);
    let nadjena;
    const get = s.get(tempId);
    get.onsuccess = () => {
      nadjena = get.result;
      if (nadjena) s.delete(tempId);
    };
    t.oncomplete = () => resolve(nadjena);
    t.onerror = () => reject(t.error);
  });
}

async function javiAplikaciji(poruka) {
  const prozori = await self.clients.matchAll({ includeUncontrolled: true, type: 'window' });
  prozori.forEach((p) => p.postMessage(poruka));
  return prozori.length;
}

async function posaljiPoruke() {
  const db = await otvoriBazu();
  const token = await zahtjev(db, STORE_KV, 'readonly', (s) => s.get('token'));
  const apiBaseUrl = await zahtjev(db, STORE_KV, 'readonly', (s) => s.get('apiBaseUrl'));
  if (!token || !apiBaseUrl) return; // nije prijavljen: poruke šalje aplikacija

  const red = (await zahtjev(db, STORE_PORUKE, 'readonly', (s) => s.getAll())) || [];
  red.sort((a, b) => a.datum.localeCompare(b.datum));

  for (const s of red) {
    // Bez ID-jeva sa servera (npr. nepoznat nastavnik offline) šalje aplikacija
    if (!s.posiljalacBackendId || !s.primalacBackendId) continue;
    const stavka = await preuzmi(db, s.tempId);
    if (!stavka) continue; // već je poslala aplikacija

    let odgovor;
    try {
      odgovor = await fetch(new URL(apiBaseUrl + '/poruke', self.location.origin).href, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify({
          posiljalacId: stavka.posiljalacBackendId,
          primalacId: stavka.primalacBackendId,
          tekst: stavka.tekst,
          datum: new Date(),
          procitana: false,
          // Isti ID kao kad šalje aplikacija: server ponovljeno slanje ne pretvara u duplikat
          klijentId: stavka.tempId,
        }),
      });
    } catch (greska) {
      // Mreža opet pala: vraćamo poruku, a odbijeno obećanje tjera Chrome da pokuša kasnije
      await zahtjev(db, STORE_PORUKE, 'readwrite', (st) => st.put(stavka));
      throw greska;
    }

    if (odgovor.ok) {
      const poruka = await odgovor.json();
      await javiAplikaciji({ type: 'PORUKA_POSLATA', stavka, poruka });
      continue;
    }
    if (odgovor.status === 401 || odgovor.status === 403) {
      // Token je istekao (traje 15 min) — osvježava ga samo aplikacija, pa njoj ostavljamo slanje
      await zahtjev(db, STORE_PORUKE, 'readwrite', (st) => st.put(stavka));
      return;
    }
    if (odgovor.status >= 500 || odgovor.status === 429 || odgovor.status === 408) {
      // Server privremeno ne radi ili je limit poruka po minuti potrošen:
      // odbijeno obećanje tjera Chrome da sync ponovi kasnije
      await zahtjev(db, STORE_PORUKE, 'readwrite', (st) => st.put(stavka));
      throw new Error('Privremena greška servera: ' + odgovor.status);
    }

    // Server je odbio poruku (npr. predugačka): ne pokušava se ponovo
    let greska = null;
    try {
      greska = await odgovor.json();
    } catch {
      /* tijelo nije JSON */
    }
    const otvoreno = await javiAplikaciji({
      type: 'PORUKA_ODBIJENA',
      stavka,
      status: odgovor.status,
      greska,
    });
    if (!otvoreno) {
      await self.registration.showNotification('Poruka nije poslata', {
        body: '„' + stavka.tekst.slice(0, 60) + '“ — server je odbio poruku.',
        icon: '/assets/icons/icon-192x192.png',
      });
    }
  }
}
