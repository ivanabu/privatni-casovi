import {
  Component,
  OnInit,
  AfterViewInit,
  OnDestroy,
  ElementRef,
  ViewChild,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { DataService } from '../../services/data.service';
import { SeoService, SITE_NAME, SITE_URL } from '../../services/seo.service';
import { Nastavnik, INSTRUMENTI } from '../../models/models';
import { TeacherCardComponent } from '../../components/teacher-card/teacher-card.component';
import { InstallBannerComponent } from '../../components/install-banner/install-banner.component';

import { casoviPredmeta, slugify, uGradu } from '../../utils/seo-slug';
@Component({
  selector: 'app-home',
  standalone: true,
  imports: [
    InstallBannerComponent,
    CommonModule,
    RouterLink,
    FormsModule,
    IonicModule,
    TeacherCardComponent,
  ],
  templateUrl: './home.component.html',
  styleUrls: ['./home.component.scss'],
})
export class HomeComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('stepsSection', { static: false }) stepsSection?: ElementRef;
  private stepsObserver?: IntersectionObserver;
  searchQuery = '';
  topNastavnici: Nastavnik[] = [];
  popularnePretrage: { label: string; link: string[] }[] = [];
  private predmetiSaNastavnicima = new Set<string>();
  popularPredmeti = [
    { label: 'Matematika', value: 'Matematika' },
    { label: 'Engleski', value: 'Engleski jezik' },
    { label: 'Fizika', value: 'Fizika' },
    { label: 'Programiranje', value: 'Programiranje' },
    { label: 'Hemija', value: 'Hemija' },
  ];

  stats = {
    nastavnika: 0,
    predmeta: 0,
    gradova: 0,
    ocjena: '—',
  };

  categories = [
    { name: 'Matematika', icon: 'calculator-outline', color: '#6366f1' },
    { name: 'Fizika', icon: 'planet-outline', color: '#ec4899' },
    { name: 'Hemija', icon: 'flask-outline', color: '#14b8a6' },
    { name: 'Biologija', icon: 'leaf-outline', color: '#22c55e' },
    { name: 'Engleski jezik', icon: 'language-outline', color: '#f59e0b' },
    { name: 'Informatika', icon: 'laptop-outline', color: '#3b82f6' },
  ];

  instrumenti = INSTRUMENTI;

  private readonly KOFI_URL = 'https://ko-fi.com/privatnicasovi';

  donationAmounts = [2, 5, 10];
  selectedAmount: number | 'custom' = 5;
  customAmount: number | null = null;

  constructor(
    public auth: AuthService,
    private dataService: DataService,
    private router: Router,
    private seo: SeoService,
  ) {}

  ngOnInit() {
    this.seo.setPage({
      title: 'Privatni Časovi – pronađi nastavnika u Crnoj Gori',
      bezSufiksa: true,
      description:
        'Pronađite nastavnika za privatne časove u Crnoj Gori: matematika, engleski, programiranje, gitara i još mnogo predmeta. Uporedite cijene i ocjene i rezervišite termin online.',
      url: `${SITE_URL}/`,
    });
    this.seo.setJsonLd({
      '@context': 'https://schema.org',
      '@graph': [
        // Ime sajta za Google (isto kao og:site_name i sufiks naslova). SearchAction je izbačen jer
        // Google polje za pretragu u rezultatima više ne prikazuje.
        {
          '@type': 'WebSite',
          '@id': `${SITE_URL}/#website`,
          url: `${SITE_URL}/`,
          name: SITE_NAME,
          description:
            'Platforma za privatne časove u Crnoj Gori. Pronađite nastavnika za matematiku, engleski, programiranje i još mnogo predmeta.',
          inLanguage: 'sr-ME',
          publisher: { '@id': `${SITE_URL}/#organization` },
        },
        // Organization, a ne LocalBusiness: LocalBusiness je za mjesto koje kupci posjećuju (adresa, radno vrijeme)
        {
          '@type': 'Organization',
          '@id': `${SITE_URL}/#organization`,
          name: SITE_NAME,
          url: `${SITE_URL}/`,
          logo: `${SITE_URL}/assets/icons/icon-512x512.png`,
          image: `${SITE_URL}/assets/icons/og-image.png`,
          description:
            'Online platforma koja povezuje nastavnike i učenike za privatne časove u Crnoj Gori.',
          areaServed: {
            '@type': 'Country',
            name: 'Montenegro',
          },
        },
      ],
    });
    this.dataService.getNastavnici().subscribe((data) => {
      this.predmetiSaNastavnicima = new Set(data.flatMap((n) => n.predmeti));
      this.popularnePretrage = this.buildPopularnePretrage(data);
      // Kopija — lista je zajednički keš u DataService i ne smije se mijenjati na mjestu
      this.topNastavnici = [...data]
        .sort((a, b) => b.ocjena - a.ocjena || b.brojRecenzija - a.brojRecenzija)
        .slice(0, 4);

      this.stats.nastavnika = data.length;
      this.stats.predmeta = new Set(
        data.flatMap((n) => [...(n.predmeti || []), ...(n.instrumenti || [])]),
      ).size;
      this.stats.gradova = new Set(
        data.map((n) => n.grad).filter(Boolean),
      ).size;
      const rated = data.filter((n) => n.ocjena > 0);
      this.stats.ocjena = rated.length
        ? (rated.reduce((s, n) => s + n.ocjena, 0) / rated.length).toFixed(1)
        : '—';
    });
  }

  ngAfterViewInit() {
    const el = this.stepsSection?.nativeElement;
    if (!el) return;
    this.stepsObserver = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          el.classList.add('steps-visible');
          this.stepsObserver?.disconnect();
        }
      },
      { threshold: 0.1 },
    );
    this.stepsObserver.observe(el);
  }

  ngOnDestroy() {
    this.stepsObserver?.disconnect();
  }

  goToSearch() {
    const q = this.searchQuery.trim();
    this.router.navigate(['/nastavnici'], {
      queryParams: q ? { q } : {},
    });
  }

  /** Predmet sa nastavnicima ima svoju stranicu /casovi/:predmet, ostali idu na filter liste */
  predmetLink(predmet: string): string[] {
    return this.predmetiSaNastavnicima.has(predmet)
      ? ['/casovi', slugify(predmet)]
      : ['/nastavnici'];
  }

  predmetQuery(predmet: string): Record<string, string> | null {
    return this.predmetiSaNastavnicima.has(predmet) ? null : { predmet };
  }

  private buildPopularnePretrage(data: Nastavnik[]) {
    const brojac = new Map<string, { predmet: string; grad: string; n: number }>();
    for (const n of data) {
      if (!n.grad) continue;
      for (const p of n.predmeti) {
        const key = `${p}|${n.grad}`;
        const e = brojac.get(key) ?? { predmet: p, grad: n.grad, n: 0 };
        e.n++;
        brojac.set(key, e);
      }
    }
    return Array.from(brojac.values())
      .sort((a, b) => b.n - a.n)
      .slice(0, 12)
      .map((e) => ({
        label: `${casoviPredmeta(e.predmet).replace('Privatni časovi', 'Časovi')} ${uGradu(e.grad)}`,
        link: ['/casovi', slugify(e.predmet), slugify(e.grad)],
      }));
  }

  searchPredmet(predmet: string) {
    this.router.navigate(['/nastavnici'], { queryParams: { predmet } });
  }

  searchInstrument(instrument: string) {
    this.router.navigate(['/nastavnici'], { queryParams: { instrument } });
  }

  selectAmount(amt: number | 'custom') {
    this.selectedAmount = amt;
    if (amt !== 'custom') this.customAmount = null;
  }

  getDisplayAmount(): string {
    if (this.selectedAmount === 'custom') {
      return this.customAmount ? `${this.customAmount}€` : '';
    }
    return `${this.selectedAmount}€`;
  }

  openDonation() {
    const amount =
      this.selectedAmount === 'custom'
        ? this.customAmount
        : this.selectedAmount;

    if (!amount || amount < 1) {
      alert('Unesite iznos donacije.');
      return;
    }

    window.open(this.KOFI_URL, '_blank', 'noopener,noreferrer');
  }
}
