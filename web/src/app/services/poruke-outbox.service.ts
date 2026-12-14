import { Injectable } from '@angular/core';
import { Subject, firstValueFrom } from 'rxjs';
import { Poruka, jePrivremenaGreska } from '../models/models';
import { DataService } from './data.service';
import {
  OutboxPoruka,
  SYNC_TAG_PORUKE,
  offlineDb,
} from '../utils/offline-db';

/** Stari ključ iz localStorage (prije prelaska na IndexedDB) — sadržaj se prenosi i briše. */
const STARI_KLJUC = 'poruke_outbox';

/**
 * Poruke napisane bez interneta čuvaju se u IndexedDB i šalju se same kad se veza vrati:
 *  - u Chrome-u (Android i desktop) preko Background Sync — service worker (src/sw.js)
 *    ih šalje i kad je aplikacija zatvorena, ako je pristupni token još važeći;
 *  - u svim preglednicima, uključujući Safari na iOS-u, aplikacija ih šalje na događaj
 *    "online" ili pri sljedećem otvaranju.
 * Svaku poruku iz reda jedna strana "preuzme" u transakciji, pa se ne šalje dva puta.
 */
@Injectable({ providedIn: 'root' })
export class PorukeOutboxService {
  private slanjeUToku = false;
  private ponovniPokusaj: ReturnType<typeof setTimeout> | null = null;

  /** Poruka iz reda je poslata: zamijeni privremenu (tempId) pravom. */
  readonly poslata$ = new Subject<{ tempId: string; poruka: Poruka }>();
  /** Server je odbio poruku (npr. predugačka) — više se ne pokušava. */
  readonly odbijena$ = new Subject<{ tempId: string; greska: unknown }>();

  constructor(private data: DataService) {
    this.prenesiIzLocalStorage();
    this.slusajServiceWorker();
  }

  /** Vraća poruku za prikaz odmah; čuvanje i prijava za Background Sync idu u pozadini. */
  dodaj(p: Pick<Poruka, 'posiljalacId' | 'primalacId' | 'tekst'>): Poruka {
    const tempId = `tmp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const datum = new Date().toISOString();
    this.sacuvaj({ tempId, datum, ...p }).catch(() => undefined);
    return this.uPoruku({
      tempId,
      datum,
      posiljalacBackendId: null,
      primalacBackendId: null,
      ...p,
    });
  }

  /** Poruke na čekanju za jedan razgovor, da se prikažu u chatu. */
  async zaRazgovor(posiljalacId: string, primalacId: string): Promise<Poruka[]> {
    const sve = await offlineDb.svePoruke().catch(() => []);
    return sve
      .filter((s) => s.posiljalacId === posiljalacId && s.primalacId === primalacId)
      .sort((a, b) => a.datum.localeCompare(b.datum))
      .map((s) => this.uPoruku(s));
  }

  /** Šalje poruke na čekanju redom kojim su napisane. Red sadrži samo poruke prijavljenog naloga. */
  async posalji(): Promise<void> {
    if (this.slanjeUToku || !navigator.onLine) return;
    this.slanjeUToku = true;
    try {
      const red = (await offlineDb.svePoruke()).sort((a, b) =>
        a.datum.localeCompare(b.datum),
      );
      for (const s of red) {
        const stavka = await offlineDb.preuzmiPoruku(s.tempId);
        if (!stavka) continue; // već je poslao service worker
        try {
          const poruka = await firstValueFrom(
            this.data.sendPoruka(
              {
                posiljalacId: stavka.posiljalacId,
                primalacId: stavka.primalacId,
                tekst: stavka.tekst,
              },
              stavka.tempId,
            ),
          );
          this.poslata$.next({ tempId: stavka.tempId, poruka });
        } catch (greska) {
          if (jePrivremenaGreska(greska)) {
            // Nema mreže, previše zahtjeva, istekla prijava ili server ne radi:
            // poruka (i ostatak reda) čeka sljedeći pokušaj
            await offlineDb.dodajPoruku(stavka);
            this.ponoviKasnije();
            return;
          }
          this.odbijena$.next({ tempId: stavka.tempId, greska });
        }
      }
    } catch {
      /* IndexedDB nedostupan */
    } finally {
      this.slanjeUToku = false;
    }
  }

  private async sacuvaj(
    p: Pick<OutboxPoruka, 'tempId' | 'datum' | 'posiljalacId' | 'primalacId' | 'tekst'>,
  ): Promise<void> {
    // Service worker ne zna da preslika javne ID-jeve (n5 -> korisnik), pa ih rješavamo ovdje
    const [posiljalacBackendId, primalacBackendId] = await Promise.all([
      firstValueFrom(this.data.resolveBackendUserId(p.posiljalacId)).catch(() => null),
      firstValueFrom(this.data.resolveBackendUserId(p.primalacId)).catch(() => null),
    ]);
    await offlineDb.dodajPoruku({ ...p, posiljalacBackendId, primalacBackendId });
    await this.prijaviSync();
    // Veza se mogla vratiti dok se poruka upisivala (događaj "online" je tada već prošao)
    if (navigator.onLine) await this.posalji();
  }

  /** Npr. poslije 429 ili pada servera: novi pokušaj za minut, i bez događaja "online". */
  private ponoviKasnije(): void {
    if (this.ponovniPokusaj) return;
    this.ponovniPokusaj = setTimeout(() => {
      this.ponovniPokusaj = null;
      this.posalji().catch(() => undefined);
    }, 60_000);
  }

  /** Chrome tada pokreće "sync" u service workeru čim se veza vrati, i kad je aplikacija zatvorena. */
  private async prijaviSync(): Promise<void> {
    try {
      // getRegistration, a ne "ready": "ready" nikad ne završi kad service worker nije registrovan
      // (verzija bez PWA), pa se poruka poslije upisa ne bi ni pokušala poslati
      const reg = (await navigator.serviceWorker?.getRegistration()) as
        | (ServiceWorkerRegistration & { sync?: { register(tag: string): Promise<void> } })
        | undefined;
      await reg?.sync?.register(SYNC_TAG_PORUKE);
    } catch {
      /* Background Sync nije podržan (Safari, Firefox): šalje aplikacija */
    }
  }

  /** Service worker javlja ishod poruka koje je poslao u pozadini. */
  private slusajServiceWorker(): void {
    navigator.serviceWorker?.addEventListener('message', (event: MessageEvent) => {
      const d = event.data;
      if (d?.type === 'PORUKA_POSLATA') {
        const s = d.stavka as OutboxPoruka;
        this.poslata$.next({
          tempId: s.tempId,
          poruka: {
            id: `p_${d.poruka.id}`,
            posiljalacId: s.posiljalacId,
            primalacId: s.primalacId,
            tekst: d.poruka.tekst,
            datum: new Date(d.poruka.datum),
            procitana: !!d.poruka.procitana,
          },
        });
      } else if (d?.type === 'PORUKA_ODBIJENA') {
        this.odbijena$.next({
          tempId: d.stavka.tempId,
          greska: { status: d.status, error: d.greska },
        });
      }
    });
  }

  private async prenesiIzLocalStorage(): Promise<void> {
    try {
      const raw = localStorage.getItem(STARI_KLJUC);
      if (!raw) return;
      const lista = JSON.parse(raw);
      localStorage.removeItem(STARI_KLJUC);
      if (!Array.isArray(lista)) return;
      for (const s of lista) await this.sacuvaj(s);
    } catch {
      /* nema šta da se prenese */
    }
  }

  private uPoruku(s: OutboxPoruka): Poruka {
    return {
      id: s.tempId,
      posiljalacId: s.posiljalacId,
      primalacId: s.primalacId,
      tekst: s.tekst,
      datum: new Date(s.datum),
      procitana: false,
      naCekanju: true,
    };
  }
}
