import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, catchError, map, of, tap } from 'rxjs';
import { API_BASE_URL } from '../config/api.config';

export type ObavjestenjePublika = 'svi' | 'nastavnik' | 'ucenik';

export interface Obavjestenje {
  id: number;
  naslov: string;
  sadrzaj: string;
  link?: string | null;
  linkTekst?: string | null;
  datum: string;
  novo: boolean;
  /** Lično obavještenje (rezervacija), a ne objava admina */
  licno: boolean;
}

export interface AdminObavjestenje extends Omit<Obavjestenje, 'novo' | 'licno'> {
  publika: ObavjestenjePublika;
  saljePush: boolean;
  saljeEmail: boolean;
  brojPrimalaca: number;
  pushPoslato: number;
  emailPoslato: number;
  slanjeZavrseno: boolean;
  /** Backend je restartovan usred slanja (npr. deploy) — dio primalaca nije dobio push/email */
  prekinuto?: boolean;
}

export interface NovoObavjestenje {
  naslov: string;
  sadrzaj: string;
  link?: string;
  linkTekst?: string;
  publika: ObavjestenjePublika;
  push: boolean;
  email: boolean;
}

export interface Primaoci {
  ukupno: number;
  saPushom: number;
  /** Bez onih koji su se odjavili od emailova sa novostima */
  saEmailom: number;
  maxEmailova: number;
}

/** Obavještenja koja admin šalje grupama korisnika (novosti u aplikaciji i slično). */
@Injectable({ providedIn: 'root' })
export class ObavjestenjaService {
  private readonly apiUrl = API_BASE_URL;

  /** Broj nepročitanih obavještenja (zvonce u meniju, oznaka na "Profil"). */
  readonly neprocitano$ = new BehaviorSubject<number>(0);

  constructor(private http: HttpClient) {}

  getMoja(): Observable<Obavjestenje[]> {
    return this.http
      .get<{ neprocitano: number; stavke: Obavjestenje[] }>(`${this.apiUrl}/obavjestenja`)
      .pipe(
        tap((r) => this.neprocitano$.next(r.neprocitano)),
        map((r) => r.stavke),
      );
  }

  osvjeziBroj(): void {
    this.http
      .get<{ neprocitano: number }>(`${this.apiUrl}/obavjestenja/broj`)
      .pipe(catchError(() => of(null)))
      .subscribe((r) => {
        if (r) this.neprocitano$.next(r.neprocitano);
      });
  }

  /**
   * Stranica "Obavještenja" označava sve kao pročitano; "Termini" samo obavještenja
   * o rezervacijama (objave admina ostaju nove), pa se broj tada ponovo čita sa servera.
   */
  oznaciProcitano(samoTermini = false): void {
    if (!samoTermini) this.neprocitano$.next(0);
    this.http
      .post(`${this.apiUrl}/obavjestenja/procitano`, {}, {
        params: samoTermini ? { samoTermini: 'true' } : {},
      })
      .pipe(catchError(() => of(null)))
      .subscribe(() => {
        if (samoTermini) this.osvjeziBroj();
      });
  }

  /** Prekidač "Email novosti" u podešavanjima profila. */
  getEmailNovosti(): Observable<boolean> {
    return this.http
      .get<{ prima: boolean }>(`${this.apiUrl}/obavjestenja/email-novosti`)
      .pipe(map((r) => r.prima));
  }

  setEmailNovosti(prima: boolean): Observable<void> {
    return this.http.put<void>(`${this.apiUrl}/obavjestenja/email-novosti`, { prima });
  }

  // ── admin ──

  adminLista(): Observable<AdminObavjestenje[]> {
    return this.http.get<AdminObavjestenje[]>(`${this.apiUrl}/admin/obavjestenja`);
  }

  adminPrimaoci(publika: ObavjestenjePublika): Observable<Primaoci> {
    return this.http.get<Primaoci>(`${this.apiUrl}/admin/obavjestenja/primaoci`, {
      params: { publika },
    });
  }

  adminPosalji(o: NovoObavjestenje): Observable<AdminObavjestenje> {
    return this.http.post<AdminObavjestenje>(`${this.apiUrl}/admin/obavjestenja`, o);
  }

  adminObrisi(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/admin/obavjestenja/${id}`);
  }
}
