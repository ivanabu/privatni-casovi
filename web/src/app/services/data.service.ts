import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, Subject, of, forkJoin, throwError } from 'rxjs';
import { catchError, map, shareReplay, switchMap, tap } from 'rxjs/operators';
import {
  Nastavnik,
  Recenzija,
  FilterOpcije,
  Rezervacija,
  Poruka,
  Konverzacija,
  jeIstekaoRokZaPotvrdu,
  razdvojiPredmete,
  normalizujTekst,
  cijenaZaNivo,
} from '../models/models';
import { API_BASE_URL } from '../config/api.config';

@Injectable({
  providedIn: 'root',
})
export class DataService {
  private readonly apiUrl = API_BASE_URL;
  private teacherUserMap = new Map<number, string>();
  private nastavniciCache$: Observable<Nastavnik[]> | null = null;
  private nastavniciCacheAt = 0;
  /** Lista nastavnika se osvježava najkasnije na ovoliko (nove ocjene, novi nastavnici). */
  private readonly NASTAVNICI_TTL_MS = 5 * 60_000;
  /** true ako zadnje učitavanje liste nastavnika nije uspjelo (prikaz greške umjesto "nema rezultata"). */
  nastavniciLoadFailed = false;
  private konverzacijeCache = new Map<
    string,
    { data$: Observable<Konverzacija[]>; expiresAt: number }
  >();
  private readonly KONVERZACIJE_TTL_MS = 5000;
  private resolvedUserIdCache = new Map<string, Observable<number | null>>();

  /** Emituje se kad korisnik pročita poruke; AppComponent tada osvježava broj nepročitanih. */
  readonly porukeProcitane$ = new Subject<void>();
  /** Rezervacija napravljena, potvrđena ili otkazana: AppComponent odmah osvježava broj na "Termini". */
  readonly rezervacijeIzmijenjene$ = new Subject<void>();

  constructor(private http: HttpClient) {}

  getNastavnici(): Observable<Nastavnik[]> {
    const istekao = Date.now() - this.nastavniciCacheAt > this.NASTAVNICI_TTL_MS;
    if (!this.nastavniciCache$ || istekao) {
      this.nastavniciCacheAt = Date.now();
      const request$: Observable<Nastavnik[]> = this.http
        .get<ApiNastavnik[]>(`${this.apiUrl}/nastavnici`)
        .pipe(
          map((items) => {
            this.nastavniciLoadFailed = false;
            return items.map((item) => this.mapApiNastavnik(item));
          }),
          catchError(() => {
            // Grešku ne keširamo: sljedeći poziv ponovo pokušava
            this.nastavniciLoadFailed = true;
            if (this.nastavniciCache$ === request$) this.nastavniciCache$ = null;
            return of([] as Nastavnik[]);
          }),
          shareReplay(1),
        );
      this.nastavniciCache$ = request$;
    }
    return this.nastavniciCache$;
  }

  invalidateNastavniciCache(): void {
    this.nastavniciCache$ = null;
  }

  getNastavnikById(id: string): Observable<Nastavnik | undefined> {
    const nastavnikId = this.parsePublicId(id, 'n');
    if (!nastavnikId) return of(undefined);

    return this.http
      .get<ApiNastavnik>(`${this.apiUrl}/nastavnici/${nastavnikId}`)
      .pipe(
        map((item) => this.mapApiNastavnik(item)),
        catchError((err) => {
          if (err?.status === 404) return of(undefined);
          // Offline: profil nije otvaran pa nije u kešu, ali lista nastavnika jeste
          return this.getNastavnici().pipe(
            map((lista) => lista.find((n) => n.id === `n${nastavnikId}`)),
          );
        }),
      );
  }

  filterNastavnici(filter: FilterOpcije): Observable<Nastavnik[]> {
    return this.getNastavnici().pipe(
      map((all) => this.applyTeacherFilter(all, filter)),
    );
  }

  getRezervacije(
    userId: string,
    uloga: 'nastavnik' | 'ucenik',
  ): Observable<Rezervacija[]> {
    const numericId = this.parsePublicId(
      userId,
      uloga === 'nastavnik' ? 'n' : 'u',
    );
    if (!numericId) return of([]);

    const endpoint =
      uloga === 'nastavnik'
        ? `${this.apiUrl}/rezervacije/nastavnik/${numericId}`
        : `${this.apiUrl}/rezervacije/ucenik/${numericId}`;

    return this.http.get<ApiRezervacija[]>(endpoint).pipe(
      map((items) => items.map((item) => this.mapApiRezervacija(item))),
      catchError(() => of([])),
    );
  }

  createRezervacija(rez: Omit<Rezervacija, 'id'>): Observable<Rezervacija> {
    const nastavnikId = this.parsePublicId(rez.nastavnikId, 'n');
    const ucenikId = this.parsePublicId(rez.ucenikId, 'u');
    if (!nastavnikId || !ucenikId) {
      return throwError(() => new Error('Nevažeći ID nastavnika ili učenika.'));
    }

    return this.http
      .post<ApiRezervacija>(`${this.apiUrl}/rezervacije`, {
        nastavnikId,
        ucenikId,
        predmet: rez.predmet,
        datum: rez.datum,
        vrijeme: rez.vrijeme,
        trajanje: rez.trajanje,
        status: rez.status,
        cijena: rez.cijena,
        napomena: rez.napomena,
        online: !!rez.online,
      })
      .pipe(
        map((item) => this.mapApiRezervacija(item)),
        tap(() => this.rezervacijeIzmijenjene$.next()),
      );
  }

  /** Nastavnik upisuje (ili briše, kad je link null) link za online čas; server provjerava adresu. */
  postaviLinkZaCas(id: string, link: string | null): Observable<Rezervacija> {
    const rezId = this.parsePublicId(id, 'rez_');
    if (!rezId) return throwError(() => new Error('Nevažeći ID rezervacije.'));

    return this.http
      .put<ApiRezervacija>(`${this.apiUrl}/rezervacije/${rezId}/link`, { link })
      .pipe(
        map((item) => this.mapApiRezervacija(item)),
        tap(() => this.rezervacijeIzmijenjene$.next()),
      );
  }

  updateRezervacija(
    id: string,
    status: Rezervacija['status'],
  ): Observable<Rezervacija | undefined> {
    const rezId = this.parsePublicId(id, 'rez_');
    if (!rezId) return throwError(() => new Error('Nevažeći ID rezervacije.'));

    return this.http
      .patch<ApiRezervacija>(
        `${this.apiUrl}/rezervacije/${rezId}/status`,
        JSON.stringify(status),
        { headers: { 'Content-Type': 'application/json' } },
      )
      .pipe(
        map((item) => this.mapApiRezervacija(item)),
        tap(() => this.rezervacijeIzmijenjene$.next()),
      );
  }

  getKonverzacije(userId: string): Observable<Konverzacija[]> {
    const now = Date.now();
    const cached = this.konverzacijeCache.get(userId);
    if (cached && cached.expiresAt > now) {
      return cached.data$;
    }

    const data$ = this.resolveBackendUserId(userId).pipe(
      switchMap((realUserId) => {
        if (!realUserId) return of([]);
        return this.http
          .get<ApiPoruka[]>(`${this.apiUrl}/poruke/user/${realUserId}`)
          .pipe(
            switchMap((messages) =>
              this.getNastavnici().pipe(
                map((nastavnici) =>
                  this.buildKonverzacijeFromApi(
                    messages,
                    realUserId,
                    nastavnici,
                  ),
                ),
              ),
            ),
            catchError(() => of([])),
          );
      }),
      shareReplay(1),
    );

    this.konverzacijeCache.set(userId, {
      data$,
      expiresAt: now + this.KONVERZACIJE_TTL_MS,
    });
    return data$;
  }

  invalidateKonverzacijeCache(): void {
    this.konverzacijeCache.clear();
  }

  getPoruke(userId: string, kontaktId: string): Observable<Poruka[]> {
    return forkJoin({
      user1: this.resolveBackendUserId(userId),
      user2: this.resolveBackendUserId(kontaktId),
    }).pipe(
      switchMap(({ user1, user2 }) => {
        if (!user1 || !user2) return of([]);
        // Offline: ako ova konverzacija nije u kešu service workera, poruke
        // izvodimo iz liste svih korisnikovih poruka (keširana uz listu konverzacija)
        const izSvihPoruka$ = this.http
          .get<ApiPoruka[]>(`${this.apiUrl}/poruke/user/${user1}`)
          .pipe(
            map((items) =>
              items.filter(
                (m) =>
                  (m.posiljalacId === user1 && m.primalacId === user2) ||
                  (m.posiljalacId === user2 && m.primalacId === user1),
              ),
            ),
          );
        return this.http
          .get<
            ApiPoruka[]
          >(`${this.apiUrl}/poruke/conversation/${user1}/${user2}`)
          .pipe(
            catchError(() => izSvihPoruka$),
            map((items) =>
              items
                .map((item) => {
                  const poruka = this.mapApiPoruka(item);
                  // Učesnici su poznati, pa ID-jeve postavljamo direktno
                  // (mapApiPoruka zavisi od toga da li je lista nastavnika već učitana)
                  const javniId = (backendId: number, fallback: string) =>
                    backendId === user1 ? userId : backendId === user2 ? kontaktId : fallback;
                  return {
                    ...poruka,
                    posiljalacId: javniId(item.posiljalacId, poruka.posiljalacId),
                    primalacId: javniId(item.primalacId, poruka.primalacId),
                  };
                })
                .sort(
                  (a, b) =>
                    new Date(a.datum).getTime() - new Date(b.datum).getTime(),
                ),
            ),
            catchError(() => of([])),
          );
      }),
    );
  }

  markPorukeAsRead(
    currentUserId: string,
    kontaktId: string,
    poruke: Poruka[],
  ): Observable<void> {
    const unread = poruke.filter(
      (p) => p.primalacId === currentUserId && !p.procitana,
    );
    if (unread.length === 0) return of(void 0);

    const apiIds = unread
      .map((p) => this.parsePublicId(p.id, 'p_'))
      .filter((id): id is number => !!id);

    if (apiIds.length === 0) return of(void 0);

    return forkJoin(
      apiIds.map((id) =>
        this.http.patch(`${this.apiUrl}/poruke/${id}/read`, {}).pipe(
          map(() => true),
          // Jedna neuspjela poruka ne smije poništiti ostale
          catchError(() => of(false)),
        ),
      ),
    ).pipe(
      tap((rezultati) => {
        // Broj nepročitanih (navigacija i ikonica aplikacije) se odmah osvježava
        if (rezultati.some(Boolean)) this.porukeProcitane$.next();
      }),
      map(() => void 0),
    );
  }

  /** @param klijentId ID poruke iz offline reda: server ponovljeno slanje ne pretvara u duplikat */
  sendPoruka(
    poruka: Omit<Poruka, 'id' | 'datum' | 'procitana'>,
    klijentId?: string,
  ): Observable<Poruka> {
    return forkJoin({
      senderId: this.resolveBackendUserId(poruka.posiljalacId),
      receiverId: this.resolveBackendUserId(poruka.primalacId),
    }).pipe(
      switchMap(({ senderId, receiverId }) => {
        if (!senderId || !receiverId) {
          return throwError(() => new Error('Korisnik nije pronađen.'));
        }
        return this.http
          .post<ApiPoruka>(`${this.apiUrl}/poruke`, {
            posiljalacId: senderId,
            primalacId: receiverId,
            tekst: poruka.tekst,
            datum: new Date(),
            procitana: false,
            klijentId,
          })
          .pipe(
            map((item) => ({
              id: `p_${item.id}`,
              posiljalacId: poruka.posiljalacId,
              primalacId: poruka.primalacId,
              tekst: item.tekst,
              datum: new Date(item.datum),
              procitana: !!item.procitana,
            })),
          );
      }),
    );
  }

  getRecenzijeByUser(userId: string): Observable<Recenzija[]> {
    const numericId = this.parsePublicId(userId, 'u');
    if (!numericId) return of([]);
    return this.http
      .get<ApiRecenzija[]>(`${this.apiUrl}/recenzije/ucenik/${numericId}`)
      .pipe(
        map((items) => items.map((i) => this.mapApiRecenzija(i))),
        catchError(() => of([])),
      );
  }

  deleteRecenzija(id: string): Observable<void> {
    const numericId = Number(id.replace('r_', ''));
    if (!Number.isFinite(numericId)) {
      return throwError(() => new Error('Nevažeći ID recenzije.'));
    }
    // Grešku prosljeđujemo pozivaocu, da UI ne ukloni recenziju koju server nije obrisao
    return this.http
      .delete<void>(`${this.apiUrl}/recenzije/${numericId}`)
      .pipe(tap(() => this.invalidateNastavniciCache()));
  }

  addRecenzija(
    recenzija: Omit<Recenzija, 'id' | 'datum'>,
  ): Observable<Recenzija> {
    const userId = this.parsePublicId(recenzija.ucenikId, 'u');
    const nastavnikId = this.parsePublicId(recenzija.nastavnikId, 'n');
    if (!userId || !nastavnikId) {
      return throwError(
        () => new Error('Nevažeći ID korisnika ili nastavnika.'),
      );
    }

    return this.http
      .post<ApiRecenzija>(`${this.apiUrl}/recenzije`, {
        userId,
        nastavnikId,
        ocjena: recenzija.ocjena,
        komentar: recenzija.komentar,
      })
      .pipe(
        map((item) => this.mapApiRecenzija(item)),
        // Ocjena nastavnika se promijenila — lista mora da se ponovo učita
        tap(() => this.invalidateNastavniciCache()),
      );
  }

  resolveBackendUserId(publicId: string): Observable<number | null> {
    const cached = this.resolvedUserIdCache.get(publicId);
    if (cached) return cached;

    const studentUserId = this.parsePublicId(publicId, 'u');
    if (studentUserId) {
      const result$ = of(studentUserId);
      this.resolvedUserIdCache.set(publicId, result$);
      return result$;
    }

    const nastavnikId = this.parsePublicId(publicId, 'n');
    if (!nastavnikId) {
      const result$ = of(null);
      this.resolvedUserIdCache.set(publicId, result$);
      return result$;
    }

    const result$ = this.http
      .get<ApiNastavnik>(`${this.apiUrl}/nastavnici/${nastavnikId}`)
      .pipe(
        map((n) => n.userId || null),
        // Offline: profil možda nije u kešu, ali lista nastavnika jeste
        catchError(() =>
          this.getNastavnici().pipe(
            map(() => {
              for (const [userId, javniId] of this.teacherUserMap) {
                if (javniId === publicId) return userId;
              }
              return null;
            }),
          ),
        ),
        tap((userId) => {
          // Neuspjeh ne pamtimo, da bi se ponovo pokušalo kad se vrati mreža
          if (!userId) this.resolvedUserIdCache.delete(publicId);
        }),
        shareReplay(1),
      );
    this.resolvedUserIdCache.set(publicId, result$);
    return result$;
  }

  getPublicUserId(userId: number): Observable<string> {
    if (this.teacherUserMap.has(userId)) {
      return of(this.mapUserIdToPublicId(userId));
    }
    return this.getNastavnici().pipe(
      map(() => this.mapUserIdToPublicId(userId)),
    );
  }

  private applyTeacherFilter(
    input: Nastavnik[],
    filter: FilterOpcije,
  ): Nastavnik[] {
    let result = [...input];
    // Prazno polje za broj daje null (Ionic) ili NaN — to znači "bez ograničenja"
    const broj = (v: unknown): number | undefined =>
      typeof v === 'number' && Number.isFinite(v) ? v : undefined;

    // Pretraga: svaka riječ mora da se nađe negdje (ime, prezime, predmet, grad...),
    // bez obzira na velika slova i dijakritike ("marko petrovic" nalazi "Marko Petrović")
    const rijeci = normalizujTekst(filter.pretraga).split(' ').filter(Boolean);
    if (rijeci.length) {
      result = result.filter((n) => {
        const tekst = normalizujTekst(
          [
            n.ime,
            n.prezime,
            ...n.predmeti,
            ...(n.instrumenti || []),
            n.grad,
            n.dioGrada,
            n.opis,
          ]
            .filter(Boolean)
            .join(' '),
        );
        return rijeci.every((r) => tekst.includes(r));
      });
    }

    const isti = (a: string | undefined, b: string | undefined) =>
      normalizujTekst(a) === normalizujTekst(b);

    if (filter.predmet)
      result = result.filter((n) => n.predmeti.some((p) => isti(p, filter.predmet)));
    if (filter.instrument)
      result = result.filter((n) =>
        (n.instrumenti || []).some((i) => isti(i, filter.instrument)),
      );
    if (filter.nivo)
      result = result.filter((n) => n.nivoi.includes(filter.nivo!));
    if (filter.priprema)
      result = result.filter((n) =>
        (n.priprema || []).includes(filter.priprema!),
      );

    // Cijena: ista koju kartica prikazuje (za izabrani nivo, ili najniža "od" cijena)
    let min = broj(filter.minCijena);
    let max = broj(filter.maxCijena);
    if (min !== undefined && max !== undefined && min > max) [min, max] = [max, min];
    // Nastavnik bez unesene cijene (0) ne odgovara filteru po cijeni (ranije je prolazio svaki "do €X")
    if (min !== undefined)
      result = result.filter((n) => {
        const c = cijenaZaNivo(n, filter.nivo);
        return c > 0 && c >= min!;
      });
    if (max !== undefined)
      result = result.filter((n) => {
        const c = cijenaZaNivo(n, filter.nivo);
        return c > 0 && c <= max!;
      });

    const minOcjena = broj(filter.minOcjena);
    if (minOcjena !== undefined && minOcjena > 0)
      result = result.filter((n) => n.ocjena >= minOcjena);

    // Online i uživo su dvije opcije istog izbora: ako su obje uključene, dovoljna je jedna
    if (filter.online && filter.lokacija)
      result = result.filter((n) => n.online || n.lokacija);
    else if (filter.online) result = result.filter((n) => n.online);
    else if (filter.lokacija) result = result.filter((n) => n.lokacija);

    if (filter.grad) result = result.filter((n) => isti(n.grad, filter.grad));

    return result;
  }

  private parsePublicId(
    id: string | undefined,
    prefix: 'n' | 'u' | 'rez_' | 'p_',
  ): number | null {
    if (!id) return null;
    if (prefix === 'rez_') {
      if (!id.startsWith('rez_')) return null;
      const value = Number(id.replace('rez_', ''));
      return Number.isFinite(value) ? value : null;
    }
    if (prefix === 'p_') {
      if (!id.startsWith('p_')) return null;
      const value = Number(id.replace('p_', ''));
      return Number.isFinite(value) ? value : null;
    }
    if (!id.startsWith(prefix)) return null;
    const value = Number(id.slice(1));
    return Number.isFinite(value) ? value : null;
  }

  private mapApiNastavnik(item: ApiNastavnik): Nastavnik {
    this.teacherUserMap.set(item.userId, `n${item.id}`);
    const uniqueStrings = (items: (string | undefined | null)[]) =>
      Array.from(new Set(items.filter(Boolean))) as string[];
    // Instrumenti i priprema za ispite su na backendu sačuvani kao predmeti
    const { predmeti, instrumenti, priprema } = razdvojiPredmete(
      uniqueStrings(item.nastavnikPredmeti?.map((np) => np.predmet?.naziv) || []),
    );
    return {
      id: `n${item.id}`,
      email: item.user?.email || '',
      ime: item.user?.ime || '',
      prezime: item.user?.prezime || '',
      uloga: 'nastavnik',
      avatar: item.user?.avatar || '',
      telefon: item.user?.telefon,
      grad: item.user?.grad,
      dioGrada: item.user?.dioGrada,
      createdAt: item.user?.createdAt
        ? new Date(item.user.createdAt)
        : new Date(),
      predmeti,
      instrumenti,
      nivoi: uniqueStrings(
        item.nastavnikNivoi?.map((nn) => nn.nivoObrazovanja?.naziv) || [],
      ) as Nastavnik['nivoi'],
      cijenaPoNivou: item.nastavnikNivoi?.some((nn) => nn.cijena != null)
        ? (Object.fromEntries(
            (item.nastavnikNivoi || [])
              .filter((nn) => nn.nivoObrazovanja?.naziv && nn.cijena != null)
              .map((nn) => [nn.nivoObrazovanja!.naziv, Number(nn.cijena)]),
          ) as Partial<Record<Nastavnik['nivoi'][number], number>>)
        : undefined,
      priprema,
      opis: item.opis || '',
      cijenaPoSatu: Number(item.cijenaPoSatu ?? 0),
      grupniCasovi: false,
      grupnePonude: [],
      grupniTermini: [],
      iskustvo: item.iskustvo ?? 0,
      ocjena: Number(item.ocjena ?? 0),
      brojRecenzija: item.brojRecenzija ?? 0,
      dostupnost:
        item.dostupnosti?.map((d) => ({ dan: d.dan, od: d.od, do: d.do })) ||
        [],
      online: !!item.online,
      lokacija: !!item.lokacija,
      verifikovan: !!item.verifikovan,
      recenzije: item.recenzije?.map((r) => this.mapApiRecenzija(r)) || [],
    };
  }

  private mapApiRezervacija(item: ApiRezervacija): Rezervacija {
    const nastavnikIme = item.nastavnik?.user
      ? `${item.nastavnik.user.ime} ${item.nastavnik.user.prezime}`
      : '';
    // Server zahtjeve označava kao istekle svakih par minuta; ovdje to prikazujemo odmah
    let status = this.normalizeStatus(item.status);
    if (status === 'na_cekanju' && jeIstekaoRokZaPotvrdu(item.datum, item.vrijeme)) {
      status = 'istekao';
    }
    return {
      id: `rez_${item.id}`,
      nastavnikId: `n${item.nastavnikId}`,
      nastavnikIme,
      ucenikId: `u${item.ucenikId}`,
      ucenikIme: item.ucenik ? `${item.ucenik.ime} ${item.ucenik.prezime}` : '',
      predmet: item.predmet,
      datum: new Date(item.datum),
      vrijeme: item.vrijeme,
      trajanje: item.trajanje,
      status,
      cijena: Number(item.cijena),
      napomena: item.napomena,
      online: !!item.online,
      linkZaCas: item.linkZaCas ?? null,
    };
  }

  private normalizeStatus(status: string | undefined): Rezervacija['status'] {
    const s = (status || '')
      .trim()
      .toLowerCase()
      .replace(/[\s-]+/g, '_');
    if (s === 'na_cekanju') return 'na_cekanju';
    if (s === 'potvrdjeno') return 'potvrdjeno';
    if (s === 'otkazano') return 'otkazano';
    if (s === 'zavrseno') return 'zavrseno';
    if (s === 'istekao') return 'istekao';
    return 'na_cekanju';
  }

  private mapApiPoruka(item: ApiPoruka): Poruka {
    return {
      id: `p_${item.id}`,
      posiljalacId: this.mapUserIdToPublicId(item.posiljalacId),
      primalacId: this.mapUserIdToPublicId(item.primalacId),
      tekst: item.tekst,
      datum: new Date(item.datum),
      procitana: !!item.procitana,
    };
  }

  private mapApiRecenzija(item: ApiRecenzija): Recenzija {
    // Novi API: `ucenik` je direktno korisnik (User), a `ucenikId` je User.Id.
    // Stari API: `ucenik` je Ucenik profil sa ugniježdenim `user`. Podržavamo oba oblika.
    const autor = item.ucenik && 'user' in item.ucenik ? item.ucenik.user : (item.ucenik as ApiUser | undefined);
    const ucenikIme = autor?.ime ? `${autor.ime} ${autor.prezime}` : '';
    const stariOblik = item.ucenik && 'user' in item.ucenik ? item.ucenik.user?.id : undefined;
    return {
      id: `r_${item.id}`,
      ucenikId: `u${stariOblik ?? item.ucenikId}`,
      ucenikIme,
      nastavnikId: `n${item.nastavnikId}`,
      ocjena: item.ocjena,
      komentar: item.komentar,
      datum: new Date(item.datum),
    };
  }

  private mapUserIdToPublicId(userId: number): string {
    const nastavnikPublicId = this.teacherUserMap.get(userId);
    if (nastavnikPublicId) return nastavnikPublicId;
    return `u${userId}`;
  }

  private buildKonverzacijeFromApi(
    messages: ApiPoruka[],
    currentUserId: number,
    nastavnici: Nastavnik[],
  ): Konverzacija[] {
    const mapped = messages.map((m) => this.mapApiPoruka(m));
    const currentPublicId = this.mapUserIdToPublicId(currentUserId);
    const kontaktIds = new Set<string>();

    mapped.forEach((m) => {
      const contactId =
        m.posiljalacId === currentPublicId ? m.primalacId : m.posiljalacId;
      kontaktIds.add(contactId);
    });

    const userInfoMap = new Map<
      number,
      { ime: string; prezime: string; avatar?: string }
    >();
    messages.forEach((m) => {
      if (m.posiljalac) userInfoMap.set(m.posiljalac.id, m.posiljalac);
      if (m.primalac) userInfoMap.set(m.primalac.id, m.primalac);
    });

    const konverzacije = Array.from(kontaktIds).map((kontaktId) => {
      const msgs = mapped
        .filter(
          (m) => m.posiljalacId === kontaktId || m.primalacId === kontaktId,
        )
        .sort(
          (a, b) => new Date(b.datum).getTime() - new Date(a.datum).getTime(),
        );

      const nastavnik = nastavnici.find((n) => n.id === kontaktId);
      if (nastavnik) {
        return {
          id: `conv_${currentPublicId}_${kontaktId}`,
          ucesnici: [currentPublicId, kontaktId],
          zadnjaPoruka: msgs[0],
          neprocitane: msgs.filter(
            (m) => m.primalacId === currentPublicId && !m.procitana,
          ).length,
          imeKontakta: `${nastavnik.ime} ${nastavnik.prezime}`,
          avatarKontakta: nastavnik.avatar,
        };
      }

      const kontaktNumericId = this.parsePublicId(kontaktId, 'u');
      const userInfo = kontaktNumericId
        ? userInfoMap.get(kontaktNumericId)
        : undefined;
      return {
        id: `conv_${currentPublicId}_${kontaktId}`,
        ucesnici: [currentPublicId, kontaktId],
        zadnjaPoruka: msgs[0],
        neprocitane: msgs.filter(
          (m) => m.primalacId === currentPublicId && !m.procitana,
        ).length,
        imeKontakta: userInfo
          ? `${userInfo.ime} ${userInfo.prezime}`
          : 'Korisnik',
        avatarKontakta: userInfo?.avatar,
      };
    });

    // Najnoviji razgovor prvi
    return konverzacije.sort(
      (a, b) =>
        new Date(b.zadnjaPoruka.datum).getTime() -
        new Date(a.zadnjaPoruka.datum).getTime(),
    );
  }
}

interface ApiUser {
  id: number;
  email: string;
  ime: string;
  prezime: string;
  avatar?: string;
  telefon?: string;
  grad?: string;
  dioGrada?: string;
  createdAt: string;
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

interface ApiUcenik {
  id: number;
  user?: ApiUser;
}

interface ApiRecenzija {
  id: number;
  ucenikId: number;
  nastavnikId: number;
  ocjena: number;
  komentar: string;
  datum: string;
  ucenik?: ApiUcenik | ApiUser;
}

interface ApiNastavnik {
  id: number;
  userId: number;
  user?: ApiUser;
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
  recenzije?: ApiRecenzija[];
}

interface ApiRezervacija {
  id: number;
  nastavnikId: number;
  nastavnik?: { user?: ApiUser };
  ucenikId: number;
  ucenik?: ApiUser;
  predmet: string;
  datum: string;
  vrijeme: string;
  trajanje: number;
  status: string;
  cijena: number;
  napomena?: string;
  online?: boolean;
  linkZaCas?: string | null;
}

interface ApiPoruka {
  id: number;
  posiljalacId: number;
  primalacId: number;
  tekst: string;
  datum: string;
  procitana: boolean;
  posiljalac?: { id: number; ime: string; prezime: string; avatar?: string };
  primalac?: { id: number; ime: string; prezime: string; avatar?: string };
}
