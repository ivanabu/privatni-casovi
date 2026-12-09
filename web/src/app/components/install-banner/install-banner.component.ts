import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';
import { InstallService } from '../../services/install.service';

const ZATVOREN_KLJUC = 'install_baner_zatvoren';

/** Poziv za instalaciju na početnoj stranici; nestaje kad se aplikacija instalira ili korisnik ga zatvori. */
@Component({
  selector: 'app-install-banner',
  standalone: true,
  imports: [CommonModule, IonicModule],
  template: `
    <div class="install-banner" *ngIf="install.mozeSeInstalirati && !zatvoren">
      <img src="assets/icons/icon-192x192.png" alt="" width="44" height="44" />
      <div class="install-banner__tekst">
        <strong>Instalirajte aplikaciju</strong>
        <span>{{
          install.jeIos
            ? 'Brže otvaranje, rad bez interneta i obavještenja o porukama.'
            : 'Brže otvaranje i rad bez interneta.'
        }}</span>
      </div>
      <ion-button size="small" shape="round" (click)="install.instaliraj()">
        Instaliraj
      </ion-button>
      <button type="button" class="install-banner__zatvori" aria-label="Zatvori" (click)="zatvori()">
        <ion-icon name="close-outline"></ion-icon>
      </button>
    </div>
  `,
  styles: [
    `
      :host {
        display: block;
        padding: 0 16px;
      }
      .install-banner {
        display: flex;
        align-items: center;
        gap: 12px;
        max-width: var(--app-max-width, 1200px);
        margin: 16px auto;
        padding: 12px 8px 12px 14px;
        background: #fff;
        border: 1px solid #e2e8f0;
        border-radius: 16px;
        box-shadow: var(--app-card-shadow);
      }
      .install-banner img {
        flex: 0 0 auto;
        border-radius: 10px;
      }
      .install-banner__tekst {
        flex: 1 1 auto;
        display: flex;
        flex-direction: column;
        font-size: 0.85rem;
        color: #475569;
        line-height: 1.35;
      }
      .install-banner__tekst strong {
        color: #0f172a;
        font-size: 0.95rem;
      }
      .install-banner__zatvori {
        border: 0;
        background: transparent;
        color: #94a3b8;
        font-size: 1.3rem;
        padding: 4px;
        cursor: pointer;
        display: flex;
      }
    `,
  ],
})
export class InstallBannerComponent {
  zatvoren = this.procitajZatvoren();

  constructor(public install: InstallService) {}

  zatvori() {
    this.zatvoren = true;
    try {
      localStorage.setItem(ZATVOREN_KLJUC, '1');
    } catch {
      /* localStorage nedostupan */
    }
  }

  private procitajZatvoren(): boolean {
    try {
      return localStorage.getItem(ZATVOREN_KLJUC) === '1';
    } catch {
      return false;
    }
  }
}
