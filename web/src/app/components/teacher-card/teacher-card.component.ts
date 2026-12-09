import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import {
  Nastavnik,
  NivoObrazovanja,
  VrstaPripreme,
  cijenaZaNivo,
} from '../../models/models';
import { StarRatingComponent } from '../star-rating/star-rating.component';

@Component({
  selector: 'app-teacher-card',
  standalone: true,
  imports: [CommonModule, RouterLink, IonicModule, StarRatingComponent],
  template: `
    <!-- Pravi <a href> link, da Google kroz listu otkrije profile nastavnika -->
    <a
      [routerLink]="['/nastavnik', teacher.id]"
      class="teacher-card-link"
      [attr.aria-label]="teacher.ime + ' ' + teacher.prezime"
    >
    <ion-card class="teacher-card">
      <ion-card-content>
        <div class="card-top">
          <div class="avatar-section">
            <div class="avatar" [style.background]="getAvatarColor()">
              {{ teacher.ime[0] }}{{ teacher.prezime[0] }}
            </div>
            <ion-badge
              color="success"
              class="verified-badge"
              *ngIf="teacher.verifikovan"
            >
              <ion-icon name="checkmark-circle"></ion-icon>
            </ion-badge>
          </div>
          <div class="info-section">
            <h2 class="teacher-name">
              {{ teacher.ime }} {{ teacher.prezime }}
            </h2>
            <div class="teacher-location">
              <ion-icon name="location-outline"></ion-icon>
              <span class="cap-first">{{ teacher.grad }}</span>
              <span *ngIf="teacher.dioGrada"
                >, <span class="cap-first">{{ teacher.dioGrada }}</span></span
              >
            </div>
            <app-star-rating
              [value]="teacher.ocjena"
              [showValue]="true"
              [reviewCount]="teacher.brojRecenzija"
              [size]="16"
            ></app-star-rating>
          </div>
          <div class="price-badge" *ngIf="cijena > 0; else bezCijene">
            <span class="price-from" *ngIf="!imaCijenuZaNivo">od</span>
            <span class="price">€{{ cijena }}</span>
            <span class="per-hour">/sat</span>
          </div>
          <ng-template #bezCijene>
            <div class="price-badge">
              <span class="price-from">Cijena na upit</span>
            </div>
          </ng-template>
        </div>

        <div class="subjects-row">
          <ion-chip
            *ngFor="let predmet of teacher.predmeti"
            size="small"
            color="primary"
            outline="true"
          >
            <ion-label>{{ predmet }}</ion-label>
          </ion-chip>
        </div>

        <div class="subjects-row" *ngIf="teacher.instrumenti?.length">
          <ion-chip
            *ngFor="let instrument of teacher.instrumenti"
            size="small"
            color="secondary"
            outline="true"
          >
            <ion-label>{{ instrument }}</ion-label>
          </ion-chip>
        </div>

        <div class="levels-row">
          <span class="level-tag" *ngFor="let nivo of teacher.nivoi">
            {{ getNivoLabel(nivo) }}
          </span>
        </div>

        <p class="teacher-desc">
          {{ teacher.opis | slice: 0 : 120
          }}{{ teacher.opis.length > 120 ? '...' : '' }}
        </p>

        <div class="card-footer">
          <div class="tags">
            <ion-badge
              color="tertiary"
              *ngIf="teacher.online"
              class="mode-badge"
            >
              <ion-icon name="videocam-outline"></ion-icon> Online
            </ion-badge>
            <ion-badge
              color="secondary"
              *ngIf="teacher.lokacija"
              class="mode-badge"
            >
              <ion-icon name="navigate-outline"></ion-icon> Uživo
            </ion-badge>
            <ion-badge
              color="warning"
              *ngIf="teacher.grupniCasovi && getMaxGroupSize() > 0"
              class="mode-badge mode-badge-light"
            >
              <ion-icon name="people-outline"></ion-icon> Grupno do
              {{ getMaxGroupSize() }}
            </ion-badge>
            <ion-badge
              color="medium"
              *ngFor="let p of teacher.priprema || []"
              class="mode-badge"
            >
              <ion-icon name="trophy-outline"></ion-icon>
              {{ getPripremaLabel(p) }}
            </ion-badge>
          </div>
          <span class="experience">
            <ion-icon name="ribbon-outline"></ion-icon>
            {{ teacher.iskustvo }} god. iskustva
          </span>
        </div>
      </ion-card-content>
    </ion-card>
    </a>
  `,
  styles: [
    `
      .teacher-card-link {
        display: block;
        color: inherit;
        text-decoration: none;
        cursor: pointer;
      }
      .teacher-card {
        --background: #fff;
        border-radius: 16px;
        margin: 8px 0;
        box-shadow: 0 2px 12px rgba(0, 0, 0, 0.06);
        border: 1px solid #f0f0f0;
        transition:
          transform 0.2s ease,
          box-shadow 0.2s ease;
      }
      .teacher-card:hover {
        transform: translateY(-2px);
        box-shadow: 0 6px 20px rgba(0, 0, 0, 0.1);
      }
      .card-top {
        display: flex;
        align-items: flex-start;
        gap: 12px;
        margin-bottom: 12px;
      }
      .avatar-section {
        position: relative;
        flex-shrink: 0;
      }
      .avatar {
        width: 56px;
        height: 56px;
        border-radius: 14px;
        display: flex;
        align-items: center;
        justify-content: center;
        color: white;
        font-weight: 700;
        font-size: 1.1rem;
        letter-spacing: 0.5px;
      }
      .verified-badge {
        position: absolute;
        bottom: -4px;
        right: -4px;
        --padding-start: 2px;
        --padding-end: 2px;
        --padding-top: 2px;
        --padding-bottom: 2px;
        border-radius: 50%;
        font-size: 12px;
      }
      .info-section {
        flex: 1;
        min-width: 0;
      }
      .teacher-name {
        font-size: 1.05rem;
        font-weight: 700;
        color: #1f2937;
        margin: 0 0 2px 0;
      }
      .teacher-location {
        display: flex;
        align-items: center;
        gap: 3px;
        font-size: 0.82rem;
        color: #6b7280;
        margin-bottom: 4px;
      }
      .teacher-location ion-icon {
        font-size: 14px;
      }
      .price-badge {
        flex-shrink: 0;
        background: linear-gradient(135deg, #0ea5e9, #0284c7);
        color: white;
        border-radius: 12px;
        padding: 8px 12px;
        text-align: center;
      }
      .price-from {
        font-size: 0.65rem;
        opacity: 0.85;
        display: block;
        line-height: 1;
        margin-bottom: 1px;
      }
      .price {
        font-size: 1.15rem;
        font-weight: 800;
        display: block;
        line-height: 1;
      }
      .per-hour {
        font-size: 0.7rem;
        opacity: 0.85;
      }
      .subjects-row {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
        margin-bottom: 6px;
      }
      .subjects-row ion-chip {
        height: 26px;
        font-size: 0.75rem;
        --padding-start: 8px;
        --padding-end: 8px;
      }
      .levels-row {
        display: flex;
        gap: 6px;
        margin-bottom: 8px;
        flex-wrap: wrap;
      }
      .level-tag {
        font-size: 0.72rem;
        color: #6b7280;
        background: #f3f4f6;
        padding: 2px 8px;
        border-radius: 6px;
      }
      .teacher-desc {
        font-size: 0.85rem;
        color: #4b5563;
        line-height: 1.5;
        margin: 0 0 10px;
      }
      .card-footer {
        display: flex;
        justify-content: space-between;
        align-items: center;
      }
      .tags {
        display: flex;
        gap: 6px;
        flex-wrap: wrap;
      }
      .mode-badge {
        font-size: 0.72rem;
        --padding-start: 6px;
        --padding-end: 6px;
        --padding-top: 3px;
        --padding-bottom: 3px;
      }
      .mode-badge-light {
        --color: #ffffff;
        --background: #d97706;
      }
      .mode-badge ion-icon {
        margin-right: 2px;
        font-size: 11px;
      }
      .experience {
        display: flex;
        align-items: center;
        gap: 4px;
        font-size: 0.78rem;
        color: #6b7280;
      }
      .experience ion-icon {
        color: #f59e0b;
        font-size: 14px;
      }
    `,
  ],
})
export class TeacherCardComponent {
  @Input() teacher!: Nastavnik;
  /** Nivo izabran u filteru: tada kartica prikazuje cijenu za taj nivo (istu po kojoj se filtrira). */
  @Input() nivo?: NivoObrazovanja;

  private colors = [
    'linear-gradient(135deg, #667eea, #764ba2)',
    'linear-gradient(135deg, #f093fb, #f5576c)',
    'linear-gradient(135deg, #4facfe, #00f2fe)',
    'linear-gradient(135deg, #43e97b, #38f9d7)',
    'linear-gradient(135deg, #fa709a, #fee140)',
    'linear-gradient(135deg, #a18cd1, #fbc2eb)',
    'linear-gradient(135deg, #fccb90, #d57eeb)',
    'linear-gradient(135deg, #30cfd0, #330867)',
  ];

  getAvatarColor(): string {
    const hash = this.teacher.id
      .split('')
      .reduce((a, c) => a + c.charCodeAt(0), 0);
    return this.colors[hash % this.colors.length];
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

  getMaxGroupSize(): number {
    if (!this.teacher.grupnePonude || this.teacher.grupnePonude.length === 0)
      return 0;
    return Math.max(...this.teacher.grupnePonude.map((p) => p.maxUcenika));
  }

  getPripremaLabel(p: VrstaPripreme): string {
    const labels: Record<VrstaPripreme, string> = {
      prijemni: 'Prijemni',
      maturski: 'Maturski',
    };
    return labels[p] || p;
  }

  /** Ista cijena se koristi i za filter/sortiranje na listi nastavnika. */
  get cijena(): number {
    return cijenaZaNivo(this.teacher, this.nivo);
  }

  /** Nastavnik ima posebnu cijenu za izabrani nivo (pa to nije "od" cijena). */
  get imaCijenuZaNivo(): boolean {
    return !!this.nivo && Number(this.teacher.cijenaPoNivou?.[this.nivo]) > 0;
  }
}
