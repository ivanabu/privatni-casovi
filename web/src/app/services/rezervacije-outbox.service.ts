import { Injectable } from '@angular/core';
import { Subject, firstValueFrom } from 'rxjs';
import { Rezervacija, jePrivremenaGreska } from '../models/models';
import { DataService } from './data.service';

/** Ključ u localStorage; AuthService ga briše pri odjavi. */
export const REZERVACIJE_OUTBOX_KEY = 'rezervacije_outbox';

type NovaRezervacija = Omit<Rezervacija, 'id'>;

interface OutboxStavka extends Omit<NovaRezervacija, 'datum'> {
  tempId: string;
  datum: string;
}

/**
 * Rezervacije napravljene bez interneta čuvaju se u localStorage i šalju se same
 * kad se veza vrati. Server i tada provjerava da li je termin slobodan: ako je u
 * međuvremenu zauzet, rezervacija se odbija i korisnik dobija obavještenje.
 */
@Injectable({ providedIn: 'root' })
export class RezervacijeOutboxService {
  private readonly key = REZERVACIJE_OUTBOX_KEY;
  private slanjeUToku = false;
  private ponovniPokusaj: ReturnType<typeof setTimeout> | null = null;

  /** Rezervacija iz reda je primljena na serveru. */
  readonly poslata$ = new Subject<{ tempId: string; rezervacija: Rezervacija }>();
  /** Server je odbio rezervaciju (npr. termin zauzet) — više se ne pokušava. */
  readonly odbijena$ = new Subject<{ stavka: Rezervacija; greska: unknown }>();
  /** Red se promijenio (dodato, poslato, odbijeno ili uklonjeno). */
  readonly promjena$ = new Subject<void>();

  constructor(private data: DataService) {}

  dodaj(r: NovaRezervacija): Rezervacija {
    const stavka: OutboxStavka = {
      ...r,
      datum: new Date(r.datum).toISOString(),
      tempId: `tmp_rez_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    };
    this.sacuvaj([...this.procitaj(), stavka]);
    this.promjena$.next();
    return this.uRezervaciju(stavka);
  }

  /** Rezervacije na čekanju za učenika, da se prikažu u "Termini". */
  zaUcenika(ucenikId: string): Rezervacija[] {
    return this.procitaj()
      .filter((s) => s.ucenikId === ucenikId)
      .map((s) => this.uRezervaciju(s));
  }

  /** Korisnik je odustao prije nego što se veza vratila. */
  ukloni(tempId: string): void {
    this.sacuvaj(this.procitaj().filter((s) => s.tempId !== tempId));
    this.promjena$.next();
  }

  /** Šalje rezervacije na čekanju redom kojim su napravljene. */
  async posalji(): Promise<void> {
    if (this.slanjeUToku || !navigator.onLine) return;
    this.slanjeUToku = true;
    try {
      for (const stavka of this.procitaj()) {
        const { tempId, ...podaci } = stavka;
        // Korisnik je mogao ukloniti rezervaciju sa čekanja dok su prethodne slane
        if (!this.procitaj().some((s) => s.tempId === tempId)) continue;
        try {
          const rezervacija = await firstValueFrom(
            this.data.createRezervacija({ ...podaci, datum: new Date(podaci.datum) }),
          );
          this.ukloni(tempId);
          this.poslata$.next({ tempId, rezervacija });
        } catch (greska) {
          // Nema mreže, previše zahtjeva, istekla prijava ili server ne radi: ostatak čeka sljedeći pokušaj
          if (jePrivremenaGreska(greska)) {
            this.ponoviKasnije();
            return;
          }
          // "Termin zauzet" može značiti da je server primio raniji pokušaj, a odgovor
          // se izgubio kad je mreža pala — tada je rezervacija zapravo uspjela
          const vecPostoji =
            (greska as { status?: number })?.status === 409
              ? await this.pronadjiNaServeru(stavka)
              : undefined;
          this.ukloni(tempId);
          if (vecPostoji) this.poslata$.next({ tempId, rezervacija: vecPostoji });
          else this.odbijena$.next({ stavka: this.uRezervaciju(stavka), greska });
        }
      }
    } finally {
      this.slanjeUToku = false;
    }
  }

  /** Npr. poslije 429 ili pada servera: novi pokušaj za minut, i bez događaja "online". */
  private ponoviKasnije(): void {
    if (this.ponovniPokusaj) return;
    this.ponovniPokusaj = setTimeout(() => {
      this.ponovniPokusaj = null;
      this.posalji().catch(() => undefined);
    }, 60_000);
  }

  private async pronadjiNaServeru(s: OutboxStavka): Promise<Rezervacija | undefined> {
    const dan = (d: Date | string) => new Date(d).toDateString();
    try {
      const moje = await firstValueFrom(this.data.getRezervacije(s.ucenikId, 'ucenik'));
      return moje.find(
        (r) =>
          r.nastavnikId === s.nastavnikId &&
          r.vrijeme === s.vrijeme &&
          dan(r.datum) === dan(s.datum) &&
          r.status !== 'otkazano',
      );
    } catch {
      return undefined;
    }
  }

  private uRezervaciju(s: OutboxStavka): Rezervacija {
    const { tempId, ...podaci } = s;
    return { ...podaci, id: tempId, datum: new Date(s.datum), naCekanju: true };
  }

  private procitaj(): OutboxStavka[] {
    try {
      const raw = localStorage.getItem(this.key);
      const lista = raw ? JSON.parse(raw) : [];
      return Array.isArray(lista) ? lista : [];
    } catch {
      return [];
    }
  }

  private sacuvaj(lista: OutboxStavka[]): void {
    try {
      if (lista.length) localStorage.setItem(this.key, JSON.stringify(lista));
      else localStorage.removeItem(this.key);
    } catch {
      /* localStorage pun ili nedostupan */
    }
  }
}
