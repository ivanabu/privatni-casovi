import { Component, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import {
  IonicModule,
  IonModal,
  ToastController,
  AlertController,
} from '@ionic/angular';
import { AuthService } from '../../services/auth.service';
import { DataService } from '../../services/data.service';
import {
  Rezervacija,
  Recenzija,
  pocetakTermina,
  porukaGreske,
} from '../../models/models';
import { SeoService } from '../../services/seo.service';
import { RezervacijeOutboxService } from '../../services/rezervacije-outbox.service';
import { ObavjestenjaService } from '../../services/obavjestenja.service';
import { Subject, firstValueFrom, takeUntil } from 'rxjs';
import { OnlineCasComponent } from '../../components/online-cas/online-cas.component';
import { OnlineUputstvoService } from '../../components/online-uputstvo/online-uputstvo.component';

@Component({
  selector: 'app-bookings',
  standalone: true,
  imports: [CommonModule, FormsModule, IonicModule, OnlineCasComponent],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start" class="page-menu-trigger">
          <ion-menu-button></ion-menu-button>
        </ion-buttons>
        <ion-title>Rezervacije</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content>
      <ion-segment
        [(ngModel)]="activeTab"
        mode="md"
        class="tab-seg"
        (ionChange)="buildCalendar()"
      >
        <ion-segment-button value="aktivne"
          ><ion-label>Aktivno</ion-label></ion-segment-button
        >
        <ion-segment-button value="zavrsene"
          ><ion-label>Završeno</ion-label></ion-segment-button
        >
      </ion-segment>

      <div class="calendar-wrap">
        <div class="calendar-header">
          <ion-button fill="clear" size="small" (click)="changeMonth(-1)">
            <ion-icon name="chevron-back-outline"></ion-icon>
          </ion-button>
          <div class="calendar-title">
            {{ monthNames[currentMonth.getMonth()] }}
            {{ currentMonth.getFullYear() }}
          </div>
          <ion-button fill="clear" size="small" (click)="changeMonth(1)">
            <ion-icon name="chevron-forward-outline"></ion-icon>
          </ion-button>
        </div>
        <div class="calendar-grid">
          <div class="weekday" *ngFor="let w of weekDays">{{ w }}</div>
          <ng-container *ngFor="let day of calendarDays">
            <button
              class="day-cell"
              [class.empty]="!day"
              [class.today]="isToday(day)"
              [class.has-booking]="day && hasBookings(day)"
              [class.selected]="day && isSameDay(day, selectedDate)"
              (click)="day && openDay(day)"
            >
              <span *ngIf="day">{{ day.getDate() }}</span>
            </button>
          </ng-container>
        </div>
      </div>

      <div class="bookings-list">
        <div *ngIf="filteredBookings.length === 0" class="empty-state">
          <ion-icon name="calendar-outline"></ion-icon>
          <h3>Nema rezervacija</h3>
          <p>
            {{
              activeTab === 'aktivne'
                ? 'Nemate aktivnih rezervacija'
                : 'Nemate završenih rezervacija'
            }}
          </p>
        </div>

        <!-- Pending requests section (teacher only, active tab) -->
        <ng-container
          *ngIf="
            activeTab === 'aktivne' &&
            auth.isNastavnik &&
            pendingBookings.length > 0
          "
        >
          <div class="section-header section-header--pending">
            <ion-icon name="hourglass-outline"></ion-icon>
            <span>Zahtjevi na čekanju ({{ pendingBookings.length }})</span>
          </div>
          <div
            class="booking-card booking-card--pending"
            *ngFor="let r of pendingBookings"
          >
            <div class="card-header">
              <div class="booking-date-col booking-date-col--pending">
                <span class="b-day">{{ r.datum | date: 'dd' }}</span>
                <span class="b-month">{{ getMonthLabel(r.datum) }}</span>
              </div>
              <div class="booking-details">
                <h4>{{ r.predmet }}</h4>
                <p class="contact-name">
                  <ion-icon name="person-outline"></ion-icon>
                  {{ r.ucenikIme }}
                </p>
                <div class="booking-meta">
                  <span
                    ><ion-icon name="time-outline"></ion-icon> {{ r.vrijeme }} ·
                    {{ r.trajanje }} min</span
                  >
                  <span
                    ><ion-icon name="cash-outline"></ion-icon> €{{
                      r.cijena.toFixed(2)
                    }}</span
                  >
                  <span *ngIf="r.online" class="meta-online"
                    ><ion-icon name="videocam-outline"></ion-icon> Online</span
                  >
                  <span *ngIf="!r.online" class="meta-uzivo"
                    ><ion-icon name="people-outline"></ion-icon> Uživo</span
                  >
                </div>
              </div>
              <ion-badge color="warning" class="status-badge"
                >Na čekanju</ion-badge
              >
            </div>
            <div class="card-actions">
              <ion-button
                size="small"
                shape="round"
                color="success"
                (click)="updateStatus(r, 'potvrdjeno')"
              >
                <ion-icon name="checkmark-outline" slot="start"></ion-icon>
                Potvrdi
              </ion-button>
              <ion-button
                size="small"
                shape="round"
                fill="outline"
                color="danger"
                (click)="updateStatus(r, 'otkazano')"
              >
                <ion-icon name="close-outline" slot="start"></ion-icon> Otkaži
              </ion-button>
              <ion-button
                size="small"
                shape="round"
                fill="outline"
                color="primary"
                (click)="openChat(r)"
              >
                <ion-icon name="chatbubble-outline" slot="start"></ion-icon>
                Poruka
              </ion-button>
            </div>
            <app-online-cas
              [rezervacija]="r"
              [jeNastavnik]="auth.isNastavnik"
            ></app-online-cas>
            <div class="card-note" *ngIf="r.napomena">
              <ion-icon name="document-text-outline"></ion-icon>
              {{ r.napomena }}
            </div>
          </div>
          <div
            class="section-header"
            *ngIf="nonPendingActiveBookings.length > 0"
          >
            <ion-icon name="calendar-outline"></ion-icon>
            <span>Nadolazeći termini</span>
          </div>
        </ng-container>

        <div
          class="booking-card"
          *ngFor="
            let r of activeTab === 'aktivne'
              ? auth.isNastavnik
                ? nonPendingActiveBookings
                : filteredBookings
              : filteredBookings
          "
        >
          <div class="card-header">
            <div class="booking-date-col">
              <span class="b-day">{{ r.datum | date: 'dd' }}</span>
              <span class="b-month">{{ getMonthLabel(r.datum) }}</span>
            </div>
            <div class="booking-details">
              <h4>{{ r.predmet }}</h4>
              <p class="contact-name">
                <ion-icon name="person-outline"></ion-icon>
                {{ auth.isNastavnik ? r.ucenikIme : r.nastavnikIme }}
              </p>
              <div class="booking-meta">
                <span
                  ><ion-icon name="time-outline"></ion-icon> {{ r.vrijeme }} ·
                  {{ r.trajanje }} min</span
                >
                <span
                  ><ion-icon name="cash-outline"></ion-icon> €{{
                    r.cijena.toFixed(2)
                  }}</span
                >
                <span *ngIf="r.online" class="meta-online"
                  ><ion-icon name="videocam-outline"></ion-icon> Online</span
                >
                <span *ngIf="!r.online" class="meta-uzivo"
                  ><ion-icon name="people-outline"></ion-icon> Uživo</span
                >
              </div>
            </div>
            <ion-badge
              *ngIf="!r.naCekanju"
              [color]="getStatusColor(r.status)"
              class="status-badge"
              >{{ getStatusLabel(r.status) }}</ion-badge
            >
            <ion-badge *ngIf="r.naCekanju" color="medium" class="status-badge"
              >Čeka internet</ion-badge
            >
          </div>

          <div class="card-actions" *ngIf="r.naCekanju">
            <ion-button
              size="small"
              shape="round"
              fill="outline"
              color="danger"
              (click)="ukloniSaCekanja(r)"
            >
              <ion-icon name="close-outline" slot="start"></ion-icon> Ukloni
            </ion-button>
          </div>

          <div
            class="card-actions"
            *ngIf="
              !r.naCekanju &&
              (r.status === 'na_cekanju' || r.status === 'potvrdjeno')
            "
          >
            <ion-button
              *ngIf="r.status === 'na_cekanju' && auth.isNastavnik"
              size="small"
              shape="round"
              color="success"
              (click)="updateStatus(r, 'potvrdjeno')"
            >
              <ion-icon name="checkmark-outline" slot="start"></ion-icon>
              Potvrdi
            </ion-button>
            <ion-button
              size="small"
              shape="round"
              fill="outline"
              color="danger"
              (click)="updateStatus(r, 'otkazano')"
            >
              <ion-icon name="close-outline" slot="start"></ion-icon> Otkaži
            </ion-button>
            <ion-button
              size="small"
              shape="round"
              fill="outline"
              color="primary"
              (click)="openChat(r)"
            >
              <ion-icon name="chatbubble-outline" slot="start"></ion-icon>
              Pošalji poruku
            </ion-button>
          </div>

          <div
            class="card-actions"
            *ngIf="r.status !== 'na_cekanju' && r.status !== 'potvrdjeno'"
          >
            <ion-button
              size="small"
              shape="round"
              fill="outline"
              color="primary"
              (click)="openChat(r)"
            >
              <ion-icon name="chatbubble-outline" slot="start"></ion-icon>
              Pošalji poruku
            </ion-button>
            <ion-button
              *ngIf="r.status === 'istekao' && !auth.isNastavnik"
              size="small"
              shape="round"
              color="primary"
              (click)="zatraziNoviTermin(r)"
            >
              <ion-icon name="refresh-outline" slot="start"></ion-icon>
              Zatraži novi termin
            </ion-button>
            <ion-button
              *ngIf="
                r.status === 'zavrseno' &&
                !auth.isNastavnik &&
                !reviewedNastavnikIds.has(r.nastavnikId)
              "
              size="small"
              shape="round"
              fill="outline"
              color="warning"
              (click)="openReview(r)"
            >
              <ion-icon name="star-outline" slot="start"></ion-icon>
              Ostavi recenziju
            </ion-button>
            <ion-button
              *ngIf="
                r.status === 'zavrseno' &&
                !auth.isNastavnik &&
                reviewedNastavnikIds.has(r.nastavnikId)
              "
              size="small"
              shape="round"
              color="success"
              class="reviewed-badge"
              disabled
            >
              <ion-icon name="star" slot="start"></ion-icon>
              Recenzija ostavljena
            </ion-button>
          </div>

          <app-online-cas
            [rezervacija]="r"
            [jeNastavnik]="auth.isNastavnik"
          ></app-online-cas>

          <div class="card-note" *ngIf="r.status === 'istekao'">
            <ion-icon name="time-outline"></ion-icon>
            {{
              auth.isNastavnik
                ? 'Zahtjev je istekao jer nije potvrđen najkasnije sat vremena prije časa.'
                : 'Nastavnik nije potvrdio zahtjev na vrijeme. Zatražite novi termin.'
            }}
          </div>

          <div class="card-note" *ngIf="r.napomena">
            <ion-icon name="document-text-outline"></ion-icon>
            {{ r.napomena }}
          </div>
        </div>
      </div>

      <ion-modal
        #dayModal
        [isOpen]="showDayModal"
        (didDismiss)="showDayModal = false"
      >
        <ng-template>
          <ion-header>
            <ion-toolbar>
              <ion-title>{{ selectedDate | date: 'dd.MM.yyyy.' }}</ion-title>
              <ion-buttons slot="end">
                <ion-button fill="clear" (click)="closeDayModal()" aria-label="Zatvori">
                  <ion-icon name="close-outline"></ion-icon>
                </ion-button>
              </ion-buttons>
            </ion-toolbar>
          </ion-header>
          <ion-content class="ion-padding">
            <div *ngIf="selectedDayBookings.length === 0" class="empty-mini">
              <ion-icon name="calendar-outline"></ion-icon>
              <p>Nema zakazanih časova za ovaj dan</p>
            </div>

            <div class="day-booking" *ngFor="let r of selectedDayBookings">
              <div class="time-col">{{ r.vrijeme }}</div>
              <div class="info-col">
                <div class="title-row">{{ r.predmet }}</div>
                <div class="meta-row">
                  {{ auth.isNastavnik ? r.ucenikIme : r.nastavnikIme }} ·
                  {{ r.trajanje }} min · {{ r.online ? 'Online' : 'Uživo' }}
                </div>
              </div>
              <ion-badge [color]="getStatusColor(r.status)">{{
                getStatusLabel(r.status)
              }}</ion-badge>
              <ion-button
                size="small"
                fill="clear"
                color="primary"
                (click)="openChat(r)"
              >
                <ion-icon name="chatbubble-outline"></ion-icon>
              </ion-button>
            </div>
          </ion-content>
        </ng-template>
      </ion-modal>

      <ion-modal
        [isOpen]="showReviewModal"
        (didDismiss)="closeReview()"
        [breakpoints]="[0, 1]"
        [initialBreakpoint]="1"
      >
        <ng-template>
          <ion-header>
            <ion-toolbar>
              <ion-title>Ostavi recenziju</ion-title>
              <ion-buttons slot="end">
                <ion-button fill="clear" (click)="closeReview()">
                  <ion-icon name="close-outline"></ion-icon>
                </ion-button>
              </ion-buttons>
            </ion-toolbar>
          </ion-header>
          <ion-content class="ion-padding review-modal-content">
            <div *ngIf="reviewTarget" class="review-teacher-name">
              <ion-icon name="person-outline"></ion-icon>
              {{ reviewTarget.nastavnikIme }}
            </div>
            <p class="review-subject" *ngIf="reviewTarget">
              {{ reviewTarget.predmet }}
            </p>

            <div class="star-row">
              <button
                *ngFor="let s of [1, 2, 3, 4, 5]"
                class="star-btn"
                [class.active]="s <= reviewRating"
                (click)="reviewRating = s"
              >
                <ion-icon
                  [name]="s <= reviewRating ? 'star' : 'star-outline'"
                ></ion-icon>
              </button>
            </div>

            <ion-textarea
              [(ngModel)]="reviewComment"
              placeholder="Napišite komentar (opcionalno)..."
              rows="4"
              fill="outline"
              class="review-textarea"
            ></ion-textarea>

            <ion-button
              expand="block"
              shape="round"
              color="warning"
              [disabled]="reviewRating === 0 || reviewSubmitting"
              (click)="submitReview()"
              class="submit-review-btn"
            >
              <ion-icon name="star-outline" slot="start"></ion-icon>
              Objavi recenziju
            </ion-button>
          </ion-content>
        </ng-template>
      </ion-modal>

      <div style="height: 80px;"></div>
    </ion-content>
  `,
  styles: [
    `
      ion-toolbar {
        --background: #fff;
      }
      .tab-seg {
        margin: 8px auto;
        max-width: var(--app-max-width);
      }
      ion-segment {
        --background: #f3f4f6;
        border-radius: 10px;
      }
      ion-segment-button {
        --indicator-color: var(--ion-color-primary);
        --color-checked: var(--ion-color-primary);
        min-height: 38px;
        font-size: 0.85rem;
      }
      .bookings-list {
        padding: 8px 12px;
        max-width: var(--app-max-width);
        margin: 0 auto;
      }
      .calendar-wrap {
        max-width: var(--app-max-width);
        margin: 8px auto 12px;
        padding: 0 12px;
      }
      .calendar-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 6px;
      }
      .calendar-title {
        font-weight: 700;
        color: #1f2937;
      }
      .calendar-grid {
        display: grid;
        grid-template-columns: repeat(7, 1fr);
        gap: 6px;
        background: #fff;
        border-radius: 14px;
        padding: 10px;
        border: 1px solid #eef2f7;
      }
      .weekday {
        text-align: center;
        font-size: 0.7rem;
        color: #9ca3af;
        font-weight: 600;
      }
      .day-cell {
        height: 36px;
        border-radius: 10px;
        border: 1px solid transparent;
        background: #f8fafc;
        color: #1f2937;
        font-size: 0.82rem;
      }
      .day-cell.empty {
        background: transparent;
        border-color: transparent;
        cursor: default;
      }
      .day-cell.has-booking {
        background: #e0f2fe;
        border-color: #38bdf8;
      }
      .day-cell.today {
        border-color: #2563eb;
      }
      .day-cell.selected {
        background: #1d4ed8;
        color: #fff;
        border-color: #1d4ed8;
      }
      .empty-mini {
        text-align: center;
        padding: 24px;
        background: #f8fafc;
        border-radius: 12px;
        ion-icon {
          font-size: 28px;
          color: #d1d5db;
        }
        p {
          color: #9ca3af;
          font-size: 0.85rem;
          margin: 4px 0 0;
        }
      }
      .day-booking {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 10px 0;
        border-bottom: 1px solid #f1f5f9;
      }
      .day-booking:last-child {
        border-bottom: 0;
      }
      .time-col {
        font-weight: 700;
        color: #1f2937;
        width: 50px;
      }
      .info-col {
        flex: 1;
        min-width: 0;
      }
      .title-row {
        font-weight: 700;
        color: #1f2937;
        font-size: 0.9rem;
      }
      .meta-row {
        color: #6b7280;
        font-size: 0.8rem;
      }
      .empty-state {
        text-align: center;
        padding: 48px 24px;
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
          margin-bottom: 16px;
        }
      }
      .booking-card {
        background: white;
        border-radius: 16px;
        padding: 14px;
        margin-bottom: 10px;
        border: 1px solid #f0f0f0;
      }
      .card-header {
        display: flex;
        gap: 12px;
        align-items: flex-start;
      }
      .booking-date-col {
        width: 52px;
        height: 52px;
        border-radius: 14px;
        flex-shrink: 0;
        background: linear-gradient(135deg, #eff6ff, #dbeafe);
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
      }
      .b-day {
        font-size: 1.15rem;
        font-weight: 800;
        color: #1e40af;
        line-height: 1;
      }
      .b-month {
        font-size: 0.65rem;
        color: #3b82f6;
        text-transform: uppercase;
        font-weight: 600;
      }
      .booking-details {
        flex: 1;
        min-width: 0;
      }
      .booking-details h4 {
        font-size: 0.95rem;
        font-weight: 700;
        color: #1f2937;
        margin: 0 0 2px;
      }
      .contact-name {
        display: flex;
        align-items: center;
        gap: 4px;
        font-size: 0.82rem;
        color: #6b7280;
        margin: 0 0 4px;
        ion-icon {
          font-size: 14px;
        }
      }
      .booking-meta {
        display: flex;
        flex-wrap: wrap;
        gap: 4px 12px;
        span {
          display: flex;
          align-items: center;
          gap: 3px;
          font-size: 0.78rem;
          color: #9ca3af;
        }
        span.meta-online {
          color: #2563eb;
          font-weight: 600;
        }
        span.meta-uzivo {
          color: #0f766e;
          font-weight: 600;
        }
        ion-icon {
          font-size: 13px;
        }
      }
      .status-badge {
        align-self: flex-start;
        font-size: 0.72rem;
        padding: 4px 10px;
      }
      .card-actions {
        display: flex;
        gap: 8px;
        margin-top: 10px;
        padding-top: 10px;
        border-top: 1px solid #f3f4f6;
        ion-button {
          font-size: 0.8rem;
        }
      }
      .card-note {
        display: flex;
        gap: 6px;
        margin-top: 10px;
        padding: 8px 10px;
        background: #fefce8;
        border-radius: 8px;
        font-size: 0.8rem;
        color: #854d0e;
        ion-icon {
          flex-shrink: 0;
          font-size: 16px;
        }
      }
      .reviewed-badge {
        --opacity: 1;
        ion-icon {
          color: #fff;
        }
      }
      .review-teacher-name {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 1.1rem;
        font-weight: 700;
        color: #1f2937;
        margin-bottom: 2px;
        ion-icon {
          font-size: 28px;
          color: #6b7280;
        }
      }
      .review-subject {
        color: #6b7280;
        font-size: 0.88rem;
        margin: 0 0 20px;
      }
      .star-row {
        display: flex;
        gap: 10px;
        justify-content: center;
        margin-bottom: 20px;
      }
      .star-btn {
        background: none;
        border: none;
        cursor: pointer;
        padding: 4px;
        ion-icon {
          font-size: 2.2rem;
          color: #d1d5db;
          transition: color 0.15s;
        }
        &.active ion-icon {
          color: #f59e0b;
        }
      }
      .review-textarea {
        margin-bottom: 20px;
      }
      .submit-review-btn {
        margin-top: 4px;
      }
      .section-header {
        display: flex;
        align-items: center;
        gap: 6px;
        font-size: 0.78rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: #6b7280;
        margin: 12px 2px 6px;
        ion-icon {
          font-size: 15px;
        }
      }
      .section-header--pending {
        color: #b45309;
        ion-icon {
          color: #d97706;
        }
      }
      .booking-card--pending {
        border-color: #fde68a;
        background: #fffbeb;
      }
      .booking-date-col--pending {
        background: linear-gradient(135deg, #fef9c3, #fde68a);
        span.b-day {
          color: #92400e;
        }
        span.b-month {
          color: #b45309;
        }
      }
    `,
  ],
})
export class BookingsComponent implements OnInit, OnDestroy {
  private readonly destroy$ = new Subject<void>();
  rezervacije: Rezervacija[] = [];
  activeTab: 'aktivne' | 'zavrsene' = 'aktivne';

  showReviewModal = false;
  reviewTarget: Rezervacija | null = null;
  reviewRating = 0;
  reviewComment = '';
  reviewSubmitting = false;
  reviewedNastavnikIds = new Set<string>();
  /** Uputstvo za online časove se nudi najviše jednom po otvaranju stranice */
  private uputstvoProvjereno = false;
  months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'Maj',
    'Jun',
    'Jul',
    'Avg',
    'Sep',
    'Okt',
    'Nov',
    'Dec',
  ];
  monthNames = [
    'Januar',
    'Februar',
    'Mart',
    'April',
    'Maj',
    'Jun',
    'Jul',
    'Avgust',
    'Septembar',
    'Oktobar',
    'Novembar',
    'Decembar',
  ];
  weekDays = ['Pon', 'Uto', 'Sri', 'Čet', 'Pet', 'Sub', 'Ned'];
  currentMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  calendarDays: (Date | null)[] = [];
  selectedDate: Date | null = null;
  showDayModal = false;
  /** Prozor sa terminima izabranog dana (zatvara se direktno, vidi closeDayModal) */
  @ViewChild('dayModal') dayModal?: IonModal;
  selectedDayBookings: Rezervacija[] = [];

  constructor(
    public auth: AuthService,
    private data: DataService,
    private toastCtrl: ToastController,
    private alertCtrl: AlertController,
    private router: Router,
    private seo: SeoService,
    private rezervacijeOutbox: RezervacijeOutboxService,
    private obavjestenja: ObavjestenjaService,
    private uputstvoOnline: OnlineUputstvoService,
  ) {}

  ngOnInit() {
    this.seo.setPage({
      title: 'Rezervacije',
      description:
        'Pregledajte i upravljajte rezervacijama privatnih časova na platformi Privatni Časovi u Crnoj Gori.',
      noindex: true,
    });
    // Podaci se učitavaju u ionViewWillEnter (Ionic ga zove i pri prvom ulasku),
    // pa se ovdje ne učitavaju još jednom
    this.buildCalendar();
    // Rezervacija napravljena offline je poslata, odbijena ili uklonjena
    this.rezervacijeOutbox.promjena$
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => this.loadBookings());
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }

  async ukloniSaCekanja(r: Rezervacija) {
    const alert = await this.alertCtrl.create({
      header: 'Ukloni rezervaciju',
      message: 'Rezervacija još nije poslata. Da li želite da je uklonite?',
      buttons: [
        { text: 'Ne', role: 'cancel' },
        {
          text: 'Ukloni',
          role: 'destructive',
          handler: () => this.rezervacijeOutbox.ukloni(r.id),
        },
      ],
    });
    await alert.present();
  }

  ionViewWillEnter() {
    this.loadBookings();
    // Korisnik gleda svoje termine: obavještenja o rezervacijama su time pregledana
    if (this.auth.isLoggedIn && navigator.onLine) this.obavjestenja.oznaciProcitano(true);
  }

  loadBookings() {
    if (!this.auth.currentUser) {
      this.rezervacije = [];
      this.buildCalendar();
      return;
    }
    const currentUser = this.auth.currentUser;
    this.data
      .getRezervacije(
        currentUser.id,
        currentUser.uloga as 'nastavnik' | 'ucenik',
      )
      .subscribe((r) => {
        const own =
          currentUser.uloga === 'nastavnik'
            ? r.filter((x) => x.nastavnikId === currentUser.id)
            : [
                ...r.filter((x) => x.ucenikId === currentUser.id),
                // Napravljene offline, još nisu stigle na server
                ...this.rezervacijeOutbox.zaUcenika(currentUser.id),
              ];

        // Završene časove i istekle zahtjeve sada automatski označava server

        // Po datumu pa po vremenu (ranije su termini istog dana bili izmiješani)
        this.rezervacije = own.sort(
          (a, b) => this.pocetak(a) - this.pocetak(b),
        );
        this.buildCalendar();
        this.mozdaPokaziOnlineUputstvo();

        if (currentUser.uloga !== 'nastavnik') {
          this.data
            .getRecenzijeByUser(currentUser.id)
            .subscribe((recenzije) => {
              this.reviewedNastavnikIds = new Set(
                recenzije.map((r) => r.nastavnikId),
              );
            });
        }
      });
  }

  get filteredBookings(): Rezervacija[] {
    if (this.activeTab === 'aktivne') {
      return this.rezervacije.filter((r) => !this.jeZavrsenStatus(r.status));
    }
    // Istorija: najnoviji termini prvi
    return this.rezervacije
      .filter((r) => this.jeZavrsenStatus(r.status))
      .reverse();
  }

  private pocetak(r: Rezervacija): number {
    return pocetakTermina(r.datum, r.vrijeme)?.getTime() ?? new Date(r.datum).getTime();
  }

  get pendingBookings(): Rezervacija[] {
    return this.rezervacije
      .filter((r) => r.status === 'na_cekanju')
      .sort((a, b) => this.pocetak(a) - this.pocetak(b));
  }

  get nonPendingActiveBookings(): Rezervacija[] {
    return this.rezervacije
      .filter(
        (r) => !this.jeZavrsenStatus(r.status) && r.status !== 'na_cekanju',
      )
      .sort((a, b) => this.pocetak(a) - this.pocetak(b));
  }

  changeMonth(delta: number) {
    this.currentMonth = new Date(
      this.currentMonth.getFullYear(),
      this.currentMonth.getMonth() + delta,
      1,
    );
    this.buildCalendar();
  }

  buildCalendar() {
    const first = new Date(
      this.currentMonth.getFullYear(),
      this.currentMonth.getMonth(),
      1,
    );
    const last = new Date(
      this.currentMonth.getFullYear(),
      this.currentMonth.getMonth() + 1,
      0,
    );
    const startWeekday = (first.getDay() + 6) % 7; // monday=0

    const days: (Date | null)[] = [];
    for (let i = 0; i < startWeekday; i++) days.push(null);
    for (let d = 1; d <= last.getDate(); d++) {
      days.push(
        new Date(
          this.currentMonth.getFullYear(),
          this.currentMonth.getMonth(),
          d,
        ),
      );
    }
    this.calendarDays = days;
  }

  private dateKey(d: Date): string {
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }

  private toDate(d: Date | string): Date {
    return d instanceof Date ? d : new Date(d);
  }

  isSameDay(a?: Date | null, b?: Date | null): boolean {
    if (!a || !b) return false;
    return this.dateKey(a) === this.dateKey(b);
  }

  isToday(day?: Date | null): boolean {
    if (!day) return false;
    return this.isSameDay(day, new Date());
  }

  hasBookings(day: Date): boolean {
    const key = this.dateKey(day);
    return this.filteredBookings.some(
      (r) => this.dateKey(this.toDate(r.datum)) === key,
    );
  }

  openDay(day: Date) {
    this.selectedDate = day;
    this.selectedDayBookings = this.filteredBookings
      .filter((r) => this.dateKey(this.toDate(r.datum)) === this.dateKey(day))
      .sort((a, b) => a.vrijeme.localeCompare(b.vrijeme));
    this.showDayModal = true;
  }

  /**
   * Zatvara prozor direktno preko modala, a ne samo preko [isOpen]: Ionic prozor drži iznad svih
   * stranica, pa poslije prelaska na drugu stranicu promjena [isOpen] više ne bi stigla do njega.
   */
  async closeDayModal() {
    this.showDayModal = false;
    await this.dayModal?.dismiss();
  }

  getMonthLabel(d: Date): string {
    return this.months[new Date(d).getMonth()];
  }

  getStatusColor(s: string): string {
    return (
      {
        na_cekanju: 'warning',
        potvrdjeno: 'success',
        otkazano: 'danger',
        zavrseno: 'medium',
        istekao: 'medium',
      }[s] || 'medium'
    );
  }

  getStatusLabel(s: string): string {
    return (
      {
        na_cekanju: 'Na čekanju',
        potvrdjeno: 'Potvrđeno',
        otkazano: 'Otkazano',
        zavrseno: 'Završeno',
        istekao: 'Isteklo',
      }[s] || s
    );
  }

  async updateStatus(r: Rezervacija, status: Rezervacija['status']) {
    if (status === 'otkazano') {
      const alert = await this.alertCtrl.create({
        header: 'Otkaži rezervaciju',
        message: 'Da li ste sigurni da želite da otkažete rezervaciju?',
        buttons: [
          { text: 'Ne', role: 'cancel' },
          { text: 'Da', role: 'confirm' },
        ],
      });
      await alert.present();
      const result = await alert.onDidDismiss();
      if (result.role !== 'confirm') return;
    }

    this.data.updateRezervacija(r.id, status).subscribe({
      next: async () => {
        r.status = status;
        const toast = await this.toastCtrl.create({
          message: `Rezervacija ${this.getStatusLabel(status).toLowerCase()}`,
          duration: 2000,
          color: 'success',
        });
        toast.present();
        // Potvrđen online čas bez linka: nastavnik ga može odmah dodati
        if (
          status === 'potvrdjeno' &&
          r.online &&
          !r.linkZaCas &&
          this.auth.isNastavnik
        ) {
          this.ponudiLinkZaCas(r);
        }
      },
      error: async (err) => {
        const msg = porukaGreske(err, 'Greška pri promjeni statusa.');
        const toast = await this.toastCtrl.create({
          message: msg,
          duration: 3000,
          color: 'danger',
          icon: 'alert-circle',
        });
        toast.present();
      },
    });
  }

  /** Prozor poslije potvrde online časa: link se može upisati odmah ili kasnije, u kartici termina. */
  private async ponudiLinkZaCas(r: Rezervacija) {
    const alert = await this.alertCtrl.create({
      header: 'Dodajte link za online čas',
      message:
        'Zalijepite link za video poziv (Google Meet, Zoom, Teams…). Učenik odmah dobija obavještenje. Link možete dodati i kasnije, ovdje u Terminima.',
      inputs: [
        {
          name: 'link',
          type: 'url',
          placeholder: 'https://meet.google.com/...',
          attributes: { maxlength: 500, inputmode: 'url', autocomplete: 'off' },
        },
      ],
      buttons: [
        { text: 'Kasnije', role: 'cancel' },
        {
          text: 'Sačuvaj',
          handler: (vrijednosti) =>
            this.sacuvajLinkIzProzora(r, vrijednosti?.link),
        },
      ],
    });
    await alert.present();
  }

  /** Vraća false dok link nije sačuvan, da prozor ostane otvoren. */
  private async sacuvajLinkIzProzora(
    r: Rezervacija,
    unos: unknown,
  ): Promise<boolean> {
    const link = typeof unos === 'string' ? unos.trim() : '';
    if (!link) {
      await this.poruka('Zalijepite link ili izaberite „Kasnije“.', 'warning');
      return false;
    }
    if (!/^https:\/\//i.test(link)) {
      await this.poruka('Link mora počinjati sa https://', 'warning');
      return false;
    }
    try {
      const sacuvana = await firstValueFrom(
        this.data.postaviLinkZaCas(r.id, link),
      );
      r.linkZaCas = sacuvana.linkZaCas ?? null;
      await this.poruka('Link je sačuvan. Učenik je obaviješten.', 'success');
      return true;
    } catch (err) {
      await this.poruka(porukaGreske(err, 'Link nije sačuvan.'), 'danger');
      return false;
    }
  }

  /** Nastavniku se uputstvo za online časove samo otvori jednom, kad dobije prvi online čas. */
  private mozdaPokaziOnlineUputstvo() {
    const korisnik = this.auth.currentUser;
    if (!korisnik || !this.auth.isNastavnik || this.uputstvoProvjereno) return;
    const imaOnline = this.rezervacije.some(
      (r) =>
        r.online && (r.status === 'na_cekanju' || r.status === 'potvrdjeno'),
    );
    if (!imaOnline) return;
    this.uputstvoProvjereno = true;
    const kljuc = `online-uputstvo-vidjeno-${korisnik.id}`;
    try {
      if (localStorage.getItem(kljuc)) return;
      localStorage.setItem(kljuc, '1');
    } catch {
      // Bez localStorage-a (npr. privatni režim) ne otvaramo ga svaki put iznova
      return;
    }
    this.uputstvoOnline.otvori('nastavnik');
  }

  private async poruka(
    message: string,
    color: 'success' | 'warning' | 'danger',
  ) {
    const toast = await this.toastCtrl.create({
      message,
      duration: 3000,
      color,
    });
    await toast.present();
  }

  openReview(r: Rezervacija) {
    this.reviewTarget = r;
    this.reviewRating = 0;
    this.reviewComment = '';
    this.showReviewModal = true;
  }

  closeReview() {
    this.showReviewModal = false;
    this.reviewTarget = null;
  }

  async submitReview() {
    if (!this.reviewTarget || this.reviewRating === 0 || !this.auth.currentUser)
      return;
    this.reviewSubmitting = true;
    const r = this.reviewTarget;
    const user = this.auth.currentUser;

    this.data
      .addRecenzija({
        ucenikId: user.id,
        ucenikIme: `${user.ime} ${user.prezime[0]}.`,
        nastavnikId: r.nastavnikId,
        ocjena: this.reviewRating,
        komentar: this.reviewComment,
      } as Omit<Recenzija, 'id' | 'datum'>)
      .subscribe({
        next: async () => {
          this.reviewedNastavnikIds.add(r.nastavnikId);
          this.reviewSubmitting = false;
          this.closeReview();
          const toast = await this.toastCtrl.create({
            message: 'Recenzija uspješno objavljena!',
            duration: 2500,
            color: 'success',
            icon: 'star',
          });
          toast.present();
        },
        error: async (err) => {
          this.reviewSubmitting = false;
          const toast = await this.toastCtrl.create({
            message: porukaGreske(err, 'Greška pri objavljivanju recenzije.'),
            duration: 3000,
            color: 'danger',
            icon: 'alert-circle',
          });
          toast.present();
        },
      });
  }

  private getKontaktId(r: Rezervacija): string {
    return this.auth.isNastavnik ? r.ucenikId : r.nastavnikId;
  }

  /** Konačni statusi idu u istoriju (i kod nastavnika i kod učenika). */
  private jeZavrsenStatus(status: Rezervacija['status']): boolean {
    return status === 'zavrseno' || status === 'otkazano' || status === 'istekao';
  }

  zatraziNoviTermin(r: Rezervacija) {
    this.router.navigate(['/nastavnik', r.nastavnikId]);
  }

  async openChat(r: Rezervacija) {
    if (!this.auth.isLoggedIn) {
      this.router.navigate(['/login']);
      return;
    }
    const kontaktId = this.getKontaktId(r);
    if (!kontaktId) return;
    // Iz prozora sa terminima dana: prozor se prvo zatvara, pa tek onda otvara chat
    // (inače ostaje iznad chata i ne može se zatvoriti)
    if (this.showDayModal) await this.closeDayModal();
    // Ime šaljemo uz navigaciju, da chat odmah zna kako se kontakt zove
    const ime = this.auth.isNastavnik ? r.ucenikIme : r.nastavnikIme;
    this.router.navigate(['/poruke', kontaktId], { state: { ime } });
  }
}
