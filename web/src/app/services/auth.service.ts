import { Injectable } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import {
  BehaviorSubject,
  Observable,
  firstValueFrom,
  of,
  throwError,
  timer,
} from 'rxjs';
import {
  catchError,
  finalize,
  map,
  retry,
  shareReplay,
  switchMap,
  tap,
} from 'rxjs/operators';
import {
  User,
  Nastavnik,
  Ucenik,
  jeGreskaMreze,
  razdvojiPredmete,
  spojiPredmete,
} from '../models/models';
import { API_BASE_URL } from '../config/api.config';
import { ChatNotificationService } from './chat-notification.service';
import { obrisiPrivatniKes } from '../utils/privatni-kes';
import { offlineDb } from '../utils/offline-db';
import { REZERVACIJE_OUTBOX_KEY } from './rezervacije-outbox.service';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private readonly apiUrl = API_BASE_URL;
  private readonly tokenKey = 'auth_token';
  private readonly refreshTokenKey = 'refresh_token';
  private currentUserSubject = new BehaviorSubject<User | null>(null);
  public currentUser$ = this.currentUserSubject.asObservable();
  /** Refresh koji je u toku — paralelni 401 odgovori čekaju isti, umjesto da šalju svoj */
  private refreshInFlight$: Observable<void> | null = null;

  constructor(
    private http: HttpClient,
    private chatNotification: ChatNotificationService,
  ) {
    const savedUser = this.readSavedUser();
    this.tokenZaServiceWorker(this.getToken());

    // Drugi tab je odjavio ili prijavio drugi nalog: ovaj tab bi inače i dalje prikazivao
    // starog korisnika, a slao zahtjeve sa tokenom novog (npr. pregazio tuđi profil).
    // Ponovno učitavanje usklađuje tab sa stvarnom sesijom.
    window.addEventListener('storage', (e) => {
      if (e.key === this.refreshTokenKey || e.key === 'currentUser' || e.key === null) {
        const prije = this.currentUser?.id ?? null;
        const sada = this.readSavedUser()?.id ?? null;
        if (prije !== sada) window.location.reload();
      }
    });
    if (savedUser && this.isTokenValid()) {
      // Load cached data immediately for fast render, then refresh from server
      // to avoid stale data after deployments or schema changes
      this.currentUserSubject.next(savedUser);
      this.refreshCurrentUser().subscribe();
    } else if (this.getRefreshToken()) {
      // Access token je istekao, ali refresh token postoji. Korisnika prikazujemo odmah,
      // da guard ne pošalje na /login pri osvježavanju stranice, a sesiju obnavljamo u pozadini.
      if (savedUser) this.currentUserSubject.next(savedUser);
      this.refreshAccessToken()
        .pipe(switchMap(() => this.refreshCurrentUser()))
        .subscribe({ error: () => undefined });
    } else {
      this.clearSession();
    }
  }

  get currentUser(): User | null {
    return this.currentUserSubject.value;
  }

  get isLoggedIn(): boolean {
    return (
      !!this.currentUser && (!!this.getToken() || !!this.getRefreshToken())
    );
  }

  get isNastavnik(): boolean {
    return this.currentUser?.uloga === 'nastavnik';
  }

  get isAdmin(): boolean {
    return this.currentUser?.uloga === 'admin';
  }

  login(email: string, password: string): Observable<User> {
    // Prijava preko postojeće sesije (npr. na drugi nalog): prvo uredno odjavljujemo trenutni nalog,
    // da se tokeni novog naloga ne pomiješaju sa prikazanim podacima starog
    if (this.currentUser || this.getRefreshToken()) this.logout();
    return this.http
      .post<AuthResponse>(`${this.apiUrl}/auth/login`, {
        email,
        password,
      })
      .pipe(
        switchMap((resp) => {
          this.setRefreshToken(resp.refreshToken);
          return this.loadRoleProfile(resp.user, resp.token);
        }),
        tap((user) => this.setSession(user)),
        catchError((err) => {
          // Prijava je možda prošla, ali profil nije učitan — ne ostavljamo polovičnu sesiju
          if (!this.currentUser) this.clearSession();
          const msg = this.normalizeError(err, 'Pogrešan email ili lozinka');
          return throwError(() => new Error(msg));
        }),
      );
  }

  register(data: {
    email: string;
    password: string;
    ime: string;
    prezime: string;
    uloga: 'nastavnik' | 'ucenik';
    telefon?: string;
    grad?: string;
    dioGrada?: string;
    predmeti?: string[];
    instrumenti?: string[];
    nivoi?: Nastavnik['nivoi'];
    cijenaPoNivou?: Partial<Record<Nastavnik['nivoi'][number], number>>;
    priprema?: Nastavnik['priprema'];
    cijenaPoSatu?: number;
    grupniCasovi?: boolean;
    online?: boolean;
    lokacija?: boolean;
    iskustvo?: number;
  }): Observable<User> {
    return this.http
      .post<AuthResponse>(`${this.apiUrl}/auth/register`, {
        email: data.email,
        password: data.password,
        ime: data.ime,
        prezime: data.prezime,
        uloga: data.uloga,
        grad: data.grad,
        dioGrada: data.dioGrada,
        telefon: data.telefon,
      })
      .pipe(
        switchMap((resp) => {
          const createdUser = resp.user;
          this.setRefreshToken(resp.refreshToken);
          // Token mora biti sačuvan prije POST /nastavnici (endpoint sada traži prijavu)
          this.setToken(resp.token);
          if (data.uloga === 'ucenik') {
            return this.loadRoleProfile(createdUser, resp.token);
          }

          return this.http
            .post<ApiNastavnik>(`${this.apiUrl}/nastavnici`, {
              userId: createdUser.id,
              opis: '',
              cijenaPoSatu: data.cijenaPoSatu || 0,
              iskustvo: data.iskustvo ?? 0,
              online: !!data.online,
              lokacija: !!data.lokacija,
              // Backend čuva samo predmete: instrumenti i priprema idu kao predmeti
              predmeti: spojiPredmete(
                data.predmeti,
                data.instrumenti,
                data.priprema,
              ),
              nivoi: (data.nivoi || []).map((n) => {
                const raw = data.cijenaPoNivou?.[n];
                const num = raw != null ? Number(raw) : undefined;
                return {
                  naziv: n,
                  cijena: num && !isNaN(num) && num > 0 ? num : undefined,
                };
              }),
            })
            .pipe(
              // Ponavljamo samo kad odgovor nije ni stigao (mreža) ili je greška servera,
              // ne kad je server odbio podatke (400/403/409)
              retry({
                count: 1,
                delay: (err) =>
                  err instanceof HttpErrorResponse &&
                  (err.status === 0 || err.status >= 500)
                    ? timer(1000)
                    : throwError(() => err),
              }),
              catchError((err) =>
                // 409: profil već postoji — prvi pokušaj je prošao, samo odgovor nije stigao
                err instanceof HttpErrorResponse && err.status === 409
                  ? this.http.get<ApiNastavnik>(
                      `${this.apiUrl}/nastavnici/user/${createdUser.id}`,
                    )
                  : throwError(() => err),
              ),
              map(
                (createdNastavnik) =>
                  ({
                    ...this.mapBackendNastavnik(createdUser, createdNastavnik),
                    telefon: data.telefon,
                    dioGrada: data.dioGrada,
                    predmeti: data.predmeti || [],
                    instrumenti: data.instrumenti || [],
                    nivoi: data.nivoi || [],
                    cijenaPoNivou: data.cijenaPoNivou || {},
                    priprema: data.priprema || [],
                  }) as Nastavnik,
              ),
              catchError(() => {
                // Nalog postoji, ali profil nastavnika nije sačuvan. Ne predstavljamo
                // korisnika kao učenika: pri sljedećoj prijavi se profil kreira (loadRoleProfile).
                this.clearSession();
                return throwError(
                  () =>
                    new Error(
                      'Nalog je napravljen, ali profil nastavnika nije sačuvan. Prijavite se i dopunite profil u Podešavanjima.',
                    ),
                );
              }),
            );
        }),
        tap((newUser) => this.setSession(newUser)),
        catchError((err) => {
          const msg = this.normalizeError(
            err,
            'Došlo je do greške. Pokušajte ponovo.',
          );
          return throwError(() => new Error(msg));
        }),
      );
  }

  logout(): void {
    const refreshToken = this.getRefreshToken();
    const accessToken = this.getToken();
    // Eventualni refresh u toku pripada odjavljenoj sesiji; novi zahtjevi ga ne smiju čekati
    this.refreshInFlight$ = null;
    this.clearSession();
    // Ovaj uređaj više ne treba da prima obavještenja za odjavljeni nalog
    this.chatNotification
      .unsubscribeFromWebPush(accessToken)
      .catch(() => undefined);
    if (refreshToken) {
      this.http
        .post(`${this.apiUrl}/auth/logout`, { refreshToken })
        .subscribe({ error: () => undefined });
    }
  }

  deleteAccount(): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/users/me`).pipe(
      tap(() => {
        this.clearSession();
        // Server briše pretplate zajedno sa nalogom; ovdje gasimo i onu u browseru
        this.chatNotification.unsubscribeFromWebPush(null).catch(() => undefined);
      }),
    );
  }

  refreshAccessToken(): Observable<void> {
    if (this.refreshInFlight$) return this.refreshInFlight$;

    const refreshToken = this.getRefreshToken();
    if (!refreshToken) return throwError(() => new Error('No refresh token'));

    this.refreshInFlight$ = this.http
      .post<{
        token: string;
        refreshToken: string;
      }>(`${this.apiUrl}/auth/refresh`, { refreshToken })
      .pipe(
        tap((resp) => {
          // Upisujemo samo ako je u međuvremenu nije mijenjao neko drugi: korisnik se možda odjavio
          // (sesija se ne smije vratiti) ili se u drugom tabu prijavio drugi nalog (ne smijemo ga pregaziti)
          if (this.getRefreshToken() !== refreshToken) return;
          this.setToken(resp.token);
          this.setRefreshToken(resp.refreshToken);
        }),
        map(() => void 0),
        catchError((err) => {
          // Drugi tab (ili instalirana aplikacija) je u međuvremenu već osvježio sesiju, pa server
          // odbija naš stari refresh token. Tokeni su zajednički (localStorage), pa koristimo njegove.
          const trenutni = this.getRefreshToken();
          if (trenutni && trenutni !== refreshToken) {
            const sacuvani = this.readSavedUser();
            if (sacuvani && sacuvani.id === this.currentUser?.id) return of(void 0);
            // U drugom tabu je prijavljen drugi nalog: ovaj tab prelazi na njega,
            // a zahtjev pokrenut za stari nalog se ne ponavlja
            this.currentUserSubject.next(sacuvani);
            return throwError(() => err);
          }

          // Sesiju brišemo samo kad server odbije refresh token, ne kad nema interneta
          if (
            err instanceof HttpErrorResponse &&
            [400, 401, 403].includes(err.status)
          ) {
            this.clearSession();
            // Sesija je istekla ili opozvana: uređaj više ne smije primati push ovog naloga
            // (npr. pregled poruka na dijeljenom računaru). Bez važećeg tokena gasi se u browseru.
            this.chatNotification.unsubscribeFromWebPush(null).catch(() => undefined);
          }
          return throwError(() => err);
        }),
        finalize(() => {
          this.refreshInFlight$ = null;
        }),
        shareReplay({ bufferSize: 1, refCount: false }),
      );
    return this.refreshInFlight$;
  }

  getRefreshToken(): string | null {
    return localStorage.getItem(this.refreshTokenKey);
  }

  /**
   * Važeći access token; ako je istekao, prvo se osvježi. Za SignalR, čiji zahtjevi ne prolaze kroz
   * HTTP interceptor — inače se live chat poslije 15+ minuta neaktivnosti ne bi ni spojio.
   */
  async getFreshAccessToken(): Promise<string> {
    if (!this.isTokenValid(30_000) && this.getRefreshToken()) {
      try {
        await firstValueFrom(this.refreshAccessToken());
      } catch {
        // Bez interneta ili odbijen refresh: vraćamo šta imamo, SignalR će prijaviti grešku
      }
    }
    return this.getToken() ?? '';
  }

  /**
   * Čuva profil. Greške se prosljeđuju pozivaocu (ranije su se gutale, pa je
   * korisnik vidio "uspješno sačuvano" i kad server nije sačuvao ništa).
   */
  updateProfile(
    updates: Partial<User> & Partial<Nastavnik> & Partial<Ucenik>,
  ): Observable<User> {
    const current = this.currentUser;
    return this.http
      .put<ApiUser>(`${this.apiUrl}/users/me`, {
        ime: updates.ime,
        prezime: updates.prezime,
        telefon: updates.telefon,
        grad: updates.grad,
        dioGrada: updates.dioGrada,
      })
      .pipe(
        switchMap((apiUser): Observable<User> => {
          if (apiUser.uloga === 'admin') {
            return of(this.mapBackendAdmin(apiUser));
          }
          const nastavnikId = current ? this.parseNastavnikId(current.id) : null;
          if (!this.isNastavnik || !nastavnikId) {
            return of(this.mapBackendUcenik(apiUser));
          }

          const trenutni = current as Nastavnik;
          const n = updates as Partial<Nastavnik>;
          const predmeti = n.predmeti ?? trenutni.predmeti ?? [];
          const instrumenti = n.instrumenti ?? trenutni.instrumenti ?? [];
          const priprema = n.priprema ?? trenutni.priprema ?? [];
          const nivoi = n.nivoi ?? trenutni.nivoi ?? [];
          const cijenaPoNivou = n.cijenaPoNivou ?? trenutni.cijenaPoNivou ?? {};
          const dostupnost = n.dostupnost ?? trenutni.dostupnost ?? [];

          return this.http
            .put<ApiNastavnik>(`${this.apiUrl}/nastavnici/${nastavnikId}`, {
              // Polja koja nisu poslata ostaju kakva jesu (ne resetuju se na 0 / false)
              opis: n.opis ?? trenutni.opis ?? '',
              cijenaPoSatu: n.cijenaPoSatu ?? trenutni.cijenaPoSatu ?? 0,
              online: n.online ?? trenutni.online,
              lokacija: n.lokacija ?? trenutni.lokacija,
              iskustvo: n.iskustvo ?? trenutni.iskustvo ?? 0,
              predmeti: spojiPredmete(predmeti, instrumenti, priprema),
              nivoi: nivoi.map((nivo) => {
                const num = Number(cijenaPoNivou[nivo]);
                return {
                  naziv: nivo,
                  cijena: Number.isFinite(num) && num > 0 ? num : undefined,
                };
              }),
              dostupnosti: dostupnost,
            })
            .pipe(
              map(
                (resp) =>
                  ({
                    ...this.mapBackendNastavnik(apiUser, resp),
                    // Odgovor ne mora sadržati relacije — koristimo ono što je sačuvano
                    predmeti,
                    instrumenti,
                    priprema,
                    nivoi,
                    cijenaPoNivou,
                    dostupnost,
                  }) as Nastavnik,
              ),
            );
        }),
        tap((user) => this.setSession(user)),
      );
  }

  async getIdToken(): Promise<string | null> {
    return this.getToken();
  }

  private getToken(): string | null {
    return localStorage.getItem(this.tokenKey);
  }

  private setRefreshToken(token: string) {
    localStorage.setItem(this.refreshTokenKey, token);
  }

  private clearSession(): void {
    localStorage.removeItem(this.tokenKey);
    localStorage.removeItem(this.refreshTokenKey);
    localStorage.removeItem('currentUser');
    // Neposlate offline poruke i rezervacije pripadaju odjavljenom nalogu
    localStorage.removeItem(REZERVACIJE_OUTBOX_KEY);
    // Poruke na čekanju i token za service worker (Background Sync)
    offlineDb.obrisiSve().catch(() => undefined);
    this.currentUserSubject.next(null);
    // Sesija je gotova (odjava, brisanje naloga ili istekla prijava): rezervacije i poruke
    // sačuvane za offline rad ne smiju ostati u browseru za sljedećeg korisnika
    obrisiPrivatniKes();
  }

  private readSavedUser(): User | null {
    try {
      const raw = localStorage.getItem('currentUser');
      return raw ? (JSON.parse(raw) as User) : null;
    } catch {
      return null;
    }
  }

  /** Da li access token postoji i važi još bar `marginMs` milisekundi. */
  private isTokenValid(marginMs = 0): boolean {
    const token = this.getToken();
    if (!token) return false;
    try {
      // JWT koristi base64url (- i _ umjesto + i /, bez =), što atob ne čita direktno
      const base64 = token
        .split('.')[1]
        .replace(/-/g, '+')
        .replace(/_/g, '/');
      const padded = base64.padEnd(
        base64.length + ((4 - (base64.length % 4)) % 4),
        '=',
      );
      const bytes = Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
      const payload = JSON.parse(new TextDecoder().decode(bytes));
      return (
        typeof payload.exp === 'number' &&
        payload.exp * 1000 > Date.now() + marginMs
      );
    } catch {
      return false;
    }
  }

  private setToken(token: string) {
    localStorage.setItem(this.tokenKey, token);
    this.tokenZaServiceWorker(token);
  }

  /**
   * Service worker (src/sw.js) šalje poruke napisane offline i kad je aplikacija zatvorena,
   * a localStorage ne vidi — zato mu pristupni token i adresu API-ja dajemo preko IndexedDB.
   * Refresh token mu namjerno ne dajemo: osvježavanje tokena ostaje samo u aplikaciji.
   */
  private tokenZaServiceWorker(token: string | null) {
    if (!token) return;
    offlineDb.kvPostavi('token', token).catch(() => undefined);
    offlineDb.kvPostavi('apiBaseUrl', this.apiUrl).catch(() => undefined);
  }

  private setSession(user: User) {
    localStorage.setItem('currentUser', JSON.stringify(user));
    this.currentUserSubject.next(user);
  }

  private refreshCurrentUser(): Observable<User | null> {
    return this.http.get<ApiUser>(`${this.apiUrl}/users/me`).pipe(
      switchMap((apiUser) => this.loadRoleProfile(apiUser)),
      tap((user) => this.setSession(user)),
      // Greška (npr. bez interneta) ne mijenja sačuvanog korisnika
      catchError(() => of(null)),
    );
  }

  private loadRoleProfile(apiUser: ApiUser, token?: string): Observable<User> {
    if (token) this.setToken(token);
    if (apiUser.uloga === 'admin') {
      return of(this.mapBackendAdmin(apiUser));
    }
    if (apiUser.uloga === 'nastavnik') {
      return this.http
        .get<ApiNastavnik>(`${this.apiUrl}/nastavnici/user/${apiUser.id}`)
        .pipe(
          catchError((err) => {
            // Nalog nastavnika bez profila (npr. prekinuta registracija): pravimo prazan profil
            if (err instanceof HttpErrorResponse && err.status === 404) {
              return this.createEmptyNastavnikProfile(apiUser.id);
            }
            // Ostale greške (mreža, server) ne smiju nastavnika pretvoriti u učenika
            return throwError(() => err);
          }),
          map((n) => this.mapBackendNastavnik(apiUser, n)),
        );
    }
    return of(this.mapBackendUcenik(apiUser));
  }

  private createEmptyNastavnikProfile(userId: number): Observable<ApiNastavnik> {
    return this.http.post<ApiNastavnik>(`${this.apiUrl}/nastavnici`, {
      userId,
      opis: '',
      cijenaPoSatu: 0,
      iskustvo: 0,
      online: true,
      lokacija: true,
      predmeti: [],
      nivoi: [],
    });
  }

  private parseNastavnikId(id: string): number | null {
    if (!id.startsWith('n')) return null;
    const num = Number(id.slice(1));
    return Number.isFinite(num) ? num : null;
  }

  private mapBackendAdmin(user: ApiUser): User {
    return {
      id: `admin${user.id}`,
      email: user.email,
      ime: user.ime,
      prezime: user.prezime,
      uloga: 'admin',
      avatar: user.avatar || '',
      telefon: user.telefon,
      grad: user.grad,
      dioGrada: user.dioGrada,
      createdAt: new Date(user.createdAt),
    };
  }

  private mapBackendUcenik(user: ApiUser): Ucenik {
    return {
      id: `u${user.id}`,
      email: user.email,
      ime: user.ime,
      prezime: user.prezime,
      uloga: 'ucenik',
      avatar: user.avatar || '',
      telefon: user.telefon,
      grad: user.grad,
      dioGrada: user.dioGrada,
      createdAt: new Date(user.createdAt),
    };
  }

  private mapBackendNastavnik(
    user: ApiUser,
    nastavnik: ApiNastavnik,
  ): Nastavnik {
    const uniqueStrings = (items: (string | undefined | null)[]) =>
      Array.from(new Set(items.filter(Boolean))) as string[];
    // Instrumenti i priprema za ispite su na backendu sačuvani kao predmeti
    const { predmeti, instrumenti, priprema } = razdvojiPredmete(
      uniqueStrings(
        nastavnik.nastavnikPredmeti?.map((np) => np.predmet?.naziv) || [],
      ),
    );
    return {
      id: `n${nastavnik.id}`,
      email: user.email,
      ime: user.ime,
      prezime: user.prezime,
      uloga: 'nastavnik',
      avatar: user.avatar || '',
      telefon: user.telefon,
      grad: user.grad,
      dioGrada: user.dioGrada,
      createdAt: new Date(user.createdAt),
      predmeti,
      instrumenti,
      nivoi: uniqueStrings(
        nastavnik.nastavnikNivoi?.map((nn) => nn.nivoObrazovanja?.naziv) || [],
      ) as Nastavnik['nivoi'],
      cijenaPoNivou: Object.fromEntries(
        (nastavnik.nastavnikNivoi || [])
          .filter((nn) => nn.nivoObrazovanja?.naziv && nn.cijena != null)
          .map((nn) => [nn.nivoObrazovanja!.naziv, Number(nn.cijena)]),
      ) as Partial<Record<Nastavnik['nivoi'][number], number>>,
      priprema,
      opis: nastavnik.opis || '',
      cijenaPoSatu: Number(nastavnik.cijenaPoSatu || 0),
      grupniCasovi: false,
      grupnePonude: [],
      grupniTermini: [],
      iskustvo: nastavnik.iskustvo || 0,
      ocjena: Number(nastavnik.ocjena || 0),
      brojRecenzija: nastavnik.brojRecenzija || 0,
      dostupnost:
        nastavnik.dostupnosti?.map((d) => ({
          dan: d.dan,
          od: d.od,
          do: d.do,
        })) || [],
      online: !!nastavnik.online,
      lokacija: !!nastavnik.lokacija,
      verifikovan: !!nastavnik.verifikovan,
      recenzije: [],
    };
  }

  sendVerificationCode(email: string): Observable<void> {
    return this.http
      .post<void>(`${this.apiUrl}/auth/send-verification`, { email })
      .pipe(
        catchError((err) => {
          const msg = this.normalizeError(err, 'Greška pri slanju koda');
          return throwError(() => new Error(msg));
        }),
      );
  }

  verifyEmailCode(email: string, code: string): Observable<void> {
    return this.http
      .post<void>(`${this.apiUrl}/auth/verify-code`, { email, code })
      .pipe(
        catchError((err) => {
          const msg = this.normalizeError(err, 'Nevažeći ili istekli kod');
          return throwError(() => new Error(msg));
        }),
      );
  }

  private normalizeError(err: any, fallback: string): string {
    if (!err) return fallback;
    // Naša poruka (new Error(...)) — npr. iz registracije nastavnika
    if (err instanceof Error) return err.message || fallback;
    if (jeGreskaMreze(err)) {
      return 'Ne mogu da se povežem sa serverom. Provjerite internet ili adresu servera.';
    }
    const direct = typeof err === 'string' ? err : null;
    if (direct) return direct;
    if (typeof err.error === 'string' && err.error.trim()) return err.error;
    if (err.error?.message && typeof err.error.message === 'string')
      return err.error.message;
    if (err.error?.detail && typeof err.error.detail === 'string')
      return err.error.detail;
    if (err.error?.title && typeof err.error.title === 'string')
      return err.error.title;
    return fallback;
  }
}

interface ApiUser {
  id: number;
  email: string;
  ime: string;
  prezime: string;
  uloga: 'nastavnik' | 'ucenik' | 'admin';
  avatar?: string;
  telefon?: string;
  grad?: string;
  dioGrada?: string;
  createdAt: string;
}

interface AuthResponse {
  token: string;
  refreshToken: string;
  user: ApiUser;
}

interface ApiNastavnikPredmet {
  predmet?: { naziv: string };
}

interface ApiNastavnikNivo {
  nivoObrazovanja?: { naziv: string };
  cijena?: number;
}

interface ApiDostupnost {
  dan: string;
  od: string;
  do: string;
}

interface ApiNastavnik {
  id: number;
  opis: string;
  cijenaPoSatu: number;
  iskustvo: number;
  ocjena: number;
  brojRecenzija: number;
  online: boolean;
  lokacija: boolean;
  verifikovan: boolean;
  nastavnikPredmeti?: ApiNastavnikPredmet[];
  nastavnikNivoi?: ApiNastavnikNivo[];
  dostupnosti?: ApiDostupnost[];
}
