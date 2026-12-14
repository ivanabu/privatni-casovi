import { Injectable, Inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { DOCUMENT } from '@angular/common';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs/operators';

// Jedno ime brenda svuda (naslovi, og:site_name, JSON-LD) — po njemu Google bira ime sajta u rezultatima
export const SITE_NAME = 'Privatni Časovi';
export const SITE_URL = 'https://www.privatnicasovi.me';
const DEFAULT_DESCRIPTION =
  'Pronađite nastavnika za privatne časove u Crnoj Gori. Matematika, engleski, programiranje, gitara i još mnogo predmeta. Brzo, lako, pouzdano.';
const DEFAULT_IMAGE = `${SITE_URL}/assets/icons/og-image.png`;

export interface SeoStranica {
  title: string;
  description?: string;
  url?: string;
  image?: string;
  type?: 'website' | 'profile' | 'article';
  noindex?: boolean;
  /** true: naslov se koristi kakav jeste, bez " | Privatni Časovi" (početna već počinje imenom). */
  bezSufiksa?: boolean;
}

@Injectable({ providedIn: 'root' })
export class SeoService {
  /**
   * SEO podaci svake posjećene adrese. Ionic drži ranije stranice žive u steku, pa se pri
   * povratku nazad njihov ngOnInit ne pokreće ponovo — bez ovoga bi naslov taba, canonical
   * i JSON-LD ostali od stranice sa koje se korisnik vratio.
   */
  private readonly poAdresi = new Map<string, { stranica: SeoStranica; jsonLd?: object }>();

  constructor(
    private title: Title,
    private meta: Meta,
    @Inject(DOCUMENT) private doc: Document,
    private router: Router,
  ) {
    this.router.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
      .subscribe(() => {
        const zapis = this.poAdresi.get(this.adresa());
        if (!zapis) return; // prva posjeta: stranica sama postavlja svoje podatke
        this.primijeni(zapis.stranica);
        if (zapis.jsonLd) this.upisiJsonLd(zapis.jsonLd);
      });
  }

  /**
   * Set page title, description and Open Graph tags.
   * Call from ngOnInit of each page component.
   */
  setPage(opts: SeoStranica): void {
    this.poAdresi.set(this.adresa(), { stranica: opts });
    this.primijeni(opts);
  }

  /** Putanja trenutne rute (bez ?upita i #). Router je zna odmah; adresa u browseru se mijenja tek na kraju navigacije. */
  private adresa(): string {
    return this.router.url.split(/[?#]/)[0] || '/';
  }

  private primijeni(opts: SeoStranica): void {
    const fullTitle = opts.bezSufiksa ? opts.title : `${opts.title} | ${SITE_NAME}`;
    const description = opts.description ?? DEFAULT_DESCRIPTION;
    const putanja = this.adresa();
    const url = opts.url ?? SITE_URL + (putanja === '/' ? '' : putanja);
    const image = opts.image ?? DEFAULT_IMAGE;
    const type = opts.type ?? 'website';

    this.title.setTitle(fullTitle);
    // JSON-LD prethodne stranice ne smije ostati (stranica koja ga ima postavlja ga poslije setPage)
    this.removeJsonLd();

    const tags: { name?: string; property?: string; content: string }[] = [
      { name: 'description', content: description },
      {
        name: 'robots',
        content: opts.noindex ? 'noindex, nofollow' : 'index, follow',
      },
      // Open Graph
      { property: 'og:title', content: fullTitle },
      { property: 'og:description', content: description },
      { property: 'og:url', content: url },
      { property: 'og:image', content: image },
      { property: 'og:type', content: type },
      { property: 'og:site_name', content: SITE_NAME },
      { property: 'og:locale', content: 'sr_ME' },
      // Twitter
      { name: 'twitter:card', content: 'summary_large_image' },
      { name: 'twitter:title', content: fullTitle },
      { name: 'twitter:description', content: description },
      { name: 'twitter:image', content: image },
    ];

    tags.forEach((t) => {
      if (t.property) {
        const existing = this.meta.getTag(`property='${t.property}'`);
        if (existing) {
          this.meta.updateTag({ property: t.property, content: t.content });
        } else {
          this.meta.addTag({ property: t.property, content: t.content });
        }
      } else if (t.name) {
        this.meta.updateTag({ name: t.name, content: t.content });
      }
    });

    // meta keywords Google ne koristi već godinama, pa ih ne postavljamo
    this.setCanonical(url);
  }

  /** Inject or update a JSON-LD structured data block. */
  setJsonLd(data: object): void {
    const zapis = this.poAdresi.get(this.adresa());
    if (zapis) zapis.jsonLd = data;
    this.upisiJsonLd(data);
  }

  private upisiJsonLd(data: object): void {
    const id = 'structured-data';
    let el = this.doc.getElementById(id) as HTMLScriptElement | null;
    if (!el) {
      el = this.doc.createElement('script');
      el.id = id;
      el.type = 'application/ld+json';
      this.doc.head.appendChild(el);
    }
    el.textContent = JSON.stringify(data);
  }

  removeJsonLd(): void {
    const el = this.doc.getElementById('structured-data');
    if (el) el.remove();
  }

  private setCanonical(url: string): void {
    // Uvijek isti <link rel="canonical"> — dva canonical taga Google ignoriše.
    let el = this.doc.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!el) {
      el = this.doc.createElement('link');
      el.setAttribute('rel', 'canonical');
      this.doc.head.appendChild(el);
    }
    el.setAttribute('href', url);
  }
}
