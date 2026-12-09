/**
 * IndexedDB baza koju dijele aplikacija i service worker (src/sw.js).
 * localStorage nije dostupan u service workeru, pa se ovdje čuvaju poruke napisane
 * bez interneta i podaci koji su service workeru potrebni da ih pošalje (Background Sync).
 *
 * Šema mora ostati ista kao u src/sw.js.
 */
export const OFFLINE_DB = 'naucime-offline';
const VERZIJA = 1;
export const STORE_PORUKE = 'poruke';
const STORE_KV = 'kv';

/** Oznaka za Background Sync (ista u src/sw.js). */
export const SYNC_TAG_PORUKE = 'posalji-poruke';

export interface OutboxPoruka {
  tempId: string;
  /** Javni ID-jevi iz aplikacije (u12, n5) */
  posiljalacId: string;
  primalacId: string;
  /** ID-jevi korisnika na serveru — bez njih service worker ne može da pošalje poruku */
  posiljalacBackendId: number | null;
  primalacBackendId: number | null;
  tekst: string;
  datum: string;
}

let baza: Promise<IDBDatabase> | null = null;

function otvori(): Promise<IDBDatabase> {
  if (!baza) {
    baza = new Promise((resolve, reject) => {
      const req = indexedDB.open(OFFLINE_DB, VERZIJA);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_PORUKE)) {
          db.createObjectStore(STORE_PORUKE, { keyPath: 'tempId' });
        }
        if (!db.objectStoreNames.contains(STORE_KV)) db.createObjectStore(STORE_KV);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => {
        baza = null;
        reject(req.error);
      };
    });
  }
  return baza;
}

async function tx<T>(
  store: string,
  mode: IDBTransactionMode,
  rad: (s: IDBObjectStore) => IDBRequest<T> | void,
): Promise<T | undefined> {
  const db = await otvori();
  return new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const req = rad(t.objectStore(store));
    t.oncomplete = () => resolve(req ? req.result : undefined);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}

export const offlineDb = {
  kvPostavi: (kljuc: string, vrijednost: unknown) =>
    tx(STORE_KV, 'readwrite', (s) => s.put(vrijednost, kljuc)),

  kvObrisi: (kljuc: string) => tx(STORE_KV, 'readwrite', (s) => s.delete(kljuc)),

  dodajPoruku: (p: OutboxPoruka) =>
    tx(STORE_PORUKE, 'readwrite', (s) => s.put(p)),

  svePoruke: async (): Promise<OutboxPoruka[]> =>
    ((await tx(STORE_PORUKE, 'readonly', (s) => s.getAll())) as OutboxPoruka[]) ?? [],

  /**
   * Uzima poruku iz reda u jednoj transakciji (čitanje + brisanje). Ako je u međuvremenu
   * preuzme service worker, ovdje se dobija undefined — tako se poruka ne šalje dva puta.
   */
  preuzmiPoruku: async (tempId: string): Promise<OutboxPoruka | undefined> => {
    const db = await otvori();
    return new Promise((resolve, reject) => {
      const t = db.transaction(STORE_PORUKE, 'readwrite');
      const s = t.objectStore(STORE_PORUKE);
      let nadjena: OutboxPoruka | undefined;
      const get = s.get(tempId);
      get.onsuccess = () => {
        nadjena = get.result;
        if (nadjena) s.delete(tempId);
      };
      t.oncomplete = () => resolve(nadjena);
      t.onerror = () => reject(t.error);
    });
  },

  obrisiSve: async () => {
    await tx(STORE_PORUKE, 'readwrite', (s) => s.clear());
    await tx(STORE_KV, 'readwrite', (s) => s.clear());
  },
};
