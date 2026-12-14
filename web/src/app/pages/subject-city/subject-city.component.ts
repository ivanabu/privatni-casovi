import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { Subject, combineLatest } from 'rxjs';
import { takeUntil, take } from 'rxjs/operators';
import { DataService } from '../../services/data.service';
import { SeoService, SITE_URL } from '../../services/seo.service';
import { GRADOVI, Nastavnik } from '../../models/models';
import { TeacherCardComponent } from '../../components/teacher-card/teacher-card.component';
import { casoviPredmeta, slugify, uGradu } from '../../utils/seo-slug';
import {
  PREDMET_SADRZAJ,
  PredmetSadrzaj,
} from '../../utils/predmet-sadrzaj';

interface SeoLink {
  label: string;
  link: string[];
}

// Landing stranice za pretrage tipa "časovi matematike podgorica":
// /casovi/:predmet i /casovi/:predmet/:grad
const POZNATI_GRADOVI = new Set([...GRADOVI, 'Plav', 'Zeta'].map((g) => slugify(g)));
const JE_POZNAT_GRAD = (grad: string) => !!grad && POZNATI_GRADOVI.has(slugify(grad));

@Component({
  selector: 'app-subject-city',
  standalone: true,
  imports: [CommonModule, RouterLink, IonicModule, TeacherCardComponent],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button defaultHref="/nastavnici" text=""></ion-back-button>
        </ion-buttons>
        <ion-title>{{ predmet || 'Privatni časovi' }}</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content>
      <div class="landing">
        <div *ngIf="loading" class="loading-state">
          <ion-spinner name="crescent"></ion-spinner>
        </div>

        <div *ngIf="!loading && greskaUcitavanja" class="loading-state">
          <p>Stranicu trenutno nije moguće učitati. Provjerite internet konekciju.</p>
          <ion-button shape="round" (click)="pokusajPonovo()">Pokušaj ponovo</ion-button>
        </div>

        <ng-container *ngIf="!loading && !greskaUcitavanja">
          <nav class="breadcrumbs" aria-label="Putanja">
            <a routerLink="/">Početna</a>
            <span>/</span>
            <a [routerLink]="['/casovi', predmetSlug]">{{ predmet }}</a>
            <ng-container *ngIf="grad">
              <span>/</span>
              <span>{{ grad }}</span>
            </ng-container>
          </nav>

          <h1>{{ heading }}</h1>
          <p class="intro">{{ intro }}</p>

          <div class="stats">
            <div>
              <strong>{{ nastavnici.length }}</strong>
              <span>{{ nastavnikLabel(nastavnici.length) }}</span>
            </div>
            <div *ngIf="minCijena !== null">
              <strong>{{ minCijena }}–{{ maxCijena }} €</strong>
              <span>po satu</span>
            </div>
            <div *ngIf="brojOnline > 0">
              <strong>{{ brojOnline }}</strong>
              <span>drži i online</span>
            </div>
          </div>

          <app-teacher-card
            *ngFor="let t of nastavnici"
            [teacher]="t"
          ></app-teacher-card>

          <ng-container *ngIf="onlineIzDrugihGradova.length">
            <h2>Online časovi {{ predmetGenitivSufiks }}</h2>
            <p class="hint">
              Nastavnici iz drugih gradova koji drže časove online.
            </p>
            <app-teacher-card
              *ngFor="let t of onlineIzDrugihGradova"
              [teacher]="t"
            ></app-teacher-card>
          </ng-container>

          <!-- Jedinstven tekst o predmetu: cijeli na /casovi/:predmet, kratko na stranicama grada -->
          <section class="o-predmetu" *ngIf="sadrzaj">
            <h2>O časovima {{ predmetGenitivSufiks }}</h2>
            <ng-container *ngIf="!grad; else kratko">
              <p *ngFor="let p of sadrzaj.uvod">{{ p }}</p>
              <h3>Šta obuhvataju časovi</h3>
              <dl>
                <ng-container *ngFor="let t of sadrzaj.teme">
                  <dt>{{ t.nivo }}</dt>
                  <dd>{{ t.opis }}</dd>
                </ng-container>
              </dl>
            </ng-container>
            <ng-template #kratko>
              <p>{{ sadrzaj.uvod[0] }}</p>
              <a [routerLink]="['/casovi', predmetSlug]" class="vise">
                Više o časovima {{ predmetGenitivSufiks }} →
              </a>
            </ng-template>
          </section>

          <section class="seo-links" *ngIf="gradLinks.length">
            <h2>{{ predmet }} – drugi gradovi</h2>
            <a *ngFor="let l of gradLinks" [routerLink]="l.link">{{
              l.label
            }}</a>
          </section>

          <section class="seo-links" *ngIf="predmetLinks.length">
            <h2>Drugi predmeti{{ grad ? ' ' + uGradu(grad) : '' }}</h2>
            <a *ngFor="let l of predmetLinks" [routerLink]="l.link">{{
              l.label
            }}</a>
          </section>

          <div class="all-link">
            <ion-button routerLink="/nastavnici" fill="outline" shape="round">
              Svi nastavnici i filteri
            </ion-button>
          </div>
        </ng-container>
      </div>
    </ion-content>
  `,
  styles: [
    `
      ion-toolbar {
        --background: #fff;
      }
      .landing {
        max-width: var(--app-max-width);
        margin: 0 auto;
        padding: 16px var(--app-gutter) 48px;
      }
      .loading-state {
        display: flex;
        justify-content: center;
        padding: 48px 0;
      }
      .breadcrumbs {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        font-size: 0.85rem;
        color: var(--ion-color-medium);
        margin-bottom: 12px;
      }
      .breadcrumbs a {
        color: var(--ion-color-primary);
        text-decoration: none;
      }
      h1 {
        font-size: 1.6rem;
        font-weight: 800;
        line-height: 1.25;
        margin: 0 0 8px;
        color: #0f172a;
      }
      h2 {
        font-size: 1.15rem;
        font-weight: 700;
        margin: 28px 0 8px;
        color: #0f172a;
      }
      .intro,
      .hint {
        color: #475569;
        line-height: 1.55;
        margin: 0 0 16px;
      }
      .stats {
        display: flex;
        flex-wrap: wrap;
        gap: 12px;
        margin-bottom: 8px;
      }
      .stats div {
        display: flex;
        flex-direction: column;
        padding: 10px 14px;
        border-radius: 12px;
        background: rgba(var(--ion-color-primary-rgb), 0.06);
        min-width: 110px;
      }
      .stats strong {
        font-size: 1.1rem;
        color: var(--ion-color-primary);
      }
      .stats span {
        font-size: 0.8rem;
        color: #475569;
      }
      .o-predmetu p {
        color: #334155;
        line-height: 1.65;
        margin: 0 0 12px;
      }
      .o-predmetu h3 {
        font-size: 1rem;
        font-weight: 700;
        margin: 20px 0 8px;
        color: #0f172a;
      }
      .o-predmetu dl {
        margin: 0;
        display: grid;
        gap: 10px;
      }
      .o-predmetu dt {
        font-weight: 700;
        color: var(--ion-color-primary);
      }
      .o-predmetu dd {
        margin: 2px 0 0;
        color: #475569;
        line-height: 1.55;
      }
      .o-predmetu .vise {
        color: var(--ion-color-primary);
        font-weight: 600;
        text-decoration: none;
      }
      .seo-links {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }
      .seo-links h2 {
        flex-basis: 100%;
      }
      .seo-links a {
        padding: 8px 14px;
        border-radius: 999px;
        border: 1px solid #e2e8f0;
        background: #fff;
        color: #334155;
        text-decoration: none;
        font-size: 0.9rem;
      }
      .seo-links a:hover {
        border-color: var(--ion-color-primary);
        color: var(--ion-color-primary);
      }
      .all-link {
        margin-top: 32px;
        text-align: center;
      }
    `,
  ],
})
export class SubjectCityComponent implements OnInit, OnDestroy {
  loading = true;
  predmet = '';
  predmetSlug = '';
  grad: string | null = null;
  heading = '';
  intro = '';
  nastavnici: Nastavnik[] = [];
  onlineIzDrugihGradova: Nastavnik[] = [];
  minCijena: number | null = null;
  maxCijena: number | null = null;
  brojOnline = 0;
  gradLinks: SeoLink[] = [];
  predmetLinks: SeoLink[] = [];
  sadrzaj: PredmetSadrzaj | null = null;
  readonly uGradu = uGradu;
  private readonly destroy$ = new Subject<void>();

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private data: DataService,
    private seo: SeoService,
  ) {}

  /** Lista nastavnika nije učitana (server/mreža) — to nije isto što i "stranica ne postoji". */
  greskaUcitavanja = false;

  ngOnInit() {
    // Ista komponenta se ponovo koristi pri prelasku sa /casovi/a na /casovi/b
    combineLatest([this.route.paramMap, this.data.getNastavnici()])
      .pipe(takeUntil(this.destroy$))
      .subscribe(([params, svi]) => {
        this.build(svi, params.get('predmet') ?? '', params.get('grad'));
      });
  }

  pokusajPonovo() {
    this.loading = true;
    this.greskaUcitavanja = false;
    const params = this.route.snapshot.paramMap;
    this.data
      .getNastavnici()
      .pipe(take(1), takeUntil(this.destroy$))
      .subscribe((svi) => this.build(svi, params.get('predmet') ?? '', params.get('grad')));
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }

  get predmetGenitivSufiks(): string {
    return casoviPredmeta(this.predmet).replace(/^Privatni časovi:? ?/, '');
  }

  nastavnikLabel(n: number): string {
    return n % 10 === 1 && n % 100 !== 11 ? 'nastavnik' : 'nastavnika';
  }

  private build(svi: Nastavnik[], predmetSlug: string, gradSlug: string | null) {
    const predmet = this.findBySlug(
      svi.flatMap((n) => n.predmeti),
      predmetSlug,
    );
    // Samo gradovi sa liste (isto pravilo kao sitemap na backendu): grad je slobodan tekst
    // u profilu, pa bi inače bilo koji upisani tekst postao javna, indeksirana stranica
    const grad = gradSlug
      ? this.findBySlug(
          svi.map((n) => n.grad || '').filter((g) => JE_POZNAT_GRAD(g)),
          gradSlug,
        )
      : null;

    const zaPredmet = predmet
      ? svi.filter((n) => n.predmeti.includes(predmet))
      : [];
    const lista = grad ? zaPredmet.filter((n) => n.grad === grad) : zaPredmet;

    if (svi.length === 0 && this.data.nastavniciLoadFailed) {
      // Privremena greška servera/mreže: 404 bi Google-u poručio "noindex" za ovu stranicu
      this.greskaUcitavanja = true;
      this.loading = false;
      return;
    }

    if (!predmet || (gradSlug && !grad) || lista.length === 0) {
      this.router.navigate(['/404'], { skipLocationChange: true });
      return;
    }

    this.predmet = predmet;
    this.predmetSlug = slugify(predmet);
    this.sadrzaj = PREDMET_SADRZAJ[predmet] ?? null;
    this.grad = grad;
    this.nastavnici = [...lista].sort((a, b) => b.ocjena - a.ocjena);
    this.onlineIzDrugihGradova = grad
      ? zaPredmet.filter((n) => n.online && n.grad !== grad)
      : [];

    const cijene = lista.map((n) => n.cijenaPoSatu).filter((c) => c > 0);
    this.minCijena = cijene.length ? Math.min(...cijene) : null;
    this.maxCijena = cijene.length ? Math.max(...cijene) : null;
    this.brojOnline = lista.filter((n) => n.online).length;

    const gdje = grad ? uGradu(grad) : 'u Crnoj Gori';
    this.heading = `${casoviPredmeta(predmet)} ${gdje}`;
    this.intro = this.buildIntro(lista.length, gdje);

    this.gradLinks = this.unique(zaPredmet.map((n) => n.grad || ''))
      .filter((g) => g && g !== grad)
      .map((g) => ({
        label: `${predmet} ${uGradu(g)}`,
        link: ['/casovi', this.predmetSlug, slugify(g)],
      }));
    const uIstomGradu = grad ? svi.filter((n) => n.grad === grad) : svi;
    this.predmetLinks = this.unique(uIstomGradu.flatMap((n) => n.predmeti))
      .filter((p) => p !== predmet)
      .map((p) => ({
        label: p,
        link: grad ? ['/casovi', slugify(p), slugify(grad)] : ['/casovi', slugify(p)],
      }));

    this.setSeo(gdje);
    this.loading = false;
  }

  private buildIntro(broj: number, gdje: string): string {
    const parts = [
      `Pronađite nastavnika za ${casoviPredmeta(this.predmet).replace('Privatni časovi', 'privatne časove')} ${gdje}.`,
      `Na platformi Privatni Časovi trenutno je ${broj} ${this.nastavnikLabel(broj)} za ovaj predmet` +
        (this.minCijena !== null
          ? `, sa cijenom od ${this.minCijena} do ${this.maxCijena} € po satu.`
          : '.'),
      'Pogledajte profile, ocjene i recenzije, pa rezervišite termin direktno online.',
    ];
    return parts.join(' ');
  }

  private setSeo(gdje: string) {
    // Podaci su stigli kasnije: ako je korisnik u međuvremenu otišao na drugu stranicu,
    // njen naslov i canonical ne smiju se pregaziti podacima ove
    if (!this.router.url.startsWith('/casovi/')) return;
    const path = this.grad
      ? `/casovi/${this.predmetSlug}/${slugify(this.grad)}`
      : `/casovi/${this.predmetSlug}`;
    const url = SITE_URL + path;
    const cijena =
      this.minCijena !== null ? ` Cijene od ${this.minCijena}€/h.` : '';
    this.seo.setPage({
      title: this.heading,
      description:
        `${this.heading}: ${this.nastavnici.length} ${this.nastavnikLabel(this.nastavnici.length)} sa ocjenama i recenzijama.` +
        `${cijena} Rezervišite čas online.`,
      url,
    });

    const breadcrumbs = [
      { name: 'Početna', item: SITE_URL },
      { name: this.predmet, item: `${SITE_URL}/casovi/${this.predmetSlug}` },
    ];
    if (this.grad) breadcrumbs.push({ name: this.grad, item: url });
    this.seo.setJsonLd({
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'BreadcrumbList',
          itemListElement: breadcrumbs.map((b, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            name: b.name,
            item: b.item,
          })),
        },
        {
          '@type': 'ItemList',
          name: `${this.heading}`,
          itemListElement: this.nastavnici.map((n, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            url: `${SITE_URL}/nastavnik/${n.id}`,
            name: `${n.ime} ${n.prezime}`,
          })),
        },
      ],
    });
  }

  private findBySlug(values: string[], slug: string): string | null {
    return values.find((v) => v && slugify(v) === slug) ?? null;
  }

  private unique(values: string[]): string[] {
    return Array.from(new Set(values)).sort((a, b) => a.localeCompare(b, 'sr'));
  }
}
