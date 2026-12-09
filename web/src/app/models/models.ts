export interface User {
  id: string;
  email: string;
  ime: string;
  prezime: string;
  uloga: 'nastavnik' | 'ucenik' | 'admin';
  avatar?: string;
  telefon?: string;
  grad?: string;
  dioGrada?: string;
  createdAt: Date;
}

export interface Nastavnik extends User {
  uloga: 'nastavnik';
  predmeti: string[];
  instrumenti?: string[];
  nivoi: NivoObrazovanja[];
  cijenaPoNivou?: Partial<Record<NivoObrazovanja, number>>;
  priprema?: VrstaPripreme[];
  opis: string;
  cijenaPoSatu: number;
  grupniCasovi?: boolean;
  grupnePonude?: GrupnaPonuda[];
  grupniTermini?: GrupniTermin[];
  iskustvo: number; // years
  ocjena: number;
  brojRecenzija: number;
  dostupnost: Dostupnost[];
  online: boolean;
  lokacija: boolean;
  verifikovan: boolean;
  recenzije: Recenzija[];
}

export interface Ucenik extends User {
  uloga: 'ucenik';
  nivoObrazovanja?: NivoObrazovanja;
  interesovanja?: string[];
}

export type NivoObrazovanja = 'osnovna' | 'srednja' | 'fakultet' | 'ostalo';
export type VrstaPripreme = 'prijemni' | 'maturski';

export interface Dostupnost {
  dan: string;
  od: string;
  do: string;
}

export interface Recenzija {
  id: string;
  ucenikId: string;
  ucenikIme: string;
  nastavnikId: string;
  ocjena: number;
  komentar: string;
  datum: Date;
}

export interface Rezervacija {
  id: string;
  nastavnikId: string;
  nastavnikIme: string;
  ucenikId: string;
  ucenikIme: string;
  predmet: string;
  datum: Date;
  vrijeme: string;
  trajanje: number; // minutes
  tip?: 'individualni' | 'grupni';
  maxUcenika?: number;
  status: 'na_cekanju' | 'potvrdjeno' | 'otkazano' | 'zavrseno' | 'istekao';
  cijena: number;
  napomena?: string;
  /** Online čas (video poziv) umjesto časa uživo */
  online?: boolean;
  /** Link za video poziv koji upisuje nastavnik (vide ga samo nastavnik i učenik) */
  linkZaCas?: string | null;
  /** Napravljena bez interneta, čeka da se veza vrati (vidi RezervacijeOutboxService) */
  naCekanju?: boolean;
}

export interface GrupnaPonuda {
  predmet: string;
  maxUcenika: number;
  cijenaPoUceniku: number;
}

export interface GrupniTermin {
  predmet: string;
  datum: Date;
  vrijeme: string;
  maxUcenika: number;
  prijavljeni: number;
  cijenaPoUceniku: number;
}

export interface Poruka {
  id: string;
  posiljalacId: string;
  primalacId: string;
  tekst: string;
  datum: Date;
  procitana: boolean;
  /** Napisana bez interneta, čeka da se veza vrati (vidi PorukeOutboxService) */
  naCekanju?: boolean;
}

export interface Konverzacija {
  id: string;
  ucesnici: string[];
  zadnjaPoruka: Poruka;
  neprocitane: number;
  imeKontakta: string;
  avatarKontakta?: string;
}

export interface FilterOpcije {
  predmet?: string;
  instrument?: string;
  nivo?: NivoObrazovanja;
  priprema?: VrstaPripreme;
  minCijena?: number;
  maxCijena?: number;
  minOcjena?: number;
  online?: boolean;
  lokacija?: boolean;
  grad?: string;
  pretraga?: string;
}

export const PREDMETI: string[] = [
  'Matematika',
  'Fizika',
  'Hemija',
  'Biologija',
  'Engleski jezik',
  'Njemački jezik',
  'Francuski jezik',
  'Italijanski jezik',
  'Ruski jezik',
  'Srpski jezik',
  'Crnogorski jezik',
  'Informatika',
  'Programiranje',
  'Istorija',
  'Geografija',
  'Ekonomija',
  'Pravo',
  'Elektrotehnika',
  'Mašinstvo',
  'Medicina',
  'Farmacija',
];

export const INSTRUMENTI: string[] = [
  'Klavir',
  'Gitara',
  'Violina',
  'Violončelo',
  'Bubnjevi',
  'Flauta',
  'Saksofon',
  'Truba',
  'Klarinet',
  'Harmonika',
  'Bas gitara',
  'Ukulele',
];

export const GRADOVI: string[] = [
  'Podgorica',
  'Nikšić',
  'Herceg Novi',
  'Bijelo Polje',
  'Bar',
  'Budva',
  'Cetinje',
  'Kotor',
  'Berane',
  'Tivat',
  'Pljevlja',
  'Ulcinj',
  'Danilovgrad',
  'Rožaje',
  'Kolašin',
  'Mojkovac',
  'Žabljak',
  'Šavnik',
  'Plužine',
  'Andrijevica',
  'Petnjica',
  'Gusinje',
  'Tuzi',
];

export const NASELJA_BY_GRAD: Record<string, string[]> = {
  Podgorica: [
    'Zabjelo',
    'Stari Aerodrom',
    'Blok 5',
    'Blok 6',
    'Preko Morače',
    'City kvart',
    'Masline',
    'Zlatica',
    'Konik',
    'Donja Gorica',
    'Tološi',
    'Zagorič',
    'Murtovina',
  ],
  Nikšić: [
    'Centar',
    'Rastoci',
    'Kočani',
    'Kličevo',
    'Humci',
    'Straševina',
    'Dragova Luka',
    'Ozrinići',
  ],
  Budva: [
    'Budva (centar)',
    'Bečići',
    'Rafailovići',
    'Petrovac',
    'Sveti Stefan',
    'Pržno',
    'Lastva Grbaljska',
  ],
  Bar: [
    'Bar (centar)',
    'Stari Bar',
    'Šušanj',
    'Sutomore',
    'Dobra Voda',
    'Virpazar',
  ],
  'Herceg Novi': [
    'Herceg Novi (centar)',
    'Igalo',
    'Bijela',
    'Zelenika',
    'Baošići',
    'Kumbor',
  ],
  Kotor: ['Kotor (stari grad)', 'Dobrota', 'Perast', 'Risan', 'Prčanj', 'Muo'],
  'Bijelo Polje': [
    'Centar',
    'Nikoljac',
    'Rasovo',
    'Loznica',
    'Nedakusi',
    'Babica brijeg',
    'Rakonje',
  ],
  Tivat: ['Centar', 'Donja Lastva', 'Seljanovo', 'Radovići'],
  Ulcinj: ['Centar', 'Velika Plaža', 'Donji Štoj', 'Ada Bojana'],
  Cetinje: ['Centar', 'Bajice', 'Obzovica', 'Njeguši'],
  Berane: ['Centar', 'Dolac', 'Pešca'],
  Pljevlja: ['Centar', 'Guke', 'Rabitlje'],
  Danilovgrad: ['Centar', 'Spuž', 'Frutak'],
  Rožaje: ['Centar', 'Ibarac', 'Bać'],
  Kolašin: ['Centar', 'Breland', 'Smrčje'],
  Mojkovac: ['Centar', 'Gornja Polja'],
  Žabljak: ['Centar', 'Moticki Gaj'],
  Šavnik: ['Centar'],
  Plužine: ['Centar'],
  Andrijevica: ['Centar'],
  Petnjica: ['Centar'],
  Gusinje: ['Centar'],
  Tuzi: ['Centar'],
};

export const PRIPREME: { value: VrstaPripreme; label: string }[] = [
  { value: 'prijemni', label: 'Prijemni ispit' },
  { value: 'maturski', label: 'Maturski ispit' },
];

/** Mala slova, bez dijakritika (č→c, đ→dj...) — za pretragu i poređenje naziva. */
export function normalizujTekst(tekst: string | null | undefined): string {
  return (tekst ?? '')
    .toLowerCase()
    .replace(/đ/g, 'dj')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const INSTRUMENTI_KLJUCEVI = new Set(INSTRUMENTI.map((i) => normalizujTekst(i)));

/**
 * Backend za nastavnika čuva samo listu predmeta. Instrumenti i priprema za ispite
 * se zato čuvaju kao predmeti (npr. "Gitara", "Prijemni ispit"), a ovdje ih
 * razdvajamo nazad na tri liste.
 */
export function razdvojiPredmete(nazivi: string[]): {
  predmeti: string[];
  instrumenti: string[];
  priprema: VrstaPripreme[];
} {
  const predmeti: string[] = [];
  const instrumenti: string[] = [];
  const priprema: VrstaPripreme[] = [];
  for (const naziv of nazivi) {
    const kljuc = normalizujTekst(naziv);
    if (!kljuc) continue;
    const vrsta = PRIPREME.find((p) => normalizujTekst(p.label) === kljuc);
    if (vrsta) {
      if (!priprema.includes(vrsta.value)) priprema.push(vrsta.value);
    } else if (INSTRUMENTI_KLJUCEVI.has(kljuc)) {
      if (!instrumenti.includes(naziv)) instrumenti.push(naziv);
    } else if (!predmeti.includes(naziv)) {
      predmeti.push(naziv);
    }
  }
  return { predmeti, instrumenti, priprema };
}

/** Obrnuto od razdvojiPredmete: jedna lista naziva koja se šalje backendu. */
export function spojiPredmete(
  predmeti: string[] = [],
  instrumenti: string[] = [],
  priprema: VrstaPripreme[] = [],
): string[] {
  const pripremaNazivi = priprema
    .map((p) => PRIPREME.find((x) => x.value === p)?.label)
    .filter((l): l is string => !!l);
  const rezultat: string[] = [];
  const vidjeni = new Set<string>();
  for (const naziv of [...predmeti, ...instrumenti, ...pripremaNazivi]) {
    const kljuc = normalizujTekst(naziv);
    if (!kljuc || vidjeni.has(kljuc)) continue;
    vidjeni.add(kljuc);
    rezultat.push(naziv.trim());
  }
  return rezultat;
}

/**
 * Najniža cijena po satu koju nastavnik nudi (ono što kartica prikazuje kao "od X €").
 * Ista vrijednost se koristi za prikaz, filter po cijeni i sortiranje.
 */
export function minimalnaCijena(
  n: Pick<Nastavnik, 'cijenaPoNivou' | 'cijenaPoSatu' | 'nivoi'>,
): number {
  const nivoi = n.nivoi ?? [];
  const cijene = Object.entries(n.cijenaPoNivou ?? {})
    .filter(([nivo]) => nivoi.length === 0 || nivoi.includes(nivo as NivoObrazovanja))
    .map(([, v]) => Number(v))
    .filter((v) => Number.isFinite(v) && v > 0);
  return cijene.length > 0 ? Math.min(...cijene) : Number(n.cijenaPoSatu) || 0;
}

/** Cijena za izabrani nivo, ili najniža cijena ako nivo nije izabran / nema posebnu cijenu. */
export function cijenaZaNivo(
  n: Pick<Nastavnik, 'cijenaPoNivou' | 'cijenaPoSatu' | 'nivoi'>,
  nivo?: NivoObrazovanja,
): number {
  const c = nivo ? Number(n.cijenaPoNivou?.[nivo]) : NaN;
  return Number.isFinite(c) && c > 0 ? c : minimalnaCijena(n);
}

/** Grad u lokativu ("u Podgorici"), za SEO opise. */
const GRAD_LOKATIV: Record<string, string> = {
  Podgorica: 'Podgorici',
  Nikšić: 'Nikšiću',
  'Herceg Novi': 'Herceg Novom',
  'Bijelo Polje': 'Bijelom Polju',
  Bar: 'Baru',
  Budva: 'Budvi',
  Cetinje: 'Cetinju',
  Kotor: 'Kotoru',
  Berane: 'Beranama',
  Tivat: 'Tivtu',
  Pljevlja: 'Pljevljima',
  Ulcinj: 'Ulcinju',
  Danilovgrad: 'Danilovgradu',
  Rožaje: 'Rožajama',
  Kolašin: 'Kolašinu',
  Mojkovac: 'Mojkovcu',
  Žabljak: 'Žabljaku',
  Šavnik: 'Šavniku',
  Plužine: 'Plužinama',
  Andrijevica: 'Andrijevici',
  Petnjica: 'Petnjici',
  Gusinje: 'Gusinju',
  Tuzi: 'Tuzima',
};

export function uGradu(grad: string): string {
  const lokativ = GRAD_LOKATIV[grad.trim()];
  return lokativ ? `u ${lokativ}` : `(${grad.trim()})`;
}

/**
 * Zahtjev za čas mora biti potvrđen najkasnije ovoliko minuta prije početka,
 * inače ističe. Isto važi za zakazivanje (termin najkasnije sat vremena unaprijed).
 * Mora odgovarati RezervacijaRokovi.RokZaPotvrdu na backendu.
 */
export const ROK_ZA_POTVRDU_MINUTA = 60;

/**
 * Vrijeme časova je po crnogorskom vremenu, kao na serveru (Europe/Podgorica), bez obzira
 * na vremensku zonu uređaja — inače bi npr. roditelju u inostranstvu bili ponuđeni termini
 * koje server odbija ("najmanje sat vremena unaprijed").
 */
const ZONA_CASOVA = 'Europe/Podgorica';
let formatZone: Intl.DateTimeFormat | null | undefined;

function dijeloviUZoni(trenutak: number): Record<string, number> | null {
  if (formatZone === undefined) {
    try {
      formatZone = new Intl.DateTimeFormat('en-US', {
        timeZone: ZONA_CASOVA,
        hourCycle: 'h23',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
    } catch {
      formatZone = null; // preglednik bez baze vremenskih zona
    }
  }
  if (!formatZone) return null;
  const dijelovi: Record<string, number> = {};
  for (const p of formatZone.formatToParts(new Date(trenutak))) {
    if (p.type !== 'literal') dijelovi[p.type] = Number(p.value);
  }
  return dijelovi;
}

/** Trenutak (UTC) za dati datum i vrijeme po crnogorskom vremenu. */
export function trenutakUPodgorici(god: number, mjesec: number, dan: number, h: number, m: number): Date {
  const naivno = Date.UTC(god, mjesec - 1, dan, h, m);
  const pomak = (t: number) => {
    const p = dijeloviUZoni(t);
    if (!p) return -new Date(t).getTimezoneOffset() * 60_000; // rezerva: zona uređaja
    return Date.UTC(p['year'], p['month'] - 1, p['day'], p['hour'], p['minute'], p['second']) - t;
  };
  // Dva koraka zbog prelaska na ljetnje/zimsko računanje vremena
  const prvi = naivno - pomak(naivno);
  return new Date(naivno - pomak(prvi));
}

/** Početak časa (datum rezervacije + vrijeme "HH:mm"), po crnogorskom vremenu. */
export function pocetakTermina(datum: Date | string, vrijeme: string): Date | null {
  const d = new Date(datum);
  const [h, m] = (vrijeme || '').split(':').map(Number);
  if (isNaN(d.getTime()) || !Number.isFinite(h) || !Number.isFinite(m)) return null;
  // Kalendarski dan časa je dan po crnogorskom vremenu (server tako čuva datum)
  const p = dijeloviUZoni(d.getTime());
  if (!p) return new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, m, 0, 0);
  return trenutakUPodgorici(p['year'], p['month'], p['day'], h, m);
}

/** Da li je zahtjev na čekanju prošao rok za potvrdu (sat vremena prije časa). */
export function jeIstekaoRokZaPotvrdu(datum: Date | string, vrijeme: string): boolean {
  const pocetak = pocetakTermina(datum, vrijeme);
  if (!pocetak) return false;
  return pocetak.getTime() - ROK_ZA_POTVRDU_MINUTA * 60_000 <= Date.now();
}

/**
 * Poruka za korisnika iz HTTP greške: tekst koji je poslao server ({ message } ili običan tekst),
 * poruka o internetu kad odgovor nije ni stigao, a inače `rezerva`.
 */
/**
 * Da li zahtjev nije stigao do servera. Bez service workera to je status 0,
 * a sa njim 504 (service worker tako odgovara kad nema mreže ni sačuvane kopije).
 */
export function jeGreskaMreze(err: unknown): boolean {
  const status = (err as { status?: number } | null)?.status;
  if (status === 0) return true;
  return status === 504 && typeof navigator !== 'undefined' && !navigator.onLine;
}

/**
 * Greška posle koje stavku iz offline reda treba pokušati ponovo, a ne odbaciti:
 * nema mreže, istekla prijava (401), previše zahtjeva (429) ili server privremeno ne radi (5xx).
 */
export function jePrivremenaGreska(err: unknown): boolean {
  if (jeGreskaMreze(err)) return true;
  const status = (err as { status?: number } | null)?.status;
  return status === 401 || status === 408 || status === 429 || (status !== undefined && status >= 500);
}

export function porukaGreske(err: unknown, rezerva: string): string {
  const e = err as { status?: number; error?: unknown } | null;
  if (jeGreskaMreze(err)) {
    return 'Nema internet konekcije. Provjerite vezu i pokušajte ponovo.';
  }
  const body = e?.error;
  if (body && typeof body === 'object') {
    const message = (body as { message?: unknown }).message;
    if (typeof message === 'string' && message.trim()) return message;
  }
  if (
    typeof body === 'string' &&
    body.trim() &&
    body.length < 300 &&
    !body.trimStart().startsWith('<')
  ) {
    return body;
  }
  return rezerva;
}
