import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { IonicModule, AlertController, ToastController } from '@ionic/angular';
import { forkJoin } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { DataService } from '../../services/data.service';
import {
  Rezervacija,
  Konverzacija,
  Nastavnik,
  NivoObrazovanja,
  VrstaPripreme,
  Recenzija,
} from '../../models/models';
import { SeoService } from '../../services/seo.service';
import { ChatNotificationService } from '../../services/chat-notification.service';
import { ObavjestenjaService } from '../../services/obavjestenja.service';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink, IonicModule],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start" class="page-menu-trigger">
          <ion-menu-button></ion-menu-button>
        </ion-buttons>
        <ion-title>Kontrolna tabla</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content>
      <!-- USER CARD -->
      <div class="user-card">
        <div class="user-bg"></div>
        <div class="user-content">
          <div class="user-avatar">
            <ion-icon name="person-circle"></ion-icon>
          </div>
          <h2>{{ auth.currentUser?.ime }} {{ auth.currentUser?.prezime }}</h2>
          <ion-badge [color]="auth.isNastavnik ? 'success' : 'tertiary'">
            {{ auth.isNastavnik ? 'Nastavnik' : 'Učenik / Roditelj' }}
          </ion-badge>
          <p *ngIf="auth.currentUser?.grad">
            <ion-icon name="location-outline"></ion-icon>
            <span class="cap-first">{{ auth.currentUser?.grad }}</span>
            <span *ngIf="auth.currentUser?.dioGrada"
              >,
              <span class="cap-first">{{
                auth.currentUser?.dioGrada
              }}</span></span
            >
          </p>
        </div>
      </div>

      <!-- OBAVJEŠTENJA: dozvola se može tražiti samo na klik korisnika -->
      <div class="notif-card" *ngIf="prikaziObavjestenja">
        <ion-icon name="notifications-outline" class="notif-icon"></ion-icon>
        <div class="notif-text">
          <strong>Uključite obavještenja</strong>
          <span *ngIf="auth.isNastavnik"
            >Da ne propustite nove zahtjeve za časove — zahtjev ističe sat
            vremena prije časa.</span
          >
          <span *ngIf="!auth.isNastavnik"
            >Da odmah saznate kad nastavnik potvrdi vaš čas ili vam pošalje
            poruku.</span
          >
        </div>
        <ion-button size="small" (click)="ukljuciObavjestenja()"
          >Uključi</ion-button
        >
      </div>

      <!-- QUICK ACTIONS -->
      <div class="quick-actions">
        <div class="action-card" routerLink="/nastavnici">
          <div
            class="action-icon"
            style="background: linear-gradient(135deg, #667eea, #764ba2);"
          >
            <ion-icon name="search-outline"></ion-icon>
          </div>
          <span>Pretraga</span>
        </div>
        <div class="action-card" routerLink="/poruke">
          <div
            class="action-icon"
            style="background: linear-gradient(135deg, #4facfe, #00f2fe);"
          >
            <ion-icon name="chatbubbles-outline"></ion-icon>
          </div>
          <span>Poruke</span>
        </div>
        <div class="action-card" routerLink="/rezervacije">
          <div
            class="action-icon"
            style="background: linear-gradient(135deg, #43e97b, #38f9d7);"
          >
            <ion-icon name="calendar-outline"></ion-icon>
          </div>
          <span>Termini</span>
        </div>
        <div class="action-card" routerLink="/obavjestenja">
          <div
            class="action-icon"
            style="background: linear-gradient(135deg, #f6d365, #fda085);"
          >
            <ion-icon name="notifications-outline"></ion-icon>
            <span
              class="action-badge"
              *ngIf="(obavjestenja.neprocitano$ | async) as broj"
              >{{ broj > 9 ? '9+' : broj }}</span
            >
          </div>
          <span>Obavještenja</span>
        </div>
        <div class="action-card" routerLink="/profil">
          <div
            class="action-icon"
            style="background: linear-gradient(135deg, #fa709a, #fee140);"
          >
            <ion-icon name="settings-outline"></ion-icon>
          </div>
          <span>Podešavanja</span>
        </div>
      </div>

      <div class="dashboard-grid">
        <!-- LEFT: TEACHER INFO -->
        <div class="left-col" *ngIf="auth.isNastavnik">
          <div class="teacher-stack">
            <div class="info-card">
              <h4><ion-icon name="person-outline"></ion-icon> O nastavniku</h4>
              <p class="teacher-desc" *ngIf="teacherData?.opis; else noDesc">
                {{ teacherData?.opis }}
              </p>
              <ng-template #noDesc>
                <p class="teacher-desc muted">
                  Dodajte kratak opis na profilu.
                </p>
              </ng-template>
            </div>

            <div class="info-card" *ngIf="teacherData?.predmeti?.length">
              <h4><ion-icon name="book-outline"></ion-icon> Predmeti</h4>
              <div class="chips-row">
                <ion-chip
                  *ngFor="let p of teacherData?.predmeti"
                  color="primary"
                  outline
                >
                  <ion-label>{{ p }}</ion-label>
                </ion-chip>
              </div>
            </div>

            <div class="info-card" *ngIf="teacherData?.instrumenti?.length">
              <h4>
                <ion-icon name="musical-notes-outline"></ion-icon> Muzički
                instrumenti
              </h4>
              <div class="chips-row">
                <ion-chip
                  *ngFor="let i of teacherData?.instrumenti"
                  color="secondary"
                  outline
                >
                  <ion-label>{{ i }}</ion-label>
                </ion-chip>
              </div>
            </div>

            <div class="info-card" *ngIf="teacherData?.nivoi?.length">
              <h4>
                <ion-icon name="school-outline"></ion-icon> Nivoi obrazovanja
              </h4>
              <div class="chips-row">
                <ion-chip
                  *ngFor="let n of teacherData?.nivoi"
                  color="tertiary"
                  outline
                >
                  <ion-label>{{ getNivoLabel(n) }}</ion-label>
                </ion-chip>
              </div>
            </div>

            <div class="info-card" *ngIf="teacherData?.priprema?.length">
              <h4>
                <ion-icon name="trophy-outline"></ion-icon> Priprema za ispite
              </h4>
              <div class="chips-row">
                <ion-chip
                  *ngFor="let p of teacherData?.priprema"
                  color="secondary"
                  outline
                >
                  <ion-label>{{ getPripremaLabel(p) }}</ion-label>
                </ion-chip>
              </div>
            </div>

            <div class="info-card" *ngIf="teacherData?.grupniCasovi">
              <h4><ion-icon name="people-outline"></ion-icon> Grupni časovi</h4>
              <div
                class="group-list"
                *ngIf="teacherData?.grupnePonude?.length; else noGroup"
              >
                <div
                  class="group-item"
                  *ngFor="let g of teacherData?.grupnePonude"
                >
                  <div class="group-subject">{{ g.predmet }}</div>
                  <div class="group-meta">
                    Do {{ g.maxUcenika }} učenika · €{{ g.cijenaPoUceniku }} po
                    učeniku
                  </div>
                </div>
              </div>
              <ng-template #noGroup>
                <p class="teacher-desc muted">
                  Trenutno nema definisanih grupnih ponuda.
                </p>
              </ng-template>
            </div>
          </div>
        </div>

        <!-- LEFT: STUDENT REVIEWS -->
        <div class="left-col" *ngIf="!auth.isNastavnik">
          <div class="section-title">Ostavljene recenzije</div>

          <div *ngIf="studentReviews.length === 0" class="empty-mini">
            <ion-icon name="chatbubble-outline"></ion-icon>
            <p>Nema recenzija</p>
          </div>

          <div class="review-card" *ngFor="let r of studentReviews">
            <div class="review-head">
              <div class="review-name">{{ r.nastavnikIme }}</div>
              <div class="review-rating">
                <ion-icon name="star"></ion-icon>
                {{ r.ocjena }}
              </div>
              <ion-button
                fill="clear"
                color="danger"
                size="small"
                (click)="deleteReview(r)"
              >
                <ion-icon name="trash-outline"></ion-icon>
              </ion-button>
            </div>
            <div class="review-text">{{ r.komentar }}</div>
            <div class="review-date">{{ r.datum | date: 'dd.MM.yyyy.' }}</div>
          </div>
        </div>

        <!-- RIGHT: CURRENT CONTENT -->
        <div class="right-col">
          <!-- UPCOMING BOOKINGS -->
          <div class="section">
            <div class="section-header">
              <h3>Nadolazeći termini</h3>
              <ion-button fill="clear" size="small" routerLink="/rezervacije"
                >Sve</ion-button
              >
            </div>

            <div
              *ngIf="upcoming.length === 0 && recentBookings.length === 0"
              class="empty-mini"
            >
              <ion-icon name="calendar-outline"></ion-icon>
              <p>Nema nadolazećih termina</p>
            </div>

            <div class="booking-card" *ngFor="let r of upcoming">
              <div class="booking-date">
                <span class="b-day">{{ r.datum | date: 'dd' }}</span>
                <span class="b-month">{{ getMonthShort(r.datum) }}</span>
              </div>
              <div class="booking-info">
                <h4>{{ r.predmet }}</h4>
                <p>{{ auth.isNastavnik ? r.ucenikIme : r.nastavnikIme }}</p>
                <span class="b-time">
                  <ion-icon name="time-outline"></ion-icon>
                  {{ r.vrijeme }} · {{ r.trajanje }} min
                </span>
              </div>
              <ion-badge [color]="getStatusColor(r.status)">{{
                getStatusLabel(r.status)
              }}</ion-badge>
            </div>

            <div
              *ngIf="upcoming.length === 0 && recentBookings.length"
              class="fallback-label"
            >
              Poslednji termini
            </div>
            <div class="booking-card" *ngFor="let r of recentBookings">
              <div class="booking-date">
                <span class="b-day">{{ r.datum | date: 'dd' }}</span>
                <span class="b-month">{{ getMonthShort(r.datum) }}</span>
              </div>
              <div class="booking-info">
                <h4>{{ r.predmet }}</h4>
                <p>{{ auth.isNastavnik ? r.ucenikIme : r.nastavnikIme }}</p>
                <span class="b-time">
                  <ion-icon name="time-outline"></ion-icon>
                  {{ r.vrijeme }} · {{ r.trajanje }} min
                </span>
              </div>
              <ion-badge [color]="getStatusColor(r.status)">{{
                getStatusLabel(r.status)
              }}</ion-badge>
            </div>
          </div>

          <!-- RECENT MESSAGES -->
          <div class="section">
            <div class="section-header">
              <h3>Nedavne poruke</h3>
              <ion-button fill="clear" size="small" routerLink="/poruke"
                >Sve</ion-button
              >
            </div>

            <div *ngIf="conversations.length === 0" class="empty-mini">
              <ion-icon name="chatbubbles-outline"></ion-icon>
              <p>Nema poruka</p>
            </div>

            <div
              class="msg-card"
              *ngFor="let c of conversations"
              [routerLink]="['/poruke', c.ucesnici[1]]"
            >
              <div class="msg-avatar">{{ c.imeKontakta[0] }}</div>
              <div class="msg-info">
                <span class="msg-name">{{ c.imeKontakta }}</span>
                <span class="msg-preview"
                  >{{ c.zadnjaPoruka.tekst | slice: 0 : 50
                  }}{{ c.zadnjaPoruka.tekst.length > 50 ? '...' : '' }}</span
                >
              </div>
              <div class="msg-meta">
                <span class="msg-time">{{
                  c.zadnjaPoruka.datum | date: 'HH:mm'
                }}</span>
                <ion-badge color="danger" *ngIf="c.neprocitane > 0">{{
                  c.neprocitane
                }}</ion-badge>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div style="height: 80px;"></div>
    </ion-content>
  `,
  styles: [
    `
      ion-toolbar {
        --background: #fff;
      }
      .dashboard-grid {
        display: grid;
        gap: 16px;
        padding: 0 16px 16px;
        max-width: var(--app-max-width);
        margin: 0 auto;
      }
      @media (min-width: 1024px) {
        .dashboard-grid {
          grid-template-columns: 1.05fr 1.4fr;
          align-items: start;
        }
      }
      .left-col,
      .right-col {
        min-width: 0;
      }
      .teacher-desc {
        font-size: 0.9rem;
        color: #4b5563;
        line-height: 1.55;
        margin: 0;
      }
      .teacher-desc.muted {
        color: #9ca3af;
      }
      .teacher-stack {
        display: grid;
        gap: 16px;
      }
      .section-title {
        font-size: 1rem;
        font-weight: 700;
        color: #1f2937;
        margin: 0 0 10px;
      }
      .review-card {
        background: white;
        border-radius: 14px;
        padding: 12px;
        margin-bottom: 10px;
        border: 1px solid #eef2f7;
      }
      .review-head {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 6px;
      }
      .review-name {
        font-weight: 700;
        color: #1f2937;
      }
      .review-rating {
        display: flex;
        align-items: center;
        gap: 3px;
        color: #f59e0b;
        font-weight: 700;
      }
      .review-text {
        color: #4b5563;
        font-size: 0.88rem;
        line-height: 1.4;
      }
      .review-date {
        color: #9ca3af;
        font-size: 0.75rem;
        margin-top: 6px;
      }
      .info-card {
        background: transparent;
        border-radius: 0;
        padding: 0;
        border: 0;
        box-shadow: none;
      }
      .info-card h4 {
        display: flex;
        align-items: center;
        gap: 8px;
        margin: 0 0 8px;
        font-size: 0.95rem;
        font-weight: 700;
        color: #1f2937;
      }
      .info-card h4 ion-icon {
        font-size: 18px;
        color: #3b82f6;
      }
      .chips-row {
        display: flex;
        gap: 8px;
        flex-wrap: wrap;
      }
      .group-list {
        display: grid;
        gap: 8px;
      }
      .group-item {
        padding: 0;
      }
      .group-subject {
        font-weight: 700;
        color: #111827;
        font-size: 0.9rem;
      }
      .group-meta {
        font-size: 0.8rem;
        color: #6b7280;
        margin-top: 2px;
      }
      .fallback-label {
        font-size: 0.78rem;
        text-transform: uppercase;
        letter-spacing: 0.6px;
        color: #9ca3af;
        margin: 8px 0 6px;
      }
      .user-card {
        position: relative;
        margin: 0 auto 16px;
        border-radius: 20px;
        overflow: hidden;
        max-width: var(--app-max-width);
        width: calc(100% - 32px);
      }
      .user-bg {
        position: absolute;
        inset: 0;
        background: linear-gradient(135deg, #0c2d48, #1a5276, #2980b9);
      }
      .user-content {
        position: relative;
        z-index: 1;
        padding: 28px 20px;
        text-align: center;
        color: white;
        h2 {
          margin: 8px 0 6px;
          font-size: 1.2rem;
          font-weight: 700;
        }
        p {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 4px;
          font-size: 0.85rem;
          opacity: 0.85;
          margin: 6px 0 0;
        }
      }
      .user-avatar ion-icon {
        font-size: 56px;
        opacity: 0.9;
      }

      .notif-card {
        display: flex;
        align-items: center;
        gap: 12px;
        max-width: var(--app-max-width);
        margin: 0 auto 20px;
        margin-left: max(16px, calc((100% - var(--app-max-width)) / 2));
        margin-right: max(16px, calc((100% - var(--app-max-width)) / 2));
        padding: 12px 14px;
        border-radius: 14px;
        background: #eff6ff;
        border: 1px solid #bfdbfe;
      }
      .notif-icon {
        flex: 0 0 auto;
        font-size: 1.6rem;
        color: #2563eb;
      }
      .notif-text {
        flex: 1 1 auto;
        display: flex;
        flex-direction: column;
        gap: 2px;
        font-size: 0.85rem;
        color: #374151;
      }
      .notif-text strong {
        color: #1e3a5f;
        font-size: 0.95rem;
      }
      .quick-actions {
        display: grid;
        grid-template-columns: repeat(5, minmax(110px, 156px));
        justify-content: space-around;
        gap: 18px;
        padding: 0 16px;
        margin: 0 auto 20px;
        max-width: var(--app-max-width);
      }
      @media (max-width: 860px) {
        .quick-actions {
          grid-template-columns: repeat(5, minmax(0, 1fr));
          gap: 4px;
          padding: 0 8px;
        }
      }
      @media (max-width: 380px) {
        .quick-actions {
          grid-template-columns: repeat(3, 1fr);
          gap: 14px;
        }
      }
      .action-card {
        text-align: center;
        cursor: pointer;
        span {
          display: block;
          font-size: 0.72rem;
          font-weight: 600;
          color: #6b7280;
          margin-top: 6px;
          white-space: nowrap;
        }
        @media (max-width: 860px) {
          span {
            font-size: 0.64rem;
            letter-spacing: -0.01em;
          }
        }
      }
      .action-icon .action-badge {
        position: absolute;
        top: -6px;
        right: -6px;
        min-width: 18px;
        height: 18px;
        padding: 0 5px;
        margin: 0;
        border-radius: 999px;
        background: var(--ion-color-danger);
        color: #fff;
        font-size: 0.65rem;
        font-weight: 700;
        line-height: 18px;
      }
      .action-card:hover .action-icon {
        transform: translateY(-2px);
        box-shadow: 0 8px 20px rgba(15, 23, 42, 0.18);
      }
      .action-card:hover span {
        color: #111827;
      }
      .action-icon {
        position: relative;
        width: 48px;
        height: 48px;
        border-radius: 16px;
        margin: 0 auto;
        display: flex;
        align-items: center;
        justify-content: center;
        ion-icon {
          font-size: 22px;
          color: white;
        }
        transition:
          transform 0.2s ease,
          box-shadow 0.2s ease;
      }

      .section {
        padding: 0 16px 16px;
        max-width: var(--app-max-width);
        margin: 0 auto;
      }
      .section-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        h3 {
          font-size: 1.05rem;
          font-weight: 700;
          color: #1f2937;
          margin: 0;
        }
      }
      .empty-mini {
        text-align: center;
        padding: 24px;
        background: #f8fafc;
        border-radius: 14px;
        ion-icon {
          font-size: 32px;
          color: #d1d5db;
        }
        p {
          color: #9ca3af;
          font-size: 0.85rem;
          margin: 4px 0 0;
        }
      }

      .booking-card {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 12px;
        background: white;
        border-radius: 16px;
        margin-bottom: 10px;
        border: 1px solid #eef2f7;
        box-shadow: 0 4px 16px rgba(15, 23, 42, 0.06);
      }
      .booking-date {
        width: 48px;
        height: 48px;
        border-radius: 12px;
        flex-shrink: 0;
        background: linear-gradient(135deg, #eff6ff, #dbeafe);
        text-align: center;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
      }
      .b-day {
        font-size: 1.1rem;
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
      .booking-info {
        flex: 1;
        min-width: 0;
      }
      .booking-info h4 {
        font-size: 0.9rem;
        font-weight: 700;
        color: #1f2937;
        margin: 0 0 1px;
      }
      .booking-info p {
        font-size: 0.8rem;
        color: #6b7280;
        margin: 0 0 2px;
      }
      .b-time {
        display: flex;
        align-items: center;
        gap: 3px;
        font-size: 0.75rem;
        color: #9ca3af;
      }
      .b-time ion-icon {
        font-size: 12px;
      }

      .msg-card {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 12px;
        background: white;
        border-radius: 16px;
        margin-bottom: 10px;
        border: 1px solid #eef2f7;
        cursor: pointer;
        box-shadow: 0 4px 16px rgba(15, 23, 42, 0.06);
      }
      .msg-avatar {
        width: 42px;
        height: 42px;
        border-radius: 12px;
        flex-shrink: 0;
        background: linear-gradient(135deg, #a78bfa, #818cf8);
        display: flex;
        align-items: center;
        justify-content: center;
        color: white;
        font-weight: 700;
        font-size: 1rem;
      }
      .msg-info {
        flex: 1;
        min-width: 0;
      }
      .msg-name {
        font-weight: 600;
        font-size: 0.9rem;
        color: #1f2937;
        display: block;
      }
      .msg-preview {
        font-size: 0.8rem;
        color: #6b7280;
        display: block;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .msg-meta {
        flex-shrink: 0;
        text-align: right;
      }
      .msg-time {
        font-size: 0.72rem;
        color: #9ca3af;
        display: block;
        margin-bottom: 4px;
      }
    `,
  ],
})
export class DashboardComponent implements OnInit {
  upcoming: Rezervacija[] = [];
  recentBookings: Rezervacija[] = [];
  conversations: Konverzacija[] = [];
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
  teacherData?: Nastavnik;
  studentReviews: (Recenzija & { nastavnikIme: string })[] = [];

  constructor(
    public auth: AuthService,
    private data: DataService,
    private alertCtrl: AlertController,
    private toastCtrl: ToastController,
    private seo: SeoService,
    private notifications: ChatNotificationService,
    public obavjestenja: ObavjestenjaService,
  ) {}

  /** Kartica se prikazuje dok korisnik ne dozvoli ili odbije obavještenja. */
  prikaziObavjestenja = false;

  async ukljuciObavjestenja() {
    // Poziva se direktno iz klika — browseri (posebno Safari) traže korisničku akciju
    await this.notifications.subscribeToWebPush({ requestPermission: true });
    this.prikaziObavjestenja = this.notifications.mozeTrazitiDozvolu;
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      const toast = await this.toastCtrl.create({
        message: 'Obavještenja su uključena.',
        duration: 2000,
        color: 'success',
        icon: 'checkmark-circle',
      });
      toast.present();
    }
  }

  ngOnInit() {
    this.seo.setPage({
      title: 'Kontrolna tabla',
      description:
        'Upravljajte profilom, rezervacijama i porukama na platformi Privatni Časovi.',
      noindex: true,
    });
    // Podaci se učitavaju u ionViewWillEnter (Ionic ga zove i pri prvom ulasku)
  }

  ionViewWillEnter() {
    this.prikaziObavjestenja = this.notifications.mozeTrazitiDozvolu;
    this.loadDashboardData();
  }

  private loadDashboardData() {
    this.upcoming = [];
    this.recentBookings = [];
    this.conversations = [];
    this.teacherData = undefined;
    this.studentReviews = [];

    const currentUser = this.auth.currentUser;
    if (!currentUser) return;

    const loadDataForUser = (userId: string) => {
      this.data
        .getRezervacije(userId, currentUser.uloga as 'nastavnik' | 'ucenik')
        .subscribe((r) => {
          const own =
            currentUser.uloga === 'nastavnik'
              ? r.filter((x) => x.nastavnikId === userId)
              : r.filter((x) => x.ucenikId === userId);

          const active = own
            .filter(
              (x) =>
                x.status !== 'otkazano' &&
                x.status !== 'zavrseno' &&
                x.status !== 'istekao',
            )
            .sort(
              (a, b) =>
                new Date(a.datum).getTime() - new Date(b.datum).getTime(),
            )
            .slice(0, 3);
          this.upcoming = active;
          if (active.length === 0) {
            this.recentBookings = [...own]
              .sort(
                (a, b) =>
                  new Date(b.datum).getTime() - new Date(a.datum).getTime(),
              )
              .slice(0, 3);
          } else {
            this.recentBookings = [];
          }
        });

      this.data.getKonverzacije(userId).subscribe((c) => {
        this.conversations = c.slice(0, 3);
      });
    };

    if (this.auth.isNastavnik) {
      this.data.getNastavnikById(currentUser.id).subscribe((nastavnik) => {
        if (nastavnik) {
          this.teacherData = nastavnik;
          loadDataForUser(nastavnik.id);
        } else {
          this.data.getNastavnici().subscribe((list) => {
            const byEmail = list.find((n) => n.email === currentUser.email);
            if (byEmail) {
              this.teacherData = byEmail;
              loadDataForUser(byEmail.id);
            } else {
              this.teacherData = currentUser as Nastavnik;
              loadDataForUser(currentUser.id);
            }
          });
        }
      });
    } else {
      loadDataForUser(currentUser.id);
      // Recenzije direktno sa servera (ne iz keširane liste nastavnika, koja može biti zastarjela);
      // lista nastavnika služi samo za imena
      forkJoin({
        recenzije: this.data.getRecenzijeByUser(currentUser.id),
        nastavnici: this.data.getNastavnici(),
      }).subscribe(({ recenzije, nastavnici }) => {
        const imena = new Map(
          nastavnici.map((n) => [n.id, `${n.ime} ${n.prezime}`]),
        );
        this.studentReviews = recenzije
          .map((r) => ({
            ...r,
            nastavnikIme: imena.get(r.nastavnikId) ?? 'Nastavnik',
          }))
          .sort(
            (a, b) => new Date(b.datum).getTime() - new Date(a.datum).getTime(),
          );
      });
    }
  }

  async deleteReview(review: Recenzija & { nastavnikIme: string }) {
    const alert = await this.alertCtrl.create({
      header: 'Brisanje recenzije',
      message: `Da li ste sigurni da želite da obrišete recenziju za ${review.nastavnikIme}?`,
      buttons: [
        { text: 'Odustani', role: 'cancel' },
        {
          text: 'Obriši',
          role: 'destructive',
          handler: () => {
            this.data.deleteRecenzija(review.id).subscribe({
              next: () => {
                this.studentReviews = this.studentReviews.filter(
                  (r) => r.id !== review.id,
                );
              },
              // Recenziju uklanjamo iz prikaza samo ako ju je server zaista obrisao
              error: async () => {
                const toast = await this.toastCtrl.create({
                  message: 'Recenzija nije obrisana. Pokušajte ponovo.',
                  duration: 3000,
                  color: 'danger',
                  icon: 'alert-circle',
                });
                toast.present();
              },
            });
          },
        },
      ],
    });
    await alert.present();
  }

  getMonthShort(date: Date): string {
    return this.months[new Date(date).getMonth()];
  }

  getStatusColor(s: string): string {
    const map: Record<string, string> = {
      na_cekanju: 'warning',
      potvrdjeno: 'success',
      otkazano: 'danger',
      zavrseno: 'medium',
      istekao: 'medium',
    };
    return map[s] || 'medium';
  }

  getStatusLabel(s: string): string {
    const map: Record<string, string> = {
      na_cekanju: 'Na čekanju',
      potvrdjeno: 'Potvrđeno',
      otkazano: 'Otkazano',
      zavrseno: 'Završeno',
      istekao: 'Isteklo',
    };
    return map[s] || s;
  }

  getNivoLabel(nivo: NivoObrazovanja): string {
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
}
