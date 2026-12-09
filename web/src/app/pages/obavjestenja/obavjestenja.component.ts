import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { Obavjestenje, ObavjestenjaService } from '../../services/obavjestenja.service';
import { SeoService } from '../../services/seo.service';

/** Obavještenja koja šalje tim aplikacije (novosti, nove funkcije…). */
@Component({
  selector: 'app-obavjestenja',
  standalone: true,
  imports: [CommonModule, IonicModule, RouterLink],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start" class="page-menu-trigger">
          <ion-menu-button></ion-menu-button>
        </ion-buttons>
        <ion-title>Obavještenja</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content>
      <ion-refresher slot="fixed" (ionRefresh)="ucitaj($event)">
        <ion-refresher-content></ion-refresher-content>
      </ion-refresher>

      <div class="ob-lista">
        <div *ngIf="ucitavanje" class="ob-prazno"><ion-spinner name="crescent"></ion-spinner></div>

        <div *ngIf="!ucitavanje && greska" class="ob-prazno">
          <ion-icon name="cloud-offline-outline"></ion-icon>
          <p>Obavještenja nisu učitana. Provjerite internet konekciju.</p>
        </div>

        <div *ngIf="!ucitavanje && !greska && !stavke.length" class="ob-prazno">
          <ion-icon name="notifications-outline"></ion-icon>
          <p>Još nema obavještenja.</p>
          <p class="ob-podnaslov">Ovdje stižu potvrde i promjene termina, kao i novosti iz aplikacije.</p>
        </div>

        <article class="ob-kartica" *ngFor="let o of stavke" [class.ob-kartica--novo]="o.novo">
          <div class="ob-kartica__glava">
            <span class="ob-ikona" [class.ob-ikona--licno]="o.licno">
              <ion-icon [name]="o.licno ? 'calendar-outline' : 'megaphone-outline'"></ion-icon>
            </span>
            <h2>{{ o.naslov }}</h2>
            <ion-badge *ngIf="o.novo" color="primary">Novo</ion-badge>
          </div>
          <time>{{ o.datum | date: (o.licno ? 'dd.MM.yyyy. HH:mm' : 'dd.MM.yyyy.') }}</time>
          <p>{{ o.sadrzaj }}</p>
          <ng-container *ngIf="o.link">
            <a *ngIf="jeInterni(o.link)" class="ob-dugme" [routerLink]="o.link">
              {{ o.linkTekst || 'Saznajte više' }}
            </a>
            <a *ngIf="!jeInterni(o.link)" class="ob-dugme" [href]="o.link" target="_blank" rel="noopener noreferrer">
              {{ o.linkTekst || 'Saznajte više' }} <ion-icon name="open-outline"></ion-icon>
            </a>
          </ng-container>
        </article>
      </div>
    </ion-content>
  `,
  styles: [
    `
      .ob-lista { max-width: 760px; margin: 0 auto; padding: 16px 16px calc(var(--mobile-tab-bar-offset, 0px) + 24px); }
      .ob-prazno { text-align: center; color: #64748b; padding: 48px 16px; }
      .ob-prazno ion-icon { font-size: 48px; color: #cbd5e1; }
      .ob-podnaslov { font-size: 0.85rem; color: #94a3b8; margin: 4px 0 0; }
      .ob-kartica { background: #fff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 18px 20px; margin-bottom: 12px; }
      .ob-kartica--novo { border-color: rgba(var(--ion-color-primary-rgb), 0.45); box-shadow: 0 4px 18px rgba(12, 110, 189, 0.08); }
      .ob-kartica__glava { display: flex; align-items: flex-start; gap: 12px; }
      .ob-kartica h2 { flex: 1 1 auto; min-width: 0; margin: 0; font-size: 1.05rem; font-weight: 700; color: #0f172a;
        overflow-wrap: anywhere; }
      /* Dugi naslov ne smije da istisne oznaku "Novo" van kartice */
      .ob-kartica__glava ion-badge { flex: 0 0 auto; white-space: nowrap; }
      .ob-ikona { flex: 0 0 auto; width: 32px; height: 32px; border-radius: 10px; display: flex; align-items: center;
        justify-content: center; background: #fff7ed; color: #ea580c; font-size: 18px; }
      .ob-ikona--licno { background: #eff6ff; color: var(--ion-color-primary); }
      .ob-kartica time { display: block; font-size: 0.8rem; color: #94a3b8; margin: 4px 0 10px 44px; }
      .ob-kartica p { margin-left: 44px !important; }
      .ob-dugme { margin-left: 44px; }
      .ob-kartica p { margin: 0; color: #475569; line-height: 1.55; white-space: pre-line; }
      .ob-dugme { display: inline-flex; align-items: center; gap: 6px; margin-top: 14px; padding: 8px 16px; border-radius: 999px;
        background: var(--ion-color-primary); color: #fff; font-weight: 600; font-size: 0.9rem; text-decoration: none; }
    `,
  ],
})
export class ObavjestenjaComponent {
  stavke: Obavjestenje[] = [];
  ucitavanje = true;
  greska = false;

  constructor(
    private obavjestenja: ObavjestenjaService,
    private seo: SeoService,
  ) {}

  ionViewWillEnter() {
    this.seo.setPage({ title: 'Obavještenja', noindex: true });
    this.ucitaj();
  }

  ucitaj(event?: CustomEvent) {
    this.obavjestenja.getMoja().subscribe({
      next: (stavke) => {
        this.stavke = stavke;
        this.ucitavanje = false;
        this.greska = false;
        (event?.target as HTMLIonRefresherElement | undefined)?.complete();
        // Otvorena stranica = pregledano; oznaka "Novo" ostaje vidljiva do sljedećeg ulaska
        if (stavke.some((s) => s.novo)) this.obavjestenja.oznaciProcitano();
      },
      error: () => {
        this.ucitavanje = false;
        this.greska = !this.stavke.length;
        (event?.target as HTMLIonRefresherElement | undefined)?.complete();
      },
    });
  }

  jeInterni(link: string): boolean {
    return link.startsWith('/') && !link.startsWith('//');
  }
}
