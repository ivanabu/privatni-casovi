import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { slugify } from '../../utils/seo-slug';
import {
  IonicModule,
  AlertController,
  ToastController,
  Platform,
} from '@ionic/angular';
import { AuthService } from '../../services/auth.service';
import { DataService } from '../../services/data.service';
import { SeoService, SITE_URL } from '../../services/seo.service';
import { ChatNotificationService } from '../../services/chat-notification.service';
import { RezervacijeOutboxService } from '../../services/rezervacije-outbox.service';
import {
  Nastavnik,
  VrstaPripreme,
  NivoObrazovanja,
  ROK_ZA_POTVRDU_MINUTA,
  minimalnaCijena,
  cijenaZaNivo,
  uGradu,
  porukaGreske,
  jeGreskaMreze,
  trenutakUPodgorici,
  Rezervacija,
} from '../../models/models';
import { StarRatingComponent } from '../../components/star-rating/star-rating.component';
import { OnlineUputstvoService } from '../../components/online-uputstvo/online-uputstvo.component';
import { forkJoin, of } from 'rxjs';

@Component({
  selector: 'app-teacher-profile',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    IonicModule,
    StarRatingComponent,
  ],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button
            defaultHref="/nastavnici"
            text="Nazad"
          ></ion-back-button>
        </ion-buttons>
        <ion-title>Profil nastavnika</ion-title>
        <ion-buttons slot="end" *ngIf="teacher">
          <ion-button (click)="podijeliProfil()" aria-label="Podijeli profil">
            <ion-icon slot="icon-only" name="share-social-outline"></ion-icon>
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>

    <ion-content *ngIf="!teacher && greskaUcitavanja">
      <div class="greska-ucitavanja">
        <ion-icon name="cloud-offline-outline"></ion-icon>
        <p>Profil trenutno nije moguće učitati. Provjerite internet konekciju.</p>
        <ion-button shape="round" (click)="ucitajProfil()">Pokušaj ponovo</ion-button>
      </div>
    </ion-content>

    <ion-content *ngIf="teacher">
      <!-- PROFILE HEADER -->
      <div class="profile-header">
        <div class="profile-bg"></div>
        <div class="profile-info">
          <div class="avatar" [style.background]="getAvatarColor()">
            {{ teacher.ime[0] }}{{ teacher.prezime[0] }}
          </div>
          <h1>{{ teacher.ime }} {{ teacher.prezime }}</h1>
          <div class="location">
            <ion-icon name="location-outline"></ion-icon>
            <span class="cap-first">{{ teacher.grad }}</span>
            <span *ngIf="teacher.dioGrada"
              >, <span class="cap-first">{{ teacher.dioGrada }}</span></span
            >
          </div>
          <div class="badges-row">
            <ion-badge color="success" *ngIf="teacher.verifikovan">
              <ion-icon name="checkmark-circle"></ion-icon> Verifikovan
            </ion-badge>
            <ion-badge color="tertiary" *ngIf="teacher.online">
              <ion-icon name="videocam-outline"></ion-icon> Online
            </ion-badge>
            <ion-badge color="secondary" *ngIf="teacher.lokacija">
              <ion-icon name="navigate-outline"></ion-icon> Uživo
            </ion-badge>
          </div>
          <app-star-rating
            [value]="teacher.ocjena"
            [showValue]="true"
            [reviewCount]="teacher.brojRecenzija"
            [size]="20"
          ></app-star-rating>
        </div>
      </div>

      <!-- ACTION BUTTONS -->
      <div class="action-buttons" *ngIf="!auth.isNastavnik">
        <ion-button
          expand="block"
          shape="round"
          (click)="openBooking()"
          class="book-btn"
        >
          <ion-icon name="calendar-outline" slot="start"></ion-icon>
          Zakaži čas — od €{{ minCijena }}/sat
        </ion-button>
        <ion-button
          expand="block"
          shape="round"
          fill="outline"
          (click)="openMessage()"
        >
          <ion-icon name="chatbubble-outline" slot="start"></ion-icon>
          Pošalji poruku
        </ion-button>
      </div>

      <!-- SEGMENTS -->
      <ion-segment [(ngModel)]="activeTab" mode="md">
        <ion-segment-button value="info"
          ><ion-label>Informacije</ion-label></ion-segment-button
        >
        <ion-segment-button value="recenzije">
          <ion-label>Recenzije ({{ teacher.brojRecenzija }})</ion-label>
        </ion-segment-button>
        <ion-segment-button value="raspored"
          ><ion-label>Raspored</ion-label></ion-segment-button
        >
      </ion-segment>

      <!-- INFO TAB -->
      <div class="tab-content" *ngIf="activeTab === 'info'">
        <div class="info-card">
          <h3><ion-icon name="person-outline"></ion-icon> O nastavniku</h3>
          <p>{{ teacher.opis }}</p>
        </div>

        <div class="info-card">
          <h3><ion-icon name="book-outline"></ion-icon> Predmeti</h3>
          <div class="chips-row">
            <a
              *ngFor="let p of teacher.predmeti"
              [routerLink]="predmetLink(p)"
              class="chip-link"
            >
              <ion-chip color="primary">
                <ion-label>{{ p }}</ion-label>
              </ion-chip>
            </a>
          </div>
        </div>

        <div class="info-card" *ngIf="teacher.instrumenti?.length">
          <h3>
            <ion-icon name="musical-notes-outline"></ion-icon> Muzički
            instrumenti
          </h3>
          <div class="chips-row">
            <ion-chip *ngFor="let i of teacher.instrumenti" color="secondary">
              <ion-label>{{ i }}</ion-label>
            </ion-chip>
          </div>
        </div>

        <div class="info-card">
          <h3><ion-icon name="school-outline"></ion-icon> Nivoi obrazovanja</h3>
          <div class="chips-row">
            <ion-chip *ngFor="let n of teacher.nivoi" color="tertiary" outline>
              <ion-label>{{ getNivoLabel(n) }}</ion-label>
            </ion-chip>
          </div>
          <div class="nivo-prices" *ngIf="nivoWithPrices.length > 0">
            <div class="nivo-price-row" *ngFor="let entry of nivoWithPrices">
              <span class="nivo-price-label">{{
                getNivoLabel(entry.nivo)
              }}</span>
              <span class="nivo-price-value">€{{ entry.cijena }}/sat</span>
            </div>
          </div>
        </div>

        <div class="info-card" *ngIf="teacher.priprema?.length">
          <h3>
            <ion-icon name="trophy-outline"></ion-icon> Priprema za ispite
          </h3>
          <div class="chips-row">
            <ion-chip
              *ngFor="let p of teacher.priprema"
              color="secondary"
              outline
            >
              <ion-label>{{ getPripremaLabel(p) }}</ion-label>
            </ion-chip>
          </div>
        </div>

        <div class="info-card" *ngIf="teacher.grupniCasovi">
          <h3><ion-icon name="people-outline"></ion-icon> Grupni časovi</h3>
          <p class="group-note" *ngIf="!teacher.grupnePonude?.length">
            Trenutno nema definisanih grupnih ponuda.
          </p>
          <div class="group-offers" *ngIf="teacher.grupnePonude?.length">
            <div class="group-offer" *ngFor="let g of teacher.grupnePonude">
              <div class="offer-subject">{{ g.predmet }}</div>
              <div class="offer-meta">
                Do {{ g.maxUcenika }} učenika · €{{ g.cijenaPoUceniku }} po
                učeniku
              </div>
            </div>
          </div>
          <div class="group-terms" *ngIf="activeGroupTerms.length">
            <div class="group-term" *ngFor="let t of activeGroupTerms">
              <div class="term-main">
                <strong>{{ t.predmet }}</strong> ·
                {{ t.datum | date: 'dd.MM.yyyy.' }} · {{ t.vrijeme }}
              </div>
              <div class="term-meta">
                Slobodna mjesta: {{ t.maxUcenika - t.prijavljeni }} · €{{
                  t.cijenaPoUceniku
                }}
                po učeniku
              </div>
            </div>
          </div>
        </div>

        <div class="stats-grid">
          <div class="stat-card">
            <ion-icon name="ribbon-outline" color="warning"></ion-icon>
            <div class="stat-value">{{ teacher.iskustvo }}</div>
            <div class="stat-label">God. iskustva</div>
          </div>
          <div class="stat-card">
            <ion-icon name="star-outline" color="warning"></ion-icon>
            <div class="stat-value">{{ teacher.ocjena }}</div>
            <div class="stat-label">Ocjena</div>
          </div>
          <div class="stat-card">
            <ion-icon name="chatbubbles-outline" color="primary"></ion-icon>
            <div class="stat-value">{{ teacher.brojRecenzija }}</div>
            <div class="stat-label">Recenzija</div>
          </div>
          <div class="stat-card">
            <ion-icon name="cash-outline" color="success"></ion-icon>
            <div class="stat-value">od €{{ minCijena }}</div>
            <div class="stat-label">Po satu</div>
          </div>
        </div>
      </div>

      <!-- REVIEWS TAB -->
      <div class="tab-content" *ngIf="activeTab === 'recenzije'">
        <div class="review-summary">
          <div class="big-rating">
            <span class="big-num">{{ teacher.ocjena }}</span>
            <app-star-rating
              [value]="teacher.ocjena"
              [size]="22"
            ></app-star-rating>
            <span class="review-total"
              >{{ teacher.brojRecenzija }} recenzija</span
            >
          </div>
        </div>

        <!-- ADD REVIEW -->
        <div
          class="add-review-card"
          *ngIf="auth.isLoggedIn && !auth.isNastavnik"
        >
          <ng-container *ngIf="!hasCompletedBooking">
            <div class="no-booking-notice">
              <ion-icon name="information-circle-outline"></ion-icon>
              <p>
                Moguće je ostaviti recenziju samo nastavnicima kod kojih ste
                održali makar jedan čas.
              </p>
            </div>
          </ng-container>
          <ng-container *ngIf="hasCompletedBooking && alreadyReviewed">
            <div class="already-reviewed-notice">
              <ion-icon name="checkmark-circle-outline"></ion-icon>
              <p>Već ste ostavili recenziju ovom nastavniku.</p>
            </div>
          </ng-container>
          <ng-container *ngIf="hasCompletedBooking && !alreadyReviewed">
            <h4>Ostavite recenziju</h4>
            <app-star-rating
              [value]="newRating"
              [interactive]="true"
              [size]="28"
              (ratingChange)="newRating = $event"
            ></app-star-rating>
            <ion-textarea
              [(ngModel)]="newComment"
              placeholder="Napišite vaš komentar..."
              rows="3"
              class="review-textarea"
            ></ion-textarea>
            <ion-button
              size="small"
              shape="round"
              (click)="submitReview()"
              [disabled]="!newRating"
            >
              Objavi recenziju
            </ion-button>
          </ng-container>
        </div>

        <!-- REVIEWS LIST -->
        <div class="review-card" *ngFor="let r of teacher.recenzije">
          <div class="review-header">
            <div class="reviewer-avatar">{{ r.ucenikIme[0] }}</div>
            <div class="reviewer-info">
              <span class="reviewer-name">{{ r.ucenikIme }}</span>
              <span class="review-date">{{
                r.datum | date: 'dd.MM.yyyy.'
              }}</span>
            </div>
            <app-star-rating [value]="r.ocjena" [size]="14"></app-star-rating>
          </div>
          <p class="review-text">{{ r.komentar }}</p>
        </div>
      </div>

      <!-- SCHEDULE TAB -->
      <div class="tab-content" *ngIf="activeTab === 'raspored'">
        <div class="schedule-day-card" *ngFor="let group of groupedSchedule">
          <div class="schedule-day">
            <ion-icon name="calendar-outline"></ion-icon>
            {{ group.day }}
          </div>
          <div class="schedule-slots" *ngIf="!group.wholeDayFree">
            <span class="schedule-slot" *ngFor="let slot of group.slots">
              {{ slot.od }} — {{ slot.do }}
            </span>
          </div>
          <div class="schedule-slots" *ngIf="group.wholeDayFree">
            <span class="schedule-slot schedule-slot--free">
              <ion-icon name="sunny-outline"></ion-icon>
              Slobodan cijeli dan
            </span>
          </div>
        </div>
        <div class="schedule-note">
          <ion-icon name="information-circle-outline"></ion-icon>
          Tačan termin dogovorite direktno sa nastavnikom putem poruke ili pri
          rezervaciji.
        </div>
      </div>
    </ion-content>

    <!-- BOOKING MODAL -->
    <ion-modal
      [isOpen]="showBookingModal"
      (didDismiss)="showBookingModal = false"
    >
      <ng-template>
        <ion-header>
          <ion-toolbar>
            <ion-title>Zakaži čas</ion-title>
            <ion-buttons slot="end">
              <ion-button (click)="showBookingModal = false"
                >Zatvori</ion-button
              >
            </ion-buttons>
          </ion-toolbar>
        </ion-header>
        <ion-content class="ion-padding" *ngIf="teacher">
          <div class="booking-teacher">
            <div class="booking-avatar" [style.background]="getAvatarColor()">
              {{ teacher.ime[0] }}{{ teacher.prezime[0] }}
            </div>
            <div>
              <h3>{{ teacher.ime }} {{ teacher.prezime }}</h3>
              <p>€{{ effectiveCijenaPoSatu }} / sat</p>
            </div>
          </div>

          <!-- Grupni časovi su sakriveni dok backend ne podrži grupne termine -->
          <ion-segment
            *ngIf="teacher.grupniCasovi"
            [(ngModel)]="bookingTip"
            mode="md"
            class="booking-seg"
          >
            <ion-segment-button value="individualni"
              ><ion-label>Individualni</ion-label></ion-segment-button
            >
            <ion-segment-button
              value="grupni"
              [disabled]="!teacher.grupniCasovi"
              ><ion-label>Grupni</ion-label></ion-segment-button
            >
          </ion-segment>

          <!-- Način časa: izbor samo kad nastavnik drži i online časove i časove uživo.
               Ništa nije unaprijed izabrano, da niko slučajno ne zakaže čas uživo. -->
          <p
            class="nacin-label"
            *ngIf="teacher.online && teacher.lokacija"
            [class.nacin-label--fali]="nacinFali"
          >
            Način časa
            <span *ngIf="!bookingNacin">— izaberite uživo ili online</span>
          </p>
          <ion-segment
            *ngIf="teacher.online && teacher.lokacija"
            [(ngModel)]="bookingNacin"
            (ionChange)="nacinFali = false"
            mode="md"
            class="booking-seg"
            [class.booking-seg--fali]="nacinFali"
          >
            <ion-segment-button value="uzivo"
              ><ion-label>Uživo</ion-label></ion-segment-button
            >
            <ion-segment-button value="online"
              ><ion-label>Online</ion-label></ion-segment-button
            >
          </ion-segment>
          <p class="online-hint" *ngIf="teacher.online && bookingNacin === 'online'">
            <ion-icon name="videocam-outline"></ion-icon>
            <span
              ><ng-container *ngIf="!teacher.lokacija"
                >Ovaj nastavnik drži samo online časove. </ng-container
              >Nastavnik će dodati link za video poziv (Zoom, Google Meet…).
              Naći ćete ga u Terminima, uz dugme „Uđi u čas“.
              <button type="button" class="kako-link" (click)="uputstvoOnline.otvori('ucenik')">
                Kako funkcioniše?
              </button></span
            >
          </p>

          <ion-list lines="none">
            <ion-item class="booking-item">
              <ion-icon
                name="book-outline"
                slot="start"
                color="primary"
              ></ion-icon>
              <ion-select
                [(ngModel)]="bookingPredmet"
                placeholder="Izaberite predmet ili instrument"
                interface="popover"
                (ionFocus)="blurActiveElement()"
              >
                <ion-select-option
                  *ngFor="let p of availableSubjects"
                  [value]="p"
                  >{{ p }}</ion-select-option
                >
              </ion-select>
            </ion-item>

            <ion-item
              class="booking-item"
              *ngIf="bookingTip === 'individualni' && teacher.nivoi.length > 0"
            >
              <ion-icon
                name="school-outline"
                slot="start"
                color="primary"
              ></ion-icon>
              <ion-select
                [(ngModel)]="bookingNivo"
                placeholder="Nivo obrazovanja"
                interface="popover"
              >
                <ion-select-option *ngFor="let n of teacher.nivoi" [value]="n">
                  {{ getNivoLabel(n)
                  }}<ng-container *ngIf="teacher.cijenaPoNivou?.[n]">
                    — €{{ teacher.cijenaPoNivou![n] }}/sat</ng-container
                  >
                </ion-select-option>
              </ion-select>
            </ion-item>

            <ion-item class="booking-item">
              <ion-icon
                name="calendar-outline"
                slot="start"
                color="primary"
              ></ion-icon>
              <ion-datetime-button datetime="bookingDate"></ion-datetime-button>
              <ion-modal [keepContentsMounted]="true">
                <ng-template>
                  <ion-datetime
                    id="bookingDate"
                    [(ngModel)]="bookingDatum"
                    presentation="date"
                    [min]="minDate"
                    locale="sr-Latn-ME"
                    [firstDayOfWeek]="1"
                  ></ion-datetime>
                </ng-template>
              </ion-modal>
            </ion-item>

            <ion-item class="booking-item">
              <ion-icon
                name="time-outline"
                slot="start"
                color="primary"
              ></ion-icon>
              <ion-select
                [(ngModel)]="bookingVrijeme"
                placeholder="Izaberite vrijeme"
                interface="action-sheet"
              >
                <ion-select-option
                  *ngFor="let t of availableTimeSlots"
                  [value]="t"
                  >{{ t }}</ion-select-option
                >
              </ion-select>
              <p
                class="no-slots"
                *ngIf="bookingDatum && availableTimeSlots.length === 0"
              >
                Nema slobodnih termina za izabrani dan.
              </p>
            </ion-item>

            <ion-item class="booking-item">
              <ion-icon
                name="hourglass-outline"
                slot="start"
                color="primary"
              ></ion-icon>
              <ion-select
                [(ngModel)]="bookingTrajanje"
                placeholder="Trajanje"
                interface="action-sheet"
              >
                <ion-select-option [value]="60">60 minuta</ion-select-option>
                <ion-select-option [value]="90">90 minuta</ion-select-option>
                <ion-select-option [value]="120">120 minuta</ion-select-option>
              </ion-select>
            </ion-item>

            <ion-item class="booking-item">
              <ion-icon
                name="create-outline"
                slot="start"
                color="primary"
              ></ion-icon>
              <ion-textarea
                [(ngModel)]="bookingNapomena"
                placeholder="Napomena (opciono)"
                rows="2"
              ></ion-textarea>
            </ion-item>
          </ion-list>

          <div class="group-hint" *ngIf="bookingTip === 'grupni'">
            <div *ngIf="selectedGroupOffer; else noGroupOffer">
              Grupni čas iz {{ selectedGroupOffer.predmet }} · Do
              {{ selectedGroupOffer.maxUcenika }} učenika · €{{
                selectedGroupOffer.cijenaPoUceniku
              }}
              po učeniku
            </div>
            <ng-template #noGroupOffer>
              Ovaj predmet trenutno nije dostupan za grupne časove.
            </ng-template>
          </div>

          <div class="booking-summary">
            <div class="summary-row">
              <span>Cijena po satu</span>
              <span>€{{ effectiveCijenaPoSatu }}</span>
            </div>
            <div class="summary-row">
              <span>Trajanje</span>
              <span>{{ bookingTrajanje }} min</span>
            </div>
            <div class="summary-row total">
              <span>Ukupno</span>
              <span
                >€{{
                  ((effectiveCijenaPoSatu * bookingTrajanje) / 60).toFixed(2)
                }}</span
              >
            </div>
          </div>

          <ion-button
            expand="block"
            shape="round"
            (click)="confirmBooking()"
            [disabled]="bookingLoading"
            class="confirm-btn"
          >
            <ion-spinner
              *ngIf="bookingLoading"
              name="crescent"
              slot="start"
            ></ion-spinner>
            {{ bookingLoading ? 'Slanje...' : 'Potvrdi rezervaciju' }}
          </ion-button>
        </ion-content>
      </ng-template>
    </ion-modal>

    <!-- AUTH PROMPT MODAL -->
    <ion-modal
      [isOpen]="showAuthModal"
      (didDismiss)="showAuthModal = false"
      [breakpoints]="[0, 0.5]"
      [initialBreakpoint]="0.5"
      [handle]="true"
      cssClass="auth-prompt-modal"
    >
      <ng-template>
        <ion-content class="auth-prompt-sheet">
          <div class="auth-prompt-content">
            <div class="auth-prompt-icon-wrap">
              <ion-icon
                [name]="
                  authModalAction === 'poruka'
                    ? 'chatbubble-outline'
                    : 'calendar-outline'
                "
              ></ion-icon>
            </div>
            <h2 class="auth-prompt-title">
              {{
                authModalAction === 'poruka'
                  ? 'Slanje poruke'
                  : 'Zakazivanje časa'
              }}
            </h2>
            <p class="auth-prompt-text">
              <ng-container *ngIf="authModalAction === 'poruka'">
                Da biste poslali poruku nastavniku, potrebno je da budete
                ulogovani.
              </ng-container>
              <ng-container *ngIf="authModalAction === 'cas'">
                Da biste zakazali čas, potrebno je da budete ulogovani.
              </ng-container>
            </p>
            <div class="auth-prompt-actions">
              <ion-button
                expand="block"
                shape="round"
                size="large"
                (click)="goToLogin()"
              >
                <ion-icon name="log-in-outline" slot="start"></ion-icon>
                Prijavi se
              </ion-button>
              <ion-button
                expand="block"
                shape="round"
                fill="clear"
                color="medium"
                (click)="showAuthModal = false"
              >
                Zatvori
              </ion-button>
            </div>
          </div>
        </ion-content>
      </ng-template>
    </ion-modal>
  `,
  styles: [
    `
      .greska-ucitavanja {
        max-width: 420px;
        margin: 64px auto;
        padding: 0 24px;
        text-align: center;
        color: #64748b;
      }
      .greska-ucitavanja ion-icon {
        font-size: 48px;
        color: #cbd5e1;
      }
      .chip-link {
        text-decoration: none;
      }
      .auth-prompt-sheet {
        --background: transparent;
      }
      .auth-prompt-content {
        display: flex;
        flex-direction: column;
        align-items: center;
        text-align: center;
        padding: 16px 28px 32px;
        gap: 12px;
      }
      .auth-prompt-icon-wrap {
        width: 72px;
        height: 72px;
        border-radius: 22px;
        background: linear-gradient(135deg, #0c2d48, #2980b9);
        display: flex;
        align-items: center;
        justify-content: center;
        margin-bottom: 4px;
        box-shadow: 0 8px 20px rgba(41, 128, 185, 0.35);
      }
      .auth-prompt-icon-wrap ion-icon {
        font-size: 34px;
        color: #fff;
      }
      .auth-prompt-title {
        font-size: 20px;
        font-weight: 700;
        margin: 0;
        color: var(--ion-text-color);
      }
      .auth-prompt-text {
        font-size: 14px;
        line-height: 1.5;
        text-align: center;
        color: var(--ion-color-medium);
        margin: 0;
        max-width: 280px;
      }
      .auth-prompt-actions {
        width: 100%;
        display: flex;
        flex-direction: column;
        gap: 4px;
        margin-top: 8px;
      }
      .profile-header {
        position: relative;
        padding: 60px 0 24px;
        text-align: center;
      }
      .profile-bg {
        position: absolute;
        inset: 0;
        height: 120px;
        background: linear-gradient(135deg, #0c2d48, #2980b9);
      }
      .profile-info {
        position: relative;
        z-index: 1;
        max-width: var(--app-max-width);
        margin: 0 auto;
        padding: 0 16px;
      }
      .avatar {
        width: 80px;
        height: 80px;
        border-radius: 20px;
        margin: 0 auto 12px;
        display: flex;
        align-items: center;
        justify-content: center;
        color: white;
        font-weight: 700;
        font-size: 1.5rem;
        border: 4px solid white;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
      }
      .profile-info h1 {
        font-size: 1.4rem;
        font-weight: 800;
        margin: 0 0 4px;
        color: #1f2937;
      }
      .location {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 4px;
        color: #6b7280;
        font-size: 0.9rem;
        margin-bottom: 8px;
      }
      .badges-row {
        display: flex;
        gap: 6px;
        justify-content: center;
        margin-bottom: 8px;
        flex-wrap: wrap;
      }
      .badges-row ion-badge {
        font-size: 0.72rem;
        padding: 4px 8px;
      }
      .badges-row ion-icon {
        margin-right: 2px;
        font-size: 11px;
      }

      .action-buttons {
        padding: 0 16px 12px;
        max-width: var(--app-max-width);
        margin: 0 auto;
      }
      .action-buttons ion-button {
        margin-bottom: 8px;
      }
      .book-btn {
        --background: linear-gradient(135deg, #0ea5e9, #0284c7);
        font-weight: 700;
      }

      ion-segment {
        --background: #f3f4f6;
        margin: 0 auto;
        border-radius: 10px;
        max-width: var(--app-max-width);
      }
      ion-segment-button {
        --indicator-color: var(--ion-color-primary);
        --color-checked: var(--ion-color-primary);
        font-size: 0.82rem;
        min-height: 40px;
      }

      .tab-content {
        padding: 16px;
        max-width: var(--app-max-width);
        margin: 0 auto;
      }
      .info-card {
        background: white;
        border-radius: 14px;
        padding: 16px;
        margin-bottom: 12px;
        border: 1px solid #f0f0f0;
        h3 {
          font-size: 0.95rem;
          font-weight: 700;
          color: #1f2937;
          margin: 0 0 8px;
          display: flex;
          align-items: center;
          gap: 6px;
          ion-icon {
            color: var(--ion-color-primary);
            font-size: 18px;
          }
        }
        p {
          font-size: 0.88rem;
          color: #4b5563;
          line-height: 1.6;
          margin: 0;
        }
      }
      .chips-row {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }

      .stats-grid {
        display: grid;
        grid-template-columns: repeat(2, 1fr);
        gap: 10px;
        margin-top: 4px;
      }
      .stat-card {
        background: white;
        border-radius: 14px;
        padding: 16px;
        text-align: center;
        border: 1px solid #f0f0f0;
        ion-icon {
          font-size: 24px;
        }
        .stat-value {
          font-size: 1.3rem;
          font-weight: 800;
          color: #1f2937;
          margin: 4px 0 2px;
        }
        .stat-label {
          font-size: 0.75rem;
          color: #6b7280;
        }
      }

      .review-summary {
        text-align: center;
        padding: 16px 0;
      }
      .big-rating {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 4px;
      }
      .big-num {
        font-size: 2.5rem;
        font-weight: 800;
        color: #1f2937;
        line-height: 1;
      }
      .review-total {
        font-size: 0.82rem;
        color: #6b7280;
      }

      .add-review-card {
        background: #f8fafc;
        border-radius: 14px;
        padding: 16px;
        margin-bottom: 16px;
        border: 1px dashed #d1d5db;
        h4 {
          font-size: 0.95rem;
          font-weight: 700;
          margin: 0 0 8px;
          color: #374151;
        }
      }
      .no-booking-notice,
      .already-reviewed-notice {
        display: flex;
        align-items: flex-start;
        gap: 8px;
        font-size: 0.85rem;
        color: #6b7280;
        ion-icon {
          font-size: 18px;
          flex-shrink: 0;
          margin-top: 1px;
        }
        p {
          margin: 0;
          line-height: 1.4;
        }
      }
      .already-reviewed-notice {
        color: #16a34a;
        ion-icon {
          color: #16a34a;
        }
      }
      .review-textarea {
        --background: white;
        --border-radius: 10px;
        margin: 10px 0;
        border: 1px solid #e5e7eb;
        --padding-start: 12px;
      }

      .review-card {
        background: white;
        border-radius: 14px;
        padding: 14px;
        margin-bottom: 10px;
        border: 1px solid #f0f0f0;
      }
      .review-header {
        display: flex;
        align-items: center;
        gap: 10px;
        margin-bottom: 8px;
      }
      .reviewer-avatar {
        width: 36px;
        height: 36px;
        border-radius: 10px;
        flex-shrink: 0;
        background: linear-gradient(135deg, #a78bfa, #818cf8);
        display: flex;
        align-items: center;
        justify-content: center;
        color: white;
        font-weight: 700;
        font-size: 0.85rem;
      }
      .reviewer-info {
        flex: 1;
      }
      .reviewer-name {
        font-weight: 600;
        font-size: 0.88rem;
        color: #1f2937;
        display: block;
      }
      .review-date {
        font-size: 0.75rem;
        color: #9ca3af;
      }
      .review-text {
        font-size: 0.85rem;
        color: #4b5563;
        line-height: 1.55;
        margin: 0;
      }

      .schedule-card {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 14px 16px;
        background: white;
        border-radius: 12px;
        margin-bottom: 8px;
        border: 1px solid #f0f0f0;
      }
      .schedule-day-card {
        padding: 14px 16px;
        background: white;
        border-radius: 12px;
        margin-bottom: 8px;
        border: 1px solid #f0f0f0;
        display: grid;
        gap: 8px;
      }
      .schedule-day {
        display: flex;
        align-items: center;
        gap: 8px;
        font-weight: 600;
        color: #1f2937;
        font-size: 0.9rem;
        ion-icon {
          color: var(--ion-color-primary);
        }
      }
      .schedule-time {
        font-size: 0.88rem;
        color: #6b7280;
        font-weight: 500;
      }
      .schedule-slots {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }
      .schedule-slot {
        font-size: 0.82rem;
        color: #475569;
        background: #f1f5f9;
        padding: 4px 8px;
        border-radius: 999px;
        display: inline-flex;
        align-items: center;
        gap: 4px;
      }
      .schedule-slot--free {
        color: #15803d;
        background: #dcfce7;
        border: 1px solid #bbf7d0;
        ion-icon {
          font-size: 0.9rem;
        }
      }
      .schedule-note {
        display: flex;
        gap: 8px;
        padding: 12px;
        border-radius: 10px;
        background: #eff6ff;
        font-size: 0.82rem;
        color: #1e40af;
        margin-top: 8px;
        ion-icon {
          flex-shrink: 0;
          font-size: 18px;
        }
      }

      /* BOOKING MODAL */
      .booking-teacher {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 12px;
        background: #f8fafc;
        border-radius: 14px;
        margin-bottom: 16px;
        h3 {
          font-size: 1rem;
          font-weight: 700;
          margin: 0;
          color: #1f2937;
        }
        p {
          font-size: 0.88rem;
          color: var(--ion-color-primary);
          margin: 2px 0 0;
          font-weight: 600;
        }
      }
      .booking-avatar {
        width: 48px;
        height: 48px;
        border-radius: 12px;
        flex-shrink: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        color: white;
        font-weight: 700;
        font-size: 1rem;
      }
      .booking-item {
        --background: #f8fafc;
        --border-radius: 12px;
        margin-bottom: 10px;
        --min-height: 50px;
      }
      .no-slots {
        font-size: 0.78rem;
        color: #ef4444;
        margin: 4px 0 0;
      }
      .booking-seg {
        --background: #f3f4f6;
        border-radius: 10px;
        margin: 6px 0 12px;
      }
      .online-hint {
        display: flex;
        gap: 8px;
        align-items: flex-start;
        background: #eff6ff;
        border-radius: 12px;
        padding: 10px 12px;
        margin: 0 0 12px;
        font-size: 0.82rem;
        line-height: 1.4;
        color: #1e3a8a;
      }
      .online-hint ion-icon {
        flex-shrink: 0;
        font-size: 1.1rem;
        margin-top: 1px;
      }
      .kako-link {
        padding: 0;
        border: 0;
        background: none;
        color: #2563eb;
        font: inherit;
        font-weight: 600;
        text-decoration: underline;
        cursor: pointer;
      }
      .nacin-label {
        margin: 4px 0 -2px;
        font-size: 0.82rem;
        font-weight: 600;
        color: #374151;
      }
      .nacin-label span {
        font-weight: 400;
        color: #6b7280;
      }
      .nacin-label--fali,
      .nacin-label--fali span {
        color: #dc2626;
      }
      .booking-seg--fali {
        outline: 2px solid #fca5a5;
      }
      .group-hint {
        background: #f8fafc;
        border: 1px dashed #d1d5db;
        border-radius: 12px;
        padding: 10px 12px;
        font-size: 0.82rem;
        color: #374151;
        margin-top: 6px;
      }
      .booking-summary {
        background: #f8fafc;
        border-radius: 14px;
        padding: 14px 16px;
        margin: 16px 0;
      }
      .summary-row {
        display: flex;
        justify-content: space-between;
        padding: 4px 0;
        font-size: 0.88rem;
        color: #6b7280;
        &.total {
          font-weight: 700;
          font-size: 1.05rem;
          color: #1f2937;
          border-top: 1px solid #e5e7eb;
          padding-top: 8px;
          margin-top: 4px;
        }
      }
      .confirm-btn {
        --border-radius: 14px;
        font-weight: 700;
        height: 52px;
        margin-top: 8px;
      }
      .group-note {
        font-size: 0.85rem;
        color: #6b7280;
        margin: 0;
      }
      .group-offers {
        display: grid;
        gap: 8px;
        margin-top: 8px;
      }
      .group-offer {
        background: #f8fafc;
        border: 1px solid #e5e7eb;
        border-radius: 10px;
        padding: 10px 12px;
      }
      .offer-subject {
        font-weight: 700;
        color: #1f2937;
        font-size: 0.9rem;
      }
      .offer-meta {
        font-size: 0.8rem;
        color: #6b7280;
        margin-top: 2px;
      }
      .group-terms {
        margin-top: 10px;
        display: grid;
        gap: 8px;
      }
      .group-term {
        border: 1px solid #e5e7eb;
        border-radius: 10px;
        padding: 10px 12px;
        background: #ffffff;
      }
      .term-main {
        font-size: 0.88rem;
        color: #111827;
      }
      .term-meta {
        font-size: 0.78rem;
        color: #6b7280;
        margin-top: 2px;
      }
      .nivo-prices {
        margin-top: 10px;
        border-top: 1px solid #f1f5f9;
        padding-top: 8px;
        display: grid;
        gap: 4px;
      }
      .nivo-price-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        font-size: 0.85rem;
      }
      .nivo-price-label {
        color: #374151;
      }
      .nivo-price-value {
        font-weight: 700;
        color: var(--ion-color-primary);
      }
    `,
  ],
})
export class TeacherProfileComponent implements OnInit {
  teacher?: Nastavnik;
  activeTab = 'info';
  showBookingModal = false;
  showAuthModal = false;
  authModalAction: 'poruka' | 'cas' = 'cas';
  bookingLoading = false;
  newRating = 0;
  newComment = '';
  alreadyReviewed = false;
  hasCompletedBooking = false;
  groupedSchedule: {
    day: string;
    slots: { od: string; do: string }[];
    wholeDayFree: boolean;
  }[] = [];

  bookingTip: 'individualni' | 'grupni' = 'individualni';
  /** Uživo ili online (video poziv); bira se samo kad nastavnik drži online časove */
  /** null: nastavnik drži i uživo i online, a učenik još nije izabrao */
  bookingNacin: 'uzivo' | 'online' | null = null;
  /** Učenik je pokušao da zakaže bez izbora načina časa */
  nacinFali = false;
  bookingNivo: string = '';
  bookingPredmet = '';
  bookingDatum = '';
  bookingVrijeme = '';
  bookingTrajanje = 60;
  bookingNapomena = '';
  // Lokalni današnji datum (toISOString bi dao UTC datum, koji je iza ponoći još jučerašnji)
  minDate = this.formatLocalDate(new Date());
  timeSlots = [
    '08:00',
    '08:30',
    '09:00',
    '09:30',
    '10:00',
    '10:30',
    '11:00',
    '11:30',
    '12:00',
    '12:30',
    '13:00',
    '13:30',
    '14:00',
    '14:30',
    '15:00',
    '15:30',
    '16:00',
    '16:30',
    '17:00',
    '17:30',
    '18:00',
    '18:30',
    '19:00',
    '19:30',
    '20:00',
  ];

  private buildGroupedSchedule(
    items: { dan: string; od: string; do: string }[],
  ) {
    const order = [
      'Ponedeljak',
      'Utorak',
      'Srijeda',
      'Četvrtak',
      'Petak',
      'Subota',
      'Nedjelja',
    ];
    const map = new Map<
      string,
      {
        day: string;
        slots: { od: string; do: string }[];
        wholeDayFree: boolean;
      }
    >();

    // Initialise all 7 days as whole-day-free
    order.forEach((day) =>
      map.set(day, { day, slots: [], wholeDayFree: true }),
    );

    (items || []).forEach((d) => {
      const entry = map.get(d.dan);
      if (entry) {
        entry.slots.push({ od: d.od, do: d.do });
        entry.wholeDayFree = false;
      }
    });

    return order.map((day) => {
      const entry = map.get(day)!;
      return {
        ...entry,
        slots: [...entry.slots].sort((a, b) => a.od.localeCompare(b.od)),
      };
    });
  }

  /** Termini u dostupnosti nastavnika koji počinju najmanje sat vremena od sada. */
  get availableTimeSlots(): string[] {
    return this.availabilityTimeSlots().filter((t) =>
      this.isFarEnoughAhead(t),
    );
  }

  /** Server prihvata samo termine zakazane najmanje ROK_ZA_POTVRDU_MINUTA unaprijed. */
  private isFarEnoughAhead(time: string): boolean {
    if (!this.bookingDatum) return true;
    const [y, mo, d] = this.bookingDatum.split('T')[0].split('-').map(Number);
    const [h, m] = time.split(':').map(Number);
    if (![y, mo, d, h, m].every(Number.isFinite)) return true;
    // Izabrani dan i vrijeme su po crnogorskom vremenu, kao na serveru
    const start = trenutakUPodgorici(y, mo, d, h, m);
    return start.getTime() - Date.now() > ROK_ZA_POTVRDU_MINUTA * 60_000;
  }

  private formatLocalDate(date: Date): string {
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  }

  private availabilityTimeSlots(): string[] {
    if (!this.teacher || !this.bookingDatum) return this.timeSlots;
    const availability = this.teacher.dostupnost || [];
    if (availability.length === 0) return this.timeSlots;

    const day = this.getDayName(this.bookingDatum);
    const daySlots = availability.filter((d) => d.dan === day);
    // No slots for this day means the teacher is free all day
    if (daySlots.length === 0) return this.timeSlots;

    const duration = this.bookingTrajanje || 60;
    return this.timeSlots.filter((t) =>
      this.isWithinAvailability(t, duration, daySlots),
    );
  }

  private colors = [
    'linear-gradient(135deg, #667eea, #764ba2)',
    'linear-gradient(135deg, #f093fb, #f5576c)',
    'linear-gradient(135deg, #4facfe, #00f2fe)',
    'linear-gradient(135deg, #43e97b, #38f9d7)',
    'linear-gradient(135deg, #fa709a, #fee140)',
    'linear-gradient(135deg, #a18cd1, #fbc2eb)',
  ];

  constructor(
    public auth: AuthService,
    private dataService: DataService,
    private route: ActivatedRoute,
    private router: Router,
    private alertCtrl: AlertController,
    private toastCtrl: ToastController,
    private platform: Platform,
    private seo: SeoService,
    private chatNotification: ChatNotificationService,
    private rezervacijeOutbox: RezervacijeOutboxService,
    public uputstvoOnline: OnlineUputstvoService,
  ) {}

  blurActiveElement(): void {
    const el = document.activeElement as HTMLElement | null;
    if (el && typeof el.blur === 'function') {
      el.blur();
    }
  }

  get effectiveCijenaPoSatu(): number {
    if (!this.teacher) return 0;
    if (this.bookingTip === 'grupni') {
      return (
        this.selectedGroupOffer?.cijenaPoUceniku ?? this.teacher.cijenaPoSatu
      );
    }
    // Cijena izabranog nivoa, inače ista "od" cijena koja piše na profilu
    // (ranije je to bila cijenaPoSatu, koja kod nekih nastavnika može biti 0)
    return cijenaZaNivo(
      this.teacher,
      (this.bookingNivo || undefined) as NivoObrazovanja | undefined,
    );
  }

  get nivoWithPrices(): { nivo: NivoObrazovanja; cijena: number }[] {
    if (!this.teacher?.cijenaPoNivou) return [];
    return (this.teacher.nivoi || [])
      .filter((n) => this.teacher!.cijenaPoNivou![n] != null)
      .map((n) => ({ nivo: n, cijena: this.teacher!.cijenaPoNivou![n]! }));
  }

  get minCijena(): number {
    if (!this.teacher) return 0;
    return minimalnaCijena(this.teacher);
  }

  ngOnInit() {
    this.bookingDatum = this.minDate;
    this.ucitajProfil();
  }

  /** Profil nije učitan zbog greške (server/mreža), a ne zato što nastavnik ne postoji. */
  greskaUcitavanja = false;

  ucitajProfil() {
    this.greskaUcitavanja = false;
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      const teacher$ = this.dataService.getNastavnikById(id);
      const user = this.auth.currentUser;
      const rezervacije$ =
        user && !this.auth.isNastavnik
          ? this.dataService.getRezervacije(user.id, 'ucenik')
          : of([]);

      forkJoin({ teacher: teacher$, rezervacije: rezervacije$ }).subscribe(
        ({ teacher, rezervacije }) => {
          if (teacher) {
            this.teacher = teacher;
            // Podaci su stigli kasnije: ako je korisnik u međuvremenu otišao sa profila,
            // naslov i canonical druge stranice ne smiju se pregaziti
            if (this.router.url.split(/[?#]/)[0] === `/nastavnik/${id}`) {
              this.setTeacherSeo(teacher);
            }
            this.groupedSchedule = this.buildGroupedSchedule(
              teacher.dostupnost || [],
            );

            if (user && !this.auth.isNastavnik) {
              this.hasCompletedBooking = rezervacije.some(
                (r) => r.nastavnikId === teacher.id && r.status === 'zavrseno',
              );
              this.alreadyReviewed = teacher.recenzije.some(
                (r) => r.ucenikId === user.id,
              );
            }
          } else if (this.dataService.nastavniciLoadFailed) {
            // Server ili mreža privremeno ne rade: 404 bi Google-u poručio "noindex"
            // i profil bi mogao ispasti iz pretrage, a korisniku da nastavnik ne postoji
            this.greskaUcitavanja = true;
          } else {
            this.router.navigate(['/404'], { skipLocationChange: true });
          }
        },
      );
    }
  }

  getAvatarColor(): string {
    if (!this.teacher) return this.colors[0];
    const hash = this.teacher.id
      .split('')
      .reduce((a, c) => a + c.charCodeAt(0), 0);
    return this.colors[hash % this.colors.length];
  }

  /** Link ka stranici "časovi predmeta u gradu nastavnika" (interno linkovanje za SEO) */
  predmetLink(predmet: string): string[] {
    return this.teacher?.grad
      ? ['/casovi', slugify(predmet), slugify(this.teacher.grad)]
      : ['/casovi', slugify(predmet)];
  }

  private javniUrlProfila(teacher: Nastavnik): string {
    return `${SITE_URL}/nastavnik/${teacher.id}`;
  }

  /**
   * Web Share API: otvara sistemski meni za dijeljenje (Viber, WhatsApp, Instagram…).
   * Gdje ga nema (npr. Firefox na desktopu), link se kopira u clipboard.
   */
  async podijeliProfil() {
    if (!this.teacher) return;
    const ime = `${this.teacher.ime} ${this.teacher.prezime}`;
    const predmeti = this.teacher.predmeti.slice(0, 3).join(', ');
    const url = this.javniUrlProfila(this.teacher);
    const podaci = {
      title: `${ime} – privatni časovi`,
      text: predmeti
        ? `${ime} – časovi: ${predmeti}. Pogledaj profil na Privatni Časovi:`
        : `${ime} – pogledaj profil na Privatni Časovi:`,
      url,
    };

    if (navigator.share) {
      try {
        await navigator.share(podaci);
      } catch {
        /* korisnik je zatvorio meni za dijeljenje */
      }
      return;
    }

    let poruka = 'Link do profila je kopiran.';
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      poruka = url;
    }
    const toast = await this.toastCtrl.create({
      message: poruka,
      duration: 2500,
      icon: 'share-social-outline',
    });
    toast.present();
  }

  private setTeacherSeo(teacher: Nastavnik): void {
    const imePrezime = `${teacher.ime} ${teacher.prezime}`;
    const predmetiStr = teacher.predmeti.slice(0, 3).join(', ');
    // Bez padeža ("iz Matematika", "u Podgoricau"), jer nazivi u bazi su u nominativu
    const mjesto = [teacher.grad, teacher.online ? 'online' : '']
      .filter(Boolean)
      .join(' i ');
    const title =
      (predmetiStr
        ? `${imePrezime} – časovi: ${predmetiStr}`
        : `${imePrezime} – privatni nastavnik`) + (mjesto ? ` (${mjesto})` : '');
    const description = [
      `${imePrezime} – privatni časovi` +
        (predmetiStr ? ` (${predmetiStr})` : '') +
        (mjesto ? ` – ${mjesto}.` : '.'),
      teacher.cijenaPoSatu ? `Cijena od ${teacher.cijenaPoSatu}€/h.` : '',
      teacher.ocjena && teacher.brojRecenzija
        ? `Ocjena ${teacher.ocjena.toFixed(1)}/5 (${teacher.brojRecenzija} recenzija).`
        : '',
      'Rezervišite termin online.',
    ]
      .filter(Boolean)
      .join(' ');

    const url = this.javniUrlProfila(teacher);
    // Profil bez ijednog predmeta je prazna stranica za pretragu (i nije u sitemapu)
    const nemaPonude =
      !teacher.predmeti?.length && !teacher.instrumenti?.length && !teacher.priprema?.length;
    this.seo.setPage({ title, description, url, noindex: nemaPonude });

    // JSON-LD structured data for rich search results
    this.seo.setJsonLd({
      '@context': 'https://schema.org',
      '@type': 'Person',
      name: imePrezime,
      jobTitle: `Privatni nastavnik${predmetiStr ? ` – ${predmetiStr}` : ''}`,
      description: teacher.opis || description,
      url,
      ...(teacher.grad && { address: { '@type': 'PostalAddress', addressLocality: teacher.grad, addressCountry: 'ME' } }),
      // Bez aggregateRating: Google ocjene (zvjezdice) prihvata samo na tipovima kao Product,
      // LocalBusiness ili Course, a na Person to prijavljuje kao kritičnu grešku u Search Console
      // Email i telefon namjerno ne idu u javne strukturisane podatke (privatnost)
      makesOffer: (teacher.predmeti || []).map((p) => ({
        '@type': 'Offer',
        name: `Privatni čas iz ${p}`,
        price: minimalnaCijena(teacher),
        priceCurrency: 'EUR',
        areaServed: teacher.grad ?? 'Crna Gora',
      })),
    });
  }

  private getDayName(dateValue: string): string {
    const date = dateValue.includes('T')
      ? new Date(dateValue)
      : new Date(`${dateValue}T00:00:00`);
    const map = [
      'Nedjelja',
      'Ponedeljak',
      'Utorak',
      'Srijeda',
      'Četvrtak',
      'Petak',
      'Subota',
    ];
    return map[date.getDay()] || '';
  }

  private isWithinAvailability(
    time: string,
    duration: number,
    slots: { od: string; do: string }[],
  ): boolean {
    const start = this.parseTime(time);
    if (start === null) return false;
    const end = start + duration;
    return slots.some((slot) => {
      const slotStart = this.parseTime(slot.od);
      const slotEnd = this.parseTime(slot.do);
      if (slotStart === null || slotEnd === null) return false;
      return start >= slotStart && end <= slotEnd;
    });
  }

  private parseTime(value: string): number | null {
    const [h, m] = value.split(':').map(Number);
    if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
    return h * 60 + m;
  }

  get availableSubjects(): string[] {
    if (!this.teacher) return [];
    const combined = [
      ...this.teacher.predmeti,
      ...(this.teacher.instrumenti || []),
    ];
    return Array.from(new Set(combined));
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

  get selectedGroupOffer() {
    if (!this.teacher?.grupnePonude || !this.bookingPredmet) return undefined;
    return this.teacher.grupnePonude.find(
      (p) => p.predmet === this.bookingPredmet,
    );
  }

  get activeGroupTerms() {
    if (!this.teacher?.grupniTermini) return [];
    return this.teacher.grupniTermini
      .filter((t) => t.prijavljeni < t.maxUcenika)
      .sort(
        (a, b) => new Date(a.datum).getTime() - new Date(b.datum).getTime(),
      );
  }

  openBooking() {
    if (!this.auth.isLoggedIn) {
      this.showAuthPrompt('cas');
      return;
    }
    // Samo online → online; bez online časova → uživo; oba načina → učenik mora sam izabrati
    this.bookingNacin = !this.teacher?.online
      ? 'uzivo'
      : !this.teacher.lokacija
        ? 'online'
        : null;
    this.nacinFali = false;
    this.showBookingModal = true;
  }

  openMessage() {
    if (!this.auth.isLoggedIn) {
      this.showAuthPrompt('poruka');
      return;
    }
    this.router.navigate(['/poruke', this.teacher!.id]);
  }

  async showAuthPrompt(action: 'poruka' | 'cas') {
    if (this.platform.is('mobile')) {
      this.authModalAction = action;
      this.showAuthModal = true;
      return;
    }
    const header = action === 'poruka' ? 'Slanje poruke' : 'Zakazivanje časa';
    const message =
      action === 'poruka'
        ? 'Da biste poslali poruku nastavniku, potrebno je da budete ulogovani.'
        : 'Da biste zakazali čas, potrebno je da budete ulogovani.';
    const alert = await this.alertCtrl.create({
      header,
      message,
      buttons: [
        { text: 'Zatvori', role: 'cancel' },
        {
          text: 'Prijavi se',
          handler: () => {
            this.router.navigate(['/login'], {
              queryParams: { returnUrl: this.router.url },
            });
          },
        },
      ],
    });
    await alert.present();
  }

  goToLogin() {
    this.showAuthModal = false;
    this.router.navigate(['/login'], {
      queryParams: { returnUrl: this.router.url },
    });
  }

  async confirmBooking() {
    if (!this.bookingPredmet || !this.bookingDatum || !this.bookingVrijeme) {
      const toast = await this.toastCtrl.create({
        message: 'Popunite sva polja',
        duration: 2000,
        color: 'warning',
      });
      toast.present();
      return;
    }

    // Vrijeme je moglo postati nevažeće kad je korisnik promijenio dan ili trajanje
    // (polje tada izgleda prazno, ali vrijednost ostaje i server bi zahtjev odbio)
    if (!this.availableTimeSlots.includes(this.bookingVrijeme)) {
      this.bookingVrijeme = '';
      const toast = await this.toastCtrl.create({
        message: 'Izabrano vrijeme nije slobodno za taj dan i trajanje. Izaberite vrijeme ponovo.',
        duration: 3000,
        color: 'warning',
      });
      toast.present();
      return;
    }

    // Kad nastavnik ima različite cijene po nivou, nivo je obavezan: bez njega bi se
    // obračunala najniža cijena, a nastavnik ne bi znao za koji nivo je čas
    const cijeneNivoa = new Set(this.nivoWithPrices.map((n) => n.cijena));
    if (this.bookingTip === 'individualni' && cijeneNivoa.size > 1 && !this.bookingNivo) {
      const toast = await this.toastCtrl.create({
        message: 'Izaberite nivo obrazovanja.',
        duration: 2500,
        color: 'warning',
      });
      toast.present();
      return;
    }

    if (!this.bookingNacin) {
      this.nacinFali = true;
      const toast = await this.toastCtrl.create({
        message: 'Izaberite da li želite čas uživo ili online',
        duration: 2500,
        color: 'warning',
      });
      toast.present();
      return;
    }

    if (this.bookingTip === 'grupni' && !this.selectedGroupOffer) {
      const toast = await this.toastCtrl.create({
        message: 'Ovaj predmet nije dostupan za grupne časove',
        duration: 2500,
        color: 'warning',
      });
      toast.present();
      return;
    }

    this.bookingLoading = true;
    // Klik na "zakaži" je korisnička akcija: tada smijemo tražiti dozvolu za obavještenja,
    // da učenik sazna kad nastavnik potvrdi (ili ne potvrdi) termin
    this.chatNotification
      .subscribeToWebPush({ requestPermission: true })
      .catch(() => undefined);
    const cijenaPoSatu = this.effectiveCijenaPoSatu;
    const normalizedDate = this.bookingDatum.includes('T')
      ? new Date(this.bookingDatum)
      : new Date(`${this.bookingDatum}T12:00:00`);
    const novaRezervacija: Omit<Rezervacija, 'id'> = {
        nastavnikId: this.teacher!.id,
        nastavnikIme: `${this.teacher!.ime} ${this.teacher!.prezime}`,
        ucenikId: this.auth.currentUser!.id,
        ucenikIme: `${this.auth.currentUser!.ime} ${this.auth.currentUser!.prezime}`,
        predmet: this.bookingPredmet,
        datum: normalizedDate,
        vrijeme: this.bookingVrijeme,
        trajanje: this.bookingTrajanje,
        tip: this.bookingTip,
        maxUcenika:
          this.bookingTip === 'grupni'
            ? this.selectedGroupOffer?.maxUcenika
            : undefined,
        status: 'na_cekanju',
        cijena: (cijenaPoSatu * this.bookingTrajanje) / 60,
        // Nivo ide u napomenu: nastavnik tako zna za koji nivo je čas (i po kojoj cijeni)
        napomena: this.bookingNivo
          ? [`Nivo: ${this.getNivoLabel(this.bookingNivo as NivoObrazovanja)}`, this.bookingNapomena?.trim()]
              .filter(Boolean)
              .join(' — ')
          : this.bookingNapomena,
        online: !!this.teacher!.online && this.bookingNacin === 'online',
      };
    if (!navigator.onLine) {
      this.rezervacijaNaCekanje(novaRezervacija);
      return;
    }
    this.dataService
      .createRezervacija(novaRezervacija)
      .subscribe({
        next: async () => {
          this.bookingLoading = false;
          this.showBookingModal = false;
          const toast = await this.toastCtrl.create({
            message: 'Rezervacija uspješno poslata! Čeka potvrdu nastavnika.',
            duration: 3000,
            color: 'success',
            icon: 'checkmark-circle',
          });
          toast.present();
        },
        error: async (err) => {
          if (jeGreskaMreze(err)) {
            this.rezervacijaNaCekanje(novaRezervacija);
            return;
          }
          this.bookingLoading = false;
          // Razlog sa servera (npr. "Termin je zauzet"), a ne tehnička poruka ("Http failure...")
          const msg = porukaGreske(err, 'Greška pri zakazivanju termina.');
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

  /** Bez interneta: rezervacija se čuva i šalje kad se veza vrati (server tada provjerava termin). */
  private async rezervacijaNaCekanje(rezervacija: Omit<Rezervacija, 'id'>) {
    this.rezervacijeOutbox.dodaj(rezervacija);
    this.bookingLoading = false;
    this.showBookingModal = false;
    const toast = await this.toastCtrl.create({
      message:
        'Nema interneta. Rezervacija je sačuvana i biće poslata kad se veza vrati.',
      duration: 3500,
      icon: 'time-outline',
    });
    toast.present();
  }

  async submitReview() {
    if (!this.newRating) return;
    this.dataService
      .addRecenzija({
        ucenikId: this.auth.currentUser!.id,
        ucenikIme: `${this.auth.currentUser!.ime} ${this.auth.currentUser!.prezime[0]}.`,
        nastavnikId: this.teacher!.id,
        ocjena: this.newRating,
        komentar: this.newComment,
      })
      .subscribe({
        next: async (recenzija) => {
          if (this.teacher) {
            this.teacher.recenzije = [...this.teacher.recenzije, recenzija];
            this.teacher.brojRecenzija = this.teacher.recenzije.length;
            const total = this.teacher.recenzije.reduce(
              (sum, r) => sum + r.ocjena,
              0,
            );
            this.teacher.ocjena =
              Math.round((total / this.teacher.recenzije.length) * 10) / 10;
          }
          this.alreadyReviewed = true;
          const toast = await this.toastCtrl.create({
            message: 'Recenzija objavljena!',
            duration: 2000,
            color: 'success',
          });
          toast.present();
          this.newRating = 0;
          this.newComment = '';
        },
        error: async (err) => {
          const toast = await this.toastCtrl.create({
            message: porukaGreske(err, 'Greška pri objavljivanju recenzije.'),
            duration: 2500,
            color: 'danger',
          });
          toast.present();
        },
      });
  }
}
