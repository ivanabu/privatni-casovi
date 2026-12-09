import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, ParamMap, Router } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { Subject } from 'rxjs';
import { switchMap, takeUntil } from 'rxjs/operators';
import { DataService } from '../../services/data.service';
import { AuthService } from '../../services/auth.service';
import { SeoService } from '../../services/seo.service';
import {
  Nastavnik,
  FilterOpcije,
  NivoObrazovanja,
  PREDMETI,
  INSTRUMENTI,
  GRADOVI,
  PRIPREME,
  VrstaPripreme,
  cijenaZaNivo,
  normalizujTekst,
} from '../../models/models';
import { TeacherCardComponent } from '../../components/teacher-card/teacher-card.component';

type SortOpcija = 'ocjena' | 'cijena_asc' | 'cijena_desc' | 'iskustvo';
const SORT_OPCIJE: SortOpcija[] = ['ocjena', 'cijena_asc', 'cijena_desc', 'iskustvo'];
const NIVOI: NivoObrazovanja[] = ['osnovna', 'srednja', 'fakultet', 'ostalo'];
/** Query parametri koje stranica čita i upisuje (filteri su u URL-u, pa preživljavaju refresh i Back). */
const URL_KLJUCEVI = [
  'q',
  'predmet',
  'instrument',
  'nivo',
  'grad',
  'priprema',
  'min',
  'max',
  'ocjena',
  'online',
  'uzivo',
  'sort',
] as const;

@Component({
  selector: 'app-teacher-list',
  standalone: true,
  imports: [CommonModule, FormsModule, IonicModule, TeacherCardComponent],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start" class="page-menu-trigger">
          <ion-menu-button></ion-menu-button>
        </ion-buttons>
        <ion-title>Nastavnici</ion-title>
      </ion-toolbar>
      <ion-toolbar>
        <ion-searchbar
          [(ngModel)]="filter.pretraga"
          (ngModelChange)="onFilterChange()"
          placeholder="Ime, predmet ili grad..."
          [debounce]="300"
          animated="true"
        ></ion-searchbar>
      </ion-toolbar>
    </ion-header>

    <ion-content>
      <h1 class="list-heading">Nastavnici za privatne časove u Crnoj Gori</h1>

      <!-- FILTER CHIPS -->
      <div class="filter-bar">
        <ion-chip
          (click)="showFilters = !showFilters"
          [color]="hasActiveFilters ? 'primary' : 'medium'"
          outline
        >
          <ion-icon name="options-outline"></ion-icon>
          <ion-label>Filteri {{ hasActiveFilters ? '●' : '' }}</ion-label>
        </ion-chip>

        <ion-chip
          *ngIf="filter.predmet"
          color="primary"
          (click)="filter.predmet = undefined; onFilterChange()"
        >
          <ion-label>{{ filter.predmet }}</ion-label>
          <ion-icon name="close-circle"></ion-icon>
        </ion-chip>

        <ion-chip
          *ngIf="filter.instrument"
          color="secondary"
          (click)="filter.instrument = undefined; onFilterChange()"
        >
          <ion-label>{{ filter.instrument }}</ion-label>
          <ion-icon name="close-circle"></ion-icon>
        </ion-chip>

        <ion-chip
          *ngIf="filter.nivo"
          color="tertiary"
          (click)="filter.nivo = undefined; onFilterChange()"
        >
          <ion-label>{{ getNivoLabel(filter.nivo) }}</ion-label>
          <ion-icon name="close-circle"></ion-icon>
        </ion-chip>

        <ion-chip
          *ngIf="filter.grad"
          color="secondary"
          (click)="filter.grad = undefined; onFilterChange()"
        >
          <ion-label>{{ filter.grad }}</ion-label>
          <ion-icon name="close-circle"></ion-icon>
        </ion-chip>

        <ion-chip
          *ngIf="filter.priprema"
          color="medium"
          (click)="filter.priprema = undefined; onFilterChange()"
        >
          <ion-label>{{ getPripremaLabel(filter.priprema) }}</ion-label>
          <ion-icon name="close-circle"></ion-icon>
        </ion-chip>

        <ion-chip *ngIf="cijenaLabel" color="success" (click)="ukloniCijenu()">
          <ion-label>{{ cijenaLabel }}</ion-label>
          <ion-icon name="close-circle"></ion-icon>
        </ion-chip>

        <ion-chip
          *ngIf="minOcjena"
          color="warning"
          (click)="filter.minOcjena = undefined; onFilterChange()"
        >
          <ion-label>Ocjena {{ minOcjena }}+</ion-label>
          <ion-icon name="close-circle"></ion-icon>
        </ion-chip>

        <ion-chip
          *ngIf="filter.online"
          color="tertiary"
          (click)="filter.online = undefined; onFilterChange()"
        >
          <ion-label>Online</ion-label>
          <ion-icon name="close-circle"></ion-icon>
        </ion-chip>

        <ion-chip
          *ngIf="filter.lokacija"
          color="secondary"
          (click)="filter.lokacija = undefined; onFilterChange()"
        >
          <ion-label>Uživo</ion-label>
          <ion-icon name="close-circle"></ion-icon>
        </ion-chip>
      </div>

      <!-- FILTER PANEL -->
      <div class="filter-panel" *ngIf="showFilters">
        <div class="filter-group">
          <label>Predmet</label>
          <ion-select
            [(ngModel)]="filter.predmet"
            (ngModelChange)="onFilterChange()"
            placeholder="Svi predmeti"
            interface="action-sheet"
            [interfaceOptions]="{ header: 'Izaberite predmet' }"
          >
            <ion-select-option [value]="undefined"
              >Svi predmeti</ion-select-option
            >
            <ion-select-option *ngFor="let p of predmetiOpcije" [value]="p">{{
              p
            }}</ion-select-option>
          </ion-select>
        </div>

        <div class="filter-group">
          <label>Muzički instrument</label>
          <ion-select
            [(ngModel)]="filter.instrument"
            (ngModelChange)="onFilterChange()"
            placeholder="Svi instrumenti"
            interface="action-sheet"
            [interfaceOptions]="{ header: 'Izaberite instrument' }"
          >
            <ion-select-option [value]="undefined"
              >Svi instrumenti</ion-select-option
            >
            <ion-select-option *ngFor="let i of instrumenti" [value]="i">{{
              i
            }}</ion-select-option>
          </ion-select>
        </div>

        <div class="filter-group">
          <label>Nivo obrazovanja</label>
          <ion-select
            [(ngModel)]="filter.nivo"
            (ngModelChange)="onFilterChange()"
            placeholder="Svi nivoi"
            interface="action-sheet"
          >
            <ion-select-option [value]="undefined">Svi nivoi</ion-select-option>
            <ion-select-option value="osnovna">Osnovna škola</ion-select-option>
            <ion-select-option value="srednja">Srednja škola</ion-select-option>
            <ion-select-option value="fakultet">Fakultet</ion-select-option>
            <ion-select-option value="ostalo">Ostalo</ion-select-option>
          </ion-select>
        </div>

        <div class="filter-group">
          <label>Grad</label>
          <ion-select
            [(ngModel)]="filter.grad"
            (ngModelChange)="onFilterChange()"
            placeholder="Svi gradovi"
            interface="action-sheet"
          >
            <ion-select-option [value]="undefined"
              >Svi gradovi</ion-select-option
            >
            <ion-select-option *ngFor="let g of gradovi" [value]="g">{{
              g
            }}</ion-select-option>
          </ion-select>
        </div>

        <div class="filter-group">
          <label>Priprema za ispite</label>
          <ion-select
            [(ngModel)]="filter.priprema"
            (ngModelChange)="onFilterChange()"
            placeholder="Sve pripreme"
            interface="action-sheet"
          >
            <ion-select-option [value]="undefined"
              >Sve pripreme</ion-select-option
            >
            <ion-select-option *ngFor="let p of pripreme" [value]="p.value">{{
              p.label
            }}</ion-select-option>
          </ion-select>
        </div>

        <div class="filter-row">
          <div class="filter-group half">
            <label>Min cijena (€)</label>
            <ion-input
              type="number"
              inputmode="decimal"
              min="0"
              [(ngModel)]="filter.minCijena"
              (ngModelChange)="onFilterChange()"
              [debounce]="400"
              placeholder="0"
            ></ion-input>
          </div>
          <div class="filter-group half">
            <label>Max cijena (€)</label>
            <ion-input
              type="number"
              inputmode="decimal"
              min="0"
              [(ngModel)]="filter.maxCijena"
              (ngModelChange)="onFilterChange()"
              [debounce]="400"
              placeholder="100"
            ></ion-input>
          </div>
        </div>
        <p class="filter-hint" *ngIf="cijenaObrnuta">
          Min. cijena je veća od max. — pretraga koristi raspon od manje do veće.
        </p>

        <div class="filter-group">
          <label
            >Minimalna ocjena
            <span class="range-value">{{
              minOcjena ? minOcjena + '+' : 'sve ocjene'
            }}</span></label
          >
          <ion-range
            [(ngModel)]="filter.minOcjena"
            (ngModelChange)="onFilterChange()"
            min="0"
            max="5"
            step="0.5"
            pin="true"
            snaps="true"
            color="warning"
          >
            <ion-icon name="star-outline" slot="start"></ion-icon>
            <ion-icon name="star" slot="end"></ion-icon>
          </ion-range>
        </div>

        <div class="filter-toggles">
          <ion-item lines="none">
            <ion-icon
              name="videocam-outline"
              slot="start"
              color="tertiary"
            ></ion-icon>
            <ion-label>Online časovi</ion-label>
            <ion-toggle
              [(ngModel)]="filter.online"
              (ngModelChange)="onFilterChange()"
            ></ion-toggle>
          </ion-item>
          <ion-item lines="none">
            <ion-icon
              name="navigate-outline"
              slot="start"
              color="secondary"
            ></ion-icon>
            <ion-label>Uživo časovi</ion-label>
            <ion-toggle
              [(ngModel)]="filter.lokacija"
              (ngModelChange)="onFilterChange()"
            ></ion-toggle>
          </ion-item>
        </div>

        <ion-button
          expand="block"
          fill="outline"
          shape="round"
          (click)="clearFilters()"
          size="small"
        >
          <ion-icon name="refresh-outline" slot="start"></ion-icon>
          Očisti filtere
        </ion-button>
      </div>

      <!-- RESULTS -->
      <div class="results-section">
        <div class="results-header">
          <span class="results-count">{{ brojRezultataLabel }}</span>
          <ion-select
            [(ngModel)]="sortBy"
            (ngModelChange)="onSortChange()"
            interface="popover"
            class="sort-select"
          >
            <ion-select-option value="ocjena"
              >Najbolje ocijenjeni</ion-select-option
            >
            <ion-select-option value="cijena_asc"
              >Cijena: najniža</ion-select-option
            >
            <ion-select-option value="cijena_desc"
              >Cijena: najviša</ion-select-option
            >
            <ion-select-option value="iskustvo"
              >Najviše iskustva</ion-select-option
            >
          </ion-select>
        </div>

        <div *ngIf="loading" class="loading-state">
          <ion-spinner name="crescent"></ion-spinner>
          <p>Učitavanje...</p>
        </div>

        <div *ngIf="!loading && loadError" class="empty-state">
          <ion-icon name="alert-circle-outline"></ion-icon>
          <h3>Nastavnici nisu učitani</h3>
          <p>Provjerite internet konekciju i pokušajte ponovo</p>
          <ion-button fill="outline" shape="round" (click)="reload()"
            >Pokušaj ponovo</ion-button
          >
        </div>

        <div
          *ngIf="!loading && !loadError && nastavnici.length === 0"
          class="empty-state"
        >
          <ion-icon name="search-outline"></ion-icon>
          <h3>Nema rezultata</h3>
          <p>Pokušajte sa drugim filterima ili pretragom</p>
          <ion-button fill="outline" shape="round" (click)="clearFilters()"
            >Očisti filtere</ion-button
          >
        </div>

        <ng-container *ngIf="!loading">
          <app-teacher-card
            *ngFor="let t of nastavnici; trackBy: trackById"
            [teacher]="t"
            [nivo]="filter.nivo"
          ></app-teacher-card>
        </ng-container>
      </div>
    </ion-content>
  `,
  styles: [
    `
      ion-toolbar {
        --background: #fff;
      }
      .list-heading {
        margin: 0;
        padding: 14px 16px 2px;
        font-size: 1.15rem;
        font-weight: 700;
        line-height: 1.3;
        color: #1e3a5f;
      }
      .filter-bar {
        display: flex;
        gap: 6px;
        padding: 8px 12px;
        overflow-x: auto;
        max-width: var(--app-max-width);
        margin: 0 auto;
        &::-webkit-scrollbar {
          display: none;
        }
        ion-chip {
          flex-shrink: 0;
        }
      }
      .filter-panel {
        padding: 12px 16px;
        background: #f8fafc;
        border-bottom: 1px solid #e5e7eb;
        max-width: var(--app-max-width);
        margin: 0 auto;
      }
      .filter-group {
        margin-bottom: 12px;
        label {
          font-size: 0.78rem;
          font-weight: 600;
          color: #6b7280;
          text-transform: uppercase;
          letter-spacing: 0.5px;
          display: block;
          margin-bottom: 4px;
          padding-left: 4px;
        }
        ion-select,
        ion-input {
          --background: white;
          --padding-start: 12px;
          border: 1px solid #e5e7eb;
          border-radius: 10px;
        }
      }
      .filter-row {
        display: flex;
        gap: 12px;
      }
      .filter-hint {
        margin: -4px 4px 12px;
        font-size: 0.78rem;
        color: #b45309;
      }
      .range-value {
        text-transform: none;
        font-weight: 500;
        color: #9ca3af;
        margin-left: 4px;
      }
      .filter-group.half {
        flex: 1;
      }
      .filter-toggles {
        ion-item {
          --background: transparent;
          --padding-start: 0;
          --min-height: 44px;
        }
      }
      .results-section {
        padding: 4px 12px 16px;
        max-width: var(--app-max-width);
        margin: 0 auto;
      }
      .results-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 8px 4px;
      }
      .results-count {
        font-size: 0.85rem;
        font-weight: 600;
        color: #6b7280;
      }
      .sort-select {
        font-size: 0.82rem;
        max-width: 180px;
      }
      .loading-state,
      .empty-state {
        text-align: center;
        padding: 48px 16px;
        ion-icon {
          font-size: 48px;
          color: #d1d5db;
        }
        h3 {
          color: #6b7280;
          font-size: 1.1rem;
          margin: 12px 0 4px;
        }
        p {
          color: #9ca3af;
          font-size: 0.88rem;
        }
      }
    `,
  ],
})
export class TeacherListComponent implements OnInit, OnDestroy {
  nastavnici: Nastavnik[] = [];
  filter: FilterOpcije = {};
  showFilters = false;
  loading = true;
  loadError = false;
  sortBy: SortOpcija = 'ocjena';
  instrumenti = INSTRUMENTI;
  gradovi = GRADOVI;
  pripreme = PRIPREME;

  private readonly refresh$ = new Subject<void>();
  private readonly destroy$ = new Subject<void>();
  /** Ključ zadnjih query parametara koje smo sami upisali (da ih ne čitamo ponovo). */
  private lastUrlKey: string | null = null;

  constructor(
    private dataService: DataService,
    private route: ActivatedRoute,
    private router: Router,
    public auth: AuthService,
    private seo: SeoService,
  ) {}

  ngOnInit() {
    this.seo.setPage({
      title: 'Nastavnici privatnih časova u Crnoj Gori',
      description:
        'Pregledajte nastavnike za privatne časove u Podgorici, Nikšiću, Baru i cijeloj Crnoj Gori. Filtrirajte po predmetu, gradu, cijeni i ocjeni.',
      url: 'https://www.privatnicasovi.me/nastavnici',
    });

    // switchMap: rezultat starije pretrage ne može da pregazi noviji
    this.refresh$
      .pipe(
        switchMap(() => {
          this.loading = true;
          return this.dataService.filterNastavnici({ ...this.filter });
        }),
        takeUntil(this.destroy$),
      )
      .subscribe((data) => {
        this.nastavnici = data;
        this.loadError =
          data.length === 0 && this.dataService.nastavniciLoadFailed;
        this.sortResults();
        this.loading = false;
      });

    // URL je izvor istine za filtere (link sa početne, refresh, Back)
    this.route.queryParamMap
      .pipe(takeUntil(this.destroy$))
      .subscribe((params) => {
        const key = this.urlKey((k) => params.get(k));
        if (key === this.lastUrlKey) return;
        this.lastUrlKey = key;
        this.filter = this.filterIzUrla(params);
        const sort = params.get('sort') as SortOpcija | null;
        this.sortBy = sort && SORT_OPCIJE.includes(sort) ? sort : 'ocjena';
        this.refresh$.next();
      });
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }

  get predmetiOpcije(): string[] {
    const p = this.filter.predmet;
    return p && !PREDMETI.includes(p) ? [p, ...PREDMETI] : PREDMETI;
  }

  get minOcjena(): number | undefined {
    return this.broj(this.filter.minOcjena) || undefined;
  }

  get cijenaObrnuta(): boolean {
    const min = this.broj(this.filter.minCijena);
    const max = this.broj(this.filter.maxCijena);
    return min !== undefined && max !== undefined && min > max;
  }

  get cijenaLabel(): string {
    const min = this.broj(this.filter.minCijena);
    const max = this.broj(this.filter.maxCijena);
    if (min !== undefined && max !== undefined)
      return `€${Math.min(min, max)}–${Math.max(min, max)}`;
    if (min !== undefined) return `od €${min}`;
    if (max !== undefined) return `do €${max}`;
    return '';
  }

  get hasActiveFilters(): boolean {
    return !!(
      this.filter.predmet ||
      this.filter.instrument ||
      this.filter.nivo ||
      this.filter.grad ||
      this.filter.priprema ||
      this.cijenaLabel ||
      this.minOcjena ||
      this.filter.online ||
      this.filter.lokacija
    );
  }

  get brojRezultataLabel(): string {
    const n = this.nastavnici.length;
    const rijec = n % 10 === 1 && n % 100 !== 11 ? 'nastavnik' : 'nastavnika';
    return `${n} ${rijec}`;
  }

  trackById(_: number, n: Nastavnik): string {
    return n.id;
  }

  onFilterChange() {
    this.refresh$.next();
    this.upisiUUrl();
  }

  onSortChange() {
    this.sortResults();
    this.upisiUUrl();
  }

  reload() {
    this.dataService.invalidateNastavniciCache();
    this.refresh$.next();
  }

  ukloniCijenu() {
    this.filter.minCijena = undefined;
    this.filter.maxCijena = undefined;
    this.onFilterChange();
  }

  sortResults() {
    const cijena = (n: Nastavnik) => cijenaZaNivo(n, this.filter.nivo);
    // Nastavnici bez unesene cijene (0) idu na kraj, ne na vrh "najniže cijene"
    const poCijeni = (smjer: 1 | -1) => (a: Nastavnik, b: Nastavnik) => {
      const ca = cijena(a) > 0 ? cijena(a) * smjer : Infinity;
      const cb = cijena(b) > 0 ? cijena(b) * smjer : Infinity;
      return ca === cb ? 0 : ca < cb ? -1 : 1;
    };
    const sorted = [...this.nastavnici];
    switch (this.sortBy) {
      case 'ocjena':
        sorted.sort(
          (a, b) => b.ocjena - a.ocjena || b.brojRecenzija - a.brojRecenzija,
        );
        break;
      case 'cijena_asc':
        sorted.sort(poCijeni(1));
        break;
      case 'cijena_desc':
        sorted.sort(poCijeni(-1));
        break;
      case 'iskustvo':
        sorted.sort((a, b) => b.iskustvo - a.iskustvo);
        break;
    }
    this.nastavnici = sorted;
  }

  clearFilters() {
    this.filter = {};
    this.onFilterChange();
  }

  getNivoLabel(nivo: string): string {
    const labels: Record<string, string> = {
      osnovna: 'Osnovna škola',
      srednja: 'Srednja škola',
      fakultet: 'Fakultet',
      ostalo: 'Ostalo',
    };
    return labels[nivo] || nivo;
  }

  getPripremaLabel(p: VrstaPripreme): string {
    const labels: Record<VrstaPripreme, string> = {
      prijemni: 'Prijemni ispit',
      maturski: 'Maturski ispit',
    };
    return labels[p] || p;
  }

  private broj(v: unknown): number | undefined {
    return typeof v === 'number' && Number.isFinite(v) ? v : undefined;
  }

  private parametriIzFiltera(): Record<string, string> {
    const f = this.filter;
    const p: Record<string, string> = {};
    const tekst = (f.pretraga ?? '').trim();
    if (tekst) p['q'] = tekst;
    if (f.predmet) p['predmet'] = f.predmet;
    if (f.instrument) p['instrument'] = f.instrument;
    if (f.nivo) p['nivo'] = f.nivo;
    if (f.grad) p['grad'] = f.grad;
    if (f.priprema) p['priprema'] = f.priprema;
    const min = this.broj(f.minCijena);
    const max = this.broj(f.maxCijena);
    if (min !== undefined) p['min'] = String(min);
    if (max !== undefined) p['max'] = String(max);
    if (this.minOcjena) p['ocjena'] = String(this.minOcjena);
    if (f.online) p['online'] = '1';
    if (f.lokacija) p['uzivo'] = '1';
    if (this.sortBy !== 'ocjena') p['sort'] = this.sortBy;
    return p;
  }

  private upisiUUrl() {
    const queryParams = this.parametriIzFiltera();
    this.lastUrlKey = this.urlKey((k) => queryParams[k] ?? null);
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams,
      replaceUrl: true,
    });
  }

  private urlKey(get: (k: string) => string | null): string {
    return URL_KLJUCEVI.map((k) => `${k}=${get(k) ?? ''}`).join('&');
  }

  private filterIzUrla(params: ParamMap): FilterOpcije {
    const tekst = (k: string) => params.get(k)?.trim() || undefined;
    const broj = (k: string) => {
      const v = params.get(k);
      if (v === null || v.trim() === '') return undefined;
      const n = Number(v);
      return Number.isFinite(n) ? n : undefined;
    };
    // Vrijednost iz URL-a svodimo na naziv iz liste ("matematika" -> "Matematika"),
    // da bi je select prepoznao
    const izListe = (v: string | undefined, lista: string[]) =>
      v ? lista.find((x) => normalizujTekst(x) === normalizujTekst(v)) ?? v : undefined;

    const nivo = params.get('nivo') as NivoObrazovanja | null;
    const priprema = params.get('priprema') as VrstaPripreme | null;
    const ocjena = broj('ocjena');
    return {
      pretraga: tekst('q'),
      predmet: izListe(tekst('predmet'), PREDMETI),
      instrument: izListe(tekst('instrument'), INSTRUMENTI),
      nivo: nivo && NIVOI.includes(nivo) ? nivo : undefined,
      grad: izListe(tekst('grad'), GRADOVI),
      priprema:
        priprema && PRIPREME.some((p) => p.value === priprema)
          ? priprema
          : undefined,
      minCijena: broj('min'),
      maxCijena: broj('max'),
      minOcjena: ocjena && ocjena > 0 ? Math.min(ocjena, 5) : undefined,
      online: params.get('online') === '1' || undefined,
      lokacija: params.get('uzivo') === '1' || undefined,
    };
  }
}
