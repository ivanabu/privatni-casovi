import { Component, DoCheck, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule, ToastController } from '@ionic/angular';
import { DataService } from '../../services/data.service';
import { Rezervacija, porukaGreske } from '../../models/models';
import { OnlineUputstvoService } from '../online-uputstvo/online-uputstvo.component';

/**
 * Dio kartice termina za online čas.
 * Nastavnik: polje za link (Zoom, Google Meet…). Učenik: dugme „Uđi u čas“ kad link postoji.
 * Adresu provjerava i server (Core.Validation.OnlineCasLink) — ovdje je samo brza provjera.
 */
@Component({
  selector: 'app-online-cas',
  standalone: true,
  imports: [CommonModule, FormsModule, IonicModule],
  template: `
    <div class="online-cas" *ngIf="r.online && aktivan">
      <!-- Nastavnik upisuje link -->
      <ng-container *ngIf="jeNastavnik; else ucenik">
        <div class="oc-top">
          <label class="oc-label" [attr.for]="'oc-link-' + r.id">
            <ion-icon name="videocam-outline"></ion-icon> Link za online čas
          </label>
          <button type="button" class="oc-kako" (click)="uputstvo()">
            <ion-icon name="information-circle-outline"></ion-icon> Kako
            funkcioniše?
          </button>
        </div>
        <div class="oc-row">
          <input
            class="oc-input"
            [id]="'oc-link-' + r.id"
            type="url"
            inputmode="url"
            autocomplete="off"
            maxlength="500"
            placeholder="https://meet.google.com/..."
            [(ngModel)]="linkUnos"
            (keyup.enter)="sacuvaj()"
          />
          <ion-button
            size="small"
            shape="round"
            [disabled]="cuvanje || !izmijenjen"
            (click)="sacuvaj()"
          >
            {{ !linkUnos.trim() && r.linkZaCas ? 'Ukloni' : 'Sačuvaj' }}
          </ion-button>
        </div>
        <p class="oc-hint">
          Zoom, Google Meet, Teams, Jitsi, Whereby, Webex ili Skype. Učenik
          dobija obavještenje čim sačuvate link.
        </p>
        <a
          *ngIf="r.linkZaCas"
          class="oc-open"
          [href]="r.linkZaCas"
          target="_blank"
          rel="noopener noreferrer"
          >Otvori čas ({{ host(r.linkZaCas) }})</a
        >
      </ng-container>

      <!-- Učenik ulazi u čas -->
      <ng-template #ucenik>
        <ng-container *ngIf="r.linkZaCas; else bezLinka">
          <a
            class="oc-btn"
            [href]="r.linkZaCas"
            target="_blank"
            rel="noopener noreferrer"
          >
            <ion-icon name="videocam-outline"></ion-icon> Uđi u čas
          </a>
          <span class="oc-host">{{ host(r.linkZaCas) }}</span>
        </ng-container>
        <ng-template #bezLinka>
          <p class="oc-hint oc-hint--wait">
            <ion-icon name="videocam-outline"></ion-icon>
            Online čas — nastavnik će ovdje dodati link za video poziv.
          </p>
        </ng-template>
        <button type="button" class="oc-kako oc-kako--ucenik" (click)="uputstvo()">
          <ion-icon name="information-circle-outline"></ion-icon> Kako
          funkcioniše?
        </button>
      </ng-template>
    </div>
  `,
  styles: [
    `
      .online-cas {
        margin: 4px 16px 12px;
        padding: 10px 12px;
        border-radius: 12px;
        background: #eff6ff;
        border: 1px solid #dbeafe;
      }
      .oc-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        flex-wrap: wrap;
        margin-bottom: 6px;
      }
      .oc-label {
        display: flex;
        align-items: center;
        gap: 6px;
        font-size: 0.8rem;
        font-weight: 600;
        color: #1e3a8a;
      }
      .oc-kako {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 0;
        border: 0;
        background: none;
        color: #2563eb;
        font: inherit;
        font-size: 0.75rem;
        font-weight: 600;
        cursor: pointer;
      }
      .oc-kako:hover {
        text-decoration: underline;
      }
      .oc-kako--ucenik {
        display: flex;
        margin-top: 8px;
      }
      .oc-row {
        display: flex;
        gap: 8px;
        align-items: center;
      }
      .oc-input {
        flex: 1;
        min-width: 0;
        border: 1px solid #cbd5e1;
        border-radius: 10px;
        padding: 8px 10px;
        font-size: 0.85rem;
        background: #fff;
        color: #111827;
      }
      .oc-input:focus {
        outline: 2px solid #93c5fd;
        border-color: #3b82f6;
      }
      .oc-hint {
        margin: 6px 0 0;
        font-size: 0.75rem;
        line-height: 1.35;
        color: #475569;
      }
      .oc-hint--wait {
        display: flex;
        align-items: center;
        gap: 6px;
        margin: 0;
        font-size: 0.82rem;
        color: #1e3a8a;
      }
      .oc-open {
        display: inline-block;
        margin-top: 6px;
        font-size: 0.8rem;
        color: #2563eb;
      }
      .oc-btn {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        background: #2563eb;
        color: #fff;
        text-decoration: none;
        font-weight: 600;
        font-size: 0.9rem;
        padding: 9px 16px;
        border-radius: 999px;
      }
      .oc-host {
        margin-left: 10px;
        font-size: 0.75rem;
        color: #64748b;
      }
    `,
  ],
})
export class OnlineCasComponent implements DoCheck {
  r!: Rezervacija;
  linkUnos = '';
  cuvanje = false;
  /** Link koji je polje posljednji put preuzelo iz rezervacije */
  private poznatiLink = '';

  @Input({ required: true }) set rezervacija(value: Rezervacija) {
    this.r = value;
    this.poznatiLink = value.linkZaCas ?? '';
    this.linkUnos = this.poznatiLink;
  }

  @Input() jeNastavnik = false;

  constructor(
    private data: DataService,
    private toastCtrl: ToastController,
    private uputstvoOnline: OnlineUputstvoService,
  ) {}

  /**
   * Link se može sačuvati i van ove kartice (npr. u prozoru poslije potvrde časa);
   * tada polje preuzima novi link, a ono što nastavnik upravo kuca ostaje netaknuto.
   */
  ngDoCheck() {
    const link = this.r?.linkZaCas ?? '';
    if (link !== this.poznatiLink) {
      this.poznatiLink = link;
      this.linkUnos = link;
    }
  }

  uputstvo() {
    this.uputstvoOnline.otvori(this.jeNastavnik ? 'nastavnik' : 'ucenik');
  }

  /** Link ima smisla samo dok čas nije prošao, otkazan ili istekao (isto pravilo kao na serveru). */
  get aktivan(): boolean {
    return (
      !this.r.naCekanju &&
      (this.r.status === 'na_cekanju' || this.r.status === 'potvrdjeno')
    );
  }

  get izmijenjen(): boolean {
    return this.linkUnos.trim() !== (this.r.linkZaCas ?? '');
  }

  host(link: string): string {
    try {
      return new URL(link).hostname.replace(/^www\./, '');
    } catch {
      return '';
    }
  }

  sacuvaj() {
    if (this.cuvanje || !this.izmijenjen) return;
    const link = this.linkUnos.trim();
    if (link && !/^https:\/\//i.test(link)) {
      this.poruka('Link mora počinjati sa https://', 'warning');
      return;
    }

    this.cuvanje = true;
    this.data.postaviLinkZaCas(this.r.id, link || null).subscribe({
      next: (sacuvana) => {
        this.cuvanje = false;
        this.r.linkZaCas = sacuvana.linkZaCas ?? null;
        this.poznatiLink = this.r.linkZaCas ?? '';
        this.linkUnos = this.poznatiLink;
        this.poruka(
          link ? 'Link je sačuvan. Učenik je obaviješten.' : 'Link je uklonjen.',
          'success',
        );
      },
      error: (err) => {
        this.cuvanje = false;
        this.poruka(porukaGreske(err, 'Link nije sačuvan.'), 'danger');
      },
    });
  }

  private async poruka(message: string, color: 'success' | 'warning' | 'danger') {
    const toast = await this.toastCtrl.create({ message, duration: 3000, color });
    toast.present();
  }
}
