import {
  Component,
  AfterViewInit,
  HostListener,
  OnDestroy,
} from '@angular/core';
import {
  RouterLink,
  RouterLinkActive,
  Router,
  NavigationError,
  NavigationStart,
} from '@angular/router';
import { CommonModule } from '@angular/common';
import {
  AlertController,
  IonicModule,
  NavController,
  ToastController,
} from '@ionic/angular';
import {
  SwPush,
  SwUpdate,
  VersionReadyEvent,
} from '@angular/service-worker';
import { AuthService } from './services/auth.service';
import { ChatRealtimeService } from './services/chat-realtime.service';
import { ChatNotificationService } from './services/chat-notification.service';
import { DataService } from './services/data.service';
import { PorukeOutboxService } from './services/poruke-outbox.service';
import { InstallService } from './services/install.service';
import { ObavjestenjaService } from './services/obavjestenja.service';
import { RezervacijeOutboxService } from './services/rezervacije-outbox.service';
import { porukaGreske } from './models/models';
import { EMPTY, Subject, interval, merge, of } from 'rxjs';
import {
  distinctUntilChanged,
  debounceTime,
  filter,
  map,
  startWith,
  switchMap,
  takeUntil,
} from 'rxjs/operators';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, CommonModule, IonicModule],
  template: `
    <ion-app
      [class.has-mobile-tabs]="
        auth.isLoggedIn && !hideMobileTabBar && !auth.isAdmin
      "
      [class.mobile-browser-mode]="isMobileBrowserMode"
      [style.--mobile-tab-bar-offset]="
        auth.isLoggedIn && !hideMobileTabBar
          ? isMobileBrowserMode
            ? '66px'
            : '54px'
          : '0px'
      "
    >
      <div class="offline-traka" *ngIf="isOffline" role="status">
        Offline – prikazani su sačuvani podaci
      </div>

      <ion-menu
        contentId="main-content"
        menuId="main-menu"
        type="overlay"
      >
        <ion-header>
          <ion-toolbar color="primary">
            <ion-title>
              <div class="menu-brand">
                <ion-icon name="school-outline"></ion-icon>
                <span>Privatni Časovi</span>
              </div>
            </ion-title>
          </ion-toolbar>
        </ion-header>
        <ion-content>
          <div class="menu-user-section" *ngIf="auth.isLoggedIn">
            <div class="menu-avatar">
              <ion-icon name="person-circle"></ion-icon>
            </div>
            <h3>{{ auth.currentUser?.ime }} {{ auth.currentUser?.prezime }}</h3>
            <ion-badge
              [color]="auth.isAdmin ? 'dark' : auth.isNastavnik ? 'success' : 'tertiary'"
            >
              {{ auth.isAdmin ? 'Admin' : auth.isNastavnik ? 'Nastavnik' : 'Učenik / Roditelj' }}
            </ion-badge>
          </div>

          <ion-list
            lines="none"
            class="menu-list"
            [class.menu-list--logged-in]="auth.isLoggedIn"
          >
            <!-- Admin bez ovoga na javnim stranicama ne bi imao kako da se vrati u panel -->
            <ion-menu-toggle auto-hide="true" *ngIf="auth.isAdmin">
              <ion-item
                routerLink="/admin"
                routerLinkActive="active-link"
                button
                detail="false"
              >
                <ion-icon name="shield-checkmark-outline" slot="start"></ion-icon>
                <ion-label>Admin panel</ion-label>
              </ion-item>
            </ion-menu-toggle>

            <ion-menu-toggle auto-hide="true" *ngIf="auth.isLoggedIn && !auth.isAdmin">
              <ion-item
                routerLink="/profil"
                routerLinkActive="active-link"
                button
                detail="false"
              >
                <ion-icon name="grid-outline" slot="start"></ion-icon>
                <ion-label>Podešavanja</ion-label>
              </ion-item>
            </ion-menu-toggle>

            <ion-menu-toggle auto-hide="true" *ngIf="auth.isLoggedIn">
              <ion-item
                routerLink="/obavjestenja"
                routerLinkActive="active-link"
                button
                detail="false"
              >
                <ion-icon name="notifications-outline" slot="start"></ion-icon>
                <ion-label>Obavještenja</ion-label>
                <ion-badge
                  slot="end"
                  color="danger"
                  *ngIf="(obavjestenja.neprocitano$ | async) as broj"
                  >{{ broj > 9 ? '9+' : broj }}</ion-badge
                >
              </ion-item>
            </ion-menu-toggle>

            <ion-menu-toggle auto-hide="true" *ngIf="install.mozeSeInstalirati">
              <ion-item (click)="install.instaliraj()" button detail="false">
                <ion-icon name="download-outline" slot="start"></ion-icon>
                <ion-label>Instaliraj aplikaciju</ion-label>
              </ion-item>
            </ion-menu-toggle>

            <ion-menu-toggle auto-hide="true">
              <ion-item
                *ngIf="!auth.isLoggedIn"
                routerLink="/login"
                button
                detail="false"
              >
                <ion-icon name="log-in-outline" slot="start"></ion-icon>
                <ion-label>Prijava</ion-label>
              </ion-item>
              <ion-item
                *ngIf="!auth.isLoggedIn"
                routerLink="/register"
                button
                detail="false"
              >
                <ion-icon name="person-add-outline" slot="start"></ion-icon>
                <ion-label>Registracija</ion-label>
              </ion-item>
              <ion-item
                *ngIf="auth.isLoggedIn"
                (click)="logout()"
                button
                detail="false"
                class="logout-item"
              >
                <ion-icon
                  name="log-out-outline"
                  slot="start"
                  color="danger"
                ></ion-icon>
                <ion-label color="danger">Odjava</ion-label>
              </ion-item>
            </ion-menu-toggle>
          </ion-list>
        </ion-content>
      </ion-menu>

      <!-- Admin panel ima svoje zaglavlje; na ostalim stranicama i admin dobija gornju traku -->
      <header class="desktop-topbar" *ngIf="!auth.isAdmin || !naAdminStranici">
        <div class="desktop-topbar__inner">
          <a
            routerLink="/"
            class="desktop-brand"
            routerLinkActive="desktop-brand--active"
            [routerLinkActiveOptions]="{ exact: true }"
          >
            <img
              src="assets/icons/horisontal-logo.png"
              alt="Privatni Časovi"
              class="desktop-brand-logo"
            />
          </a>

          <nav class="desktop-nav">
            <a
              routerLink="/"
              routerLinkActive="desktop-nav__link--active"
              [routerLinkActiveOptions]="{ exact: true }"
              class="desktop-nav__link"
            >
              Početna
            </a>
            <a
              routerLink="/nastavnici"
              routerLinkActive="desktop-nav__link--active"
              class="desktop-nav__link"
            >
              Nastavnici
            </a>
            <ng-container *ngIf="auth.isLoggedIn && !auth.isAdmin">
              <a
                routerLink="/poruke"
                routerLinkActive="desktop-nav__link--active"
                class="desktop-nav__link"
              >
                <span class="desktop-nav__link-content">
                  <span>Poruke</span>
                  <ion-badge
                    color="danger"
                    *ngIf="unreadMessagesCount > 0"
                    class="nav-badge nav-badge--desktop"
                  >
                    {{ unreadMessagesLabel }}
                  </ion-badge>
                </span>
              </a>
              <a
                routerLink="/rezervacije"
                routerLinkActive="desktop-nav__link--active"
                class="desktop-nav__link"
              >
                <span class="desktop-nav__link-content">
                  <span>Termini</span>
                  <ion-badge
                    color="danger"
                    *ngIf="pendingBookingsCount > 0"
                    class="nav-badge nav-badge--desktop"
                  >
                    {{ pendingBookingsLabel }}
                  </ion-badge>
                </span>
              </a>
              <a
                routerLink="/dashboard"
                routerLinkActive="desktop-nav__link--active"
                class="desktop-nav__link"
              >
                Profil
              </a>
            </ng-container>
          </nav>

          <div class="desktop-topbar__actions">
            <button
              *ngIf="install.mozeSeInstalirati"
              type="button"
              class="desktop-action-link desktop-install"
              (click)="install.instaliraj()"
            >
              <ion-icon name="download-outline"></ion-icon> Instaliraj
            </button>
            <ng-container *ngIf="!auth.isLoggedIn; else desktopLoggedIn">
              <a routerLink="/login" class="desktop-action-link"> Prijava </a>
              <a routerLink="/register" class="desktop-action-button">
                Registracija
              </a>
            </ng-container>
            <ng-template #desktopLoggedIn>
              <a
                *ngIf="auth.isAdmin"
                routerLink="/admin"
                class="desktop-action-link"
              >
                Admin panel
              </a>
              <a
                routerLink="/obavjestenja"
                class="desktop-action-link desktop-zvonce"
                aria-label="Obavještenja"
              >
                <ion-icon name="notifications-outline"></ion-icon>
                <ion-badge
                  color="danger"
                  class="nav-badge desktop-zvonce__broj"
                  *ngIf="(obavjestenja.neprocitano$ | async) as broj"
                  >{{ broj > 9 ? '9+' : broj }}</ion-badge
                >
              </a>
              <button
                type="button"
                class="desktop-action-button"
                (click)="logout()"
              >
                Odjava
              </button>
            </ng-template>
          </div>
        </div>
      </header>

      <ion-router-outlet id="main-content"></ion-router-outlet>

      <ion-tab-bar
        slot="bottom"
        class="app-tab-bar"
        *ngIf="auth.isLoggedIn && !hideMobileTabBar && !auth.isAdmin"
      >
        <ion-tab-button
          routerLink="/"
          routerLinkActive="tab-selected"
          [routerLinkActiveOptions]="{ exact: true }"
        >
          <ion-icon name="home-outline"></ion-icon>
          <ion-label>Početna</ion-label>
        </ion-tab-button>
        <ion-tab-button
          routerLink="/nastavnici"
          routerLinkActive="tab-selected"
        >
          <ion-icon name="search-outline"></ion-icon>
          <ion-label>Pretraga</ion-label>
        </ion-tab-button>
        <ion-tab-button
          routerLink="/poruke"
          routerLinkActive="tab-selected"
          class="messages-tab-button"
        >
          <ion-icon name="chatbubbles-outline"></ion-icon>
          <ion-label>Poruke</ion-label>
          <ion-badge
            color="danger"
            *ngIf="unreadMessagesCount > 0"
            class="nav-badge nav-badge--tab"
          >
            {{ unreadMessagesLabel }}
          </ion-badge>
        </ion-tab-button>
        <ion-tab-button
          routerLink="/rezervacije"
          routerLinkActive="tab-selected"
        >
          <ion-icon name="calendar-outline"></ion-icon>
          <ion-label>Termini</ion-label>
          <ion-badge
            color="danger"
            *ngIf="pendingBookingsCount > 0"
            class="nav-badge nav-badge--tab"
          >
            {{ pendingBookingsLabel }}
          </ion-badge>
        </ion-tab-button>
        <ion-tab-button routerLink="/dashboard" routerLinkActive="tab-selected">
          <ion-icon name="person-outline"></ion-icon>
          <ion-label>Profil</ion-label>
        </ion-tab-button>
      </ion-tab-bar>
      <!-- iPhone/iPad: Safari nema dugme za instalaciju, pa korisniku pokazujemo gdje je -->
      <ion-modal
        [isOpen]="install.prikaziIosUputstvo"
        (didDismiss)="install.prikaziIosUputstvo = false"
        [initialBreakpoint]="0.6"
        [breakpoints]="[0, 0.6, 0.9]"
      >
        <ng-template>
          <ion-content class="ios-uputstvo">
            <h2>Instalirajte aplikaciju</h2>
            <p class="ios-uputstvo__uvod">
              Aplikacija će se otvarati sa početnog ekrana, preko cijelog ekrana
              i bez interneta.
            </p>
            <ol>
              <li>
                Dodirnite dugme <strong>Podijeli</strong>
                <ion-icon name="share-outline"></ion-icon> na dnu Safarija
                (na iPad-u gore desno).
              </li>
              <li>
                Izaberite
                <strong>Dodaj na početni ekran</strong>
                <ion-icon name="add-circle-outline"></ion-icon>.
              </li>
              <li>Dodirnite <strong>Dodaj</strong> u gornjem desnom uglu.</li>
            </ol>
            <p class="ios-uputstvo__napomena">
              Obavještenja o novim porukama i terminima na iPhone-u rade samo u
              instaliranoj aplikaciji (iOS 16.4 ili noviji).
            </p>
            <ion-button
              expand="block"
              shape="round"
              (click)="install.prikaziIosUputstvo = false"
              >Razumijem</ion-button
            >
          </ion-content>
        </ng-template>
      </ion-modal>
    </ion-app>
  `,
  styles: [
    `
      /* Iznad donje navigacije, da ne prekriva zaglavlje i notch */
      .offline-traka {
        position: fixed;
        left: 50%;
        transform: translateX(-50%);
        bottom: calc(
          var(--mobile-tab-bar-offset, 0px) + env(safe-area-inset-bottom) + 8px
        );
        z-index: 2000;
        max-width: calc(100% - 24px);
        padding: 8px 14px;
        border-radius: 999px;
        background: rgba(180, 83, 9, 0.95);
        color: #fff;
        font-size: 0.8rem;
        font-weight: 600;
        text-align: center;
        box-shadow: 0 4px 16px rgba(15, 23, 42, 0.2);
        pointer-events: none;
      }
      .menu-brand {
        display: flex;
        align-items: center;
        gap: 8px;
        font-weight: 700;
        font-size: 1.05rem;
      }
      .menu-brand ion-icon {
        font-size: 22px;
      }
      .menu-user-section {
        padding: 28px 16px 20px;
        text-align: center;
        background: linear-gradient(
          135deg,
          var(--ion-color-primary) 0%,
          #1a3a5c 100%
        );
        color: white;
      }
      .menu-user-section h3 {
        margin: 8px 0 6px;
        font-weight: 600;
        font-size: 1.05rem;
      }
      .menu-avatar ion-icon {
        font-size: 56px;
        opacity: 0.9;
      }
      .menu-list {
        padding-top: 8px;
        padding-bottom: 12px;
      }
      .menu-list--logged-in {
        padding: 16px 12px 12px;
      }
      .menu-list ion-item {
        --min-height: 52px;
        margin: 0 0 10px;
        border-radius: 14px;
        font-size: 0.95rem;
        --padding-start: 14px;
        --inner-padding-end: 14px;
        --background: #f8fafc;
        border: 1px solid #e2e8f0;
      }
      .desktop-topbar {
        display: none;
        position: sticky;
        top: 0;
        z-index: 1000;
        background: rgba(255, 255, 255, 0.94);
        backdrop-filter: blur(14px);
        border-bottom: 1px solid rgba(226, 232, 240, 0.9);
      }
      .desktop-topbar__inner {
        max-width: var(--app-max-width);
        margin: 0 auto;
        padding: 0 24px;
        min-height: 72px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 24px;
      }
      .desktop-brand-logo {
        height: 50px;
        width: auto;
        display: block;
      }
      .desktop-brand {
        display: inline-flex;
        align-items: center;
        gap: 10px;
        color: #0f172a;
        text-decoration: none;
        font-weight: 800;
        font-size: 1.05rem;
        white-space: nowrap;
      }
      .desktop-brand ion-icon {
        color: var(--ion-color-primary);
        font-size: 24px;
      }
      .desktop-nav {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        flex: 1 1 auto;
      }
      .desktop-nav__link {
        color: #475569;
        text-decoration: none;
        font-weight: 600;
        padding: 10px 14px;
        border-radius: 999px;
        transition:
          background-color 0.2s ease,
          color 0.2s ease;
      }
      .desktop-nav__link:hover {
        background: rgba(var(--ion-color-primary-rgb), 0.08);
        color: var(--ion-color-primary);
      }
      .desktop-nav__link--active {
        background: rgba(var(--ion-color-primary-rgb), 0.12);
        color: var(--ion-color-primary);
      }
      .desktop-nav__link-content {
        display: inline-flex;
        align-items: center;
        gap: 8px;
      }
      .desktop-topbar__actions {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: 12px;
      }
      .desktop-action-link,
      .desktop-action-button {
        border-radius: 999px;
        font-weight: 700;
        text-decoration: none;
      }
      .desktop-action-link {
        color: #334155;
        padding: 10px 12px;
      }
      .desktop-action-button {
        border: 0;
        cursor: pointer;
        background: var(--ion-color-primary);
        color: #fff;
        padding: 10px 16px;
      }
      .active-link {
        --background: rgba(var(--ion-color-primary-rgb), 0.1);
        --color: var(--ion-color-primary);
        font-weight: 600;
      }
      .active-link ion-icon {
        color: var(--ion-color-primary);
      }
      .app-tab-bar {
        --background: #ffffff;
        --border: 1px solid #e8e8e8;
        position: fixed;
        left: 0;
        right: 0;
        bottom: 0;
        z-index: 1000;
        height: calc(40px + env(safe-area-inset-bottom));
        padding-bottom: env(safe-area-inset-bottom);
        box-shadow: 0 -8px 24px rgba(15, 23, 42, 0.08);
      }
      .mobile-browser-mode .app-tab-bar {
        left: 8px;
        right: 8px;
        bottom: 8px;
        border-radius: 16px;
        height: 48px;
        padding-bottom: 0;
        border: 1px solid rgba(226, 232, 240, 0.95);
        box-shadow: 0 -6px 20px rgba(15, 23, 42, 0.12);
      }
      .app-tab-bar ion-tab-button {
        min-height: 40px;
        padding-top: 2px;
        overflow: visible;
      }
      .messages-tab-button {
        position: relative;
      }
      .mobile-browser-mode .app-tab-bar ion-tab-button {
        min-height: 48px;
      }
      .app-tab-bar ion-tab-button ion-icon {
        font-size: 20px;
      }
      .app-tab-bar ion-tab-button ion-label {
        font-size: 0.67rem;
      }
      .nav-badge {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: 16px;
        height: 16px;
        padding: 0 4px;
        border-radius: 999px;
        font-size: 0.62rem;
        font-weight: 700;
        line-height: 1;
      }
      .nav-badge--desktop {
        margin-left: 2px;
      }
      .nav-badge--tab {
        position: absolute;
        top: 4px;
        right: calc(50% - 22px);
        z-index: 1;
      }
      .tab-selected {
        color: var(--ion-color-primary);
      }
      .desktop-zvonce {
        position: relative;
        display: inline-flex;
        align-items: center;
        font-size: 1.35rem;
        padding: 8px 10px;
      }
      .desktop-zvonce__broj {
        position: absolute;
        top: 2px;
        right: 0;
      }
      .desktop-install {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        border: 0;
        background: transparent;
        cursor: pointer;
        font: inherit;
      }
      .ios-uputstvo {
        --padding-start: 24px;
        --padding-end: 24px;
        --padding-top: 24px;
      }
      .ios-uputstvo h2 {
        margin: 0 0 8px;
        font-size: 1.3rem;
        font-weight: 700;
      }
      .ios-uputstvo__uvod {
        margin: 0 0 16px;
        color: #475569;
      }
      .ios-uputstvo ol {
        padding-left: 20px;
        margin: 0 0 16px;
      }
      .ios-uputstvo li {
        margin-bottom: 12px;
        line-height: 1.5;
      }
      .ios-uputstvo li ion-icon {
        vertical-align: middle;
        font-size: 1.2rem;
        color: var(--ion-color-primary);
      }
      .ios-uputstvo__napomena {
        font-size: 0.85rem;
        color: #64748b;
        margin: 0 0 20px;
      }
      .logout-item {
        margin-top: 8px;
      }
      #main-content {
        display: block;
      }
      @media (min-width: 992px) {
        .desktop-topbar {
          display: block;
          height: 65px;
        }
        #main-content {
          padding-top: 72px;
        }
        .app-tab-bar {
          display: none;
        }
      }
    `,
  ],
})
export class AppComponent implements AfterViewInit, OnDestroy {
  hideMobileTabBar = false;
  naAdminStranici = false;
  isMobileBrowserMode = false;
  unreadMessagesCount = 0;
  pendingBookingsCount = 0;
  isOffline = typeof navigator !== 'undefined' && !navigator.onLine;
  private readonly destroy$ = new Subject<void>();
  private readonly osvjeziNeprocitane$ = new Subject<void>();
  private readonly osvjeziTermine$ = new Subject<void>();

  constructor(
    public auth: AuthService,
    public install: InstallService,
    public obavjestenja: ObavjestenjaService,
    private router: Router,
    private navCtrl: NavController,
    private data: DataService,
    private realtime: ChatRealtimeService,
    private chatNotification: ChatNotificationService,
    private outbox: PorukeOutboxService,
    private rezervacijeOutbox: RezervacijeOutboxService,
    private toastCtrl: ToastController,
    private swPush: SwPush,
    private swUpdate: SwUpdate,
    private alertCtrl: AlertController,
  ) {
    this.syncViewportMode();
    this.syncLayoutForRoute(this.router.url);
    this.watchUnreadMessages();
    this.watchPendingBookings();
    this.watchRealtimeMessages();
    this.watchPushNotificationClicks();
    this.watchVersionUpdates();
    this.watchChunkErrors();
    this.obavjestenja.neprocitano$
      .pipe(distinctUntilChanged(), takeUntil(this.destroy$))
      .subscribe(() => this.azurirajIkonicu());
    this.watchOfflineRezervacije();
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationStart),
        takeUntil(this.destroy$),
      )
      .subscribe((event) => {
        this.syncLayoutForRoute((event as NavigationStart).url);
        const active = document.activeElement as HTMLElement | null;
        if (active && typeof active.blur === 'function') {
          active.blur();
        }
      });
  }

  @HostListener('window:online')
  onOnline() {
    this.isOffline = false;
    // Poruke napisane bez interneta šaljemo čim se veza vrati
    if (this.auth.isLoggedIn) this.posaljiSacuvano();
  }

  @HostListener('window:offline')
  onOffline() {
    this.isOffline = true;
  }

  ngAfterViewInit() {
    const splash = document.getElementById('app-splash');
    if (splash) {
      splash.classList.add('splash-out');
      setTimeout(() => splash.remove(), 750);
    }
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }

  logout() {
    this.auth.logout();
    // navigateRoot briše stek stranica: inače bi skrivene stranice (npr. lista razgovora)
    // preživjele odjavu i sljedeći nalog bi ih vidio sa podacima prethodnog
    this.navCtrl.navigateRoot('/');
  }

  get unreadMessagesLabel(): string {
    return this.unreadMessagesCount > 9
      ? '9+'
      : String(this.unreadMessagesCount);
  }

  get pendingBookingsLabel(): string {
    return this.pendingBookingsCount > 9
      ? '9+'
      : String(this.pendingBookingsCount);
  }

  private syncLayoutForRoute(url: string) {
    this.naAdminStranici = /^\/admin(?:\/|$|\?)/.test(url);
    this.hideMobileTabBar =
      /^\/poruke\/[^/]+/.test(url) || /^\/profil(?:\/|$|\?)/.test(url);
  }

  private syncViewportMode() {
    if (typeof window === 'undefined') {
      return;
    }

    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone ===
        true;
    const isMobileWidth = window.innerWidth < 992;

    this.isMobileBrowserMode = isMobileWidth && !isStandalone;
  }

  private watchUnreadMessages() {
    this.auth.currentUser$
      .pipe(
        // currentUser$ emituje i kad se samo osvježe podaci istog korisnika —
        // konekciju i push prijavu radimo samo kad se korisnik zaista promijeni
        distinctUntilChanged((a, b) => a?.id === b?.id),
        takeUntil(this.destroy$),
        switchMap((user) => {
          if (!user) {
            this.postaviNeprocitane(0);
            this.obavjestenja.neprocitano$.next(0);
            this.realtime.disconnect().catch(() => undefined);
            return of(0);
          }

          this.realtime.connect().catch((error) => {
            console.error('SignalR connection failed', error);
          });
          // Bez traženja dozvole (to ide samo na klik korisnika); ako je dozvola već data, osvježi pretplatu
          this.chatNotification.subscribeToWebPush().catch(() => undefined);
          // Ostalo iz prethodne sesije bez interneta
          this.posaljiSacuvano();
          this.obavjestenja.osvjeziBroj();

          return this.data
            .getKonverzacije(user.id)
            .pipe(
              map((conversations) =>
                conversations.reduce(
                  (total, conversation) => total + conversation.neprocitane,
                  0,
                ),
              ),
            );
        }),
      )
      .subscribe((count) => this.postaviNeprocitane(count));
  }

  /** Broj u navigaciji i na ikonici aplikacije uvijek se mijenjaju zajedno. */
  private postaviNeprocitane(count: number) {
    this.unreadMessagesCount = count;
    this.azurirajIkonicu();
  }

  /** Broj na ikonici aplikacije: nepročitane poruke + nepročitana obavještenja (isto računa backend za push). */
  private azurirajIkonicu() {
    const ukupno =
      this.unreadMessagesCount + this.obavjestenja.neprocitano$.value;
    const nav = navigator as Navigator & {
      setAppBadge?: (n: number) => Promise<void>;
      clearAppBadge?: () => Promise<void>;
    };
    (ukupno > 0 ? nav.setAppBadge?.(ukupno) : nav.clearAppBadge?.())?.catch(
      () => undefined,
    );
  }

  private watchPendingBookings() {
    this.auth.currentUser$
      .pipe(
        distinctUntilChanged((a, b) => a?.id === b?.id && a?.uloga === b?.uloga),
        takeUntil(this.destroy$),
        switchMap((user) => {
          if (!user || user.uloga !== 'nastavnik') {
            this.pendingBookingsCount = 0;
            return of(0);
          }
          // Osim na 30 s, broj se osvježava odmah kad nastavnik potvrdi/odbije termin,
          // kad stigne push (npr. nova rezervacija) i kad se vrati u aplikaciju
          return merge(
            interval(30000).pipe(startWith(0)),
            this.data.rezervacijeIzmijenjene$,
            this.osvjeziTermine$,
          ).pipe(
            debounceTime(300),
            switchMap(() =>
              // Bez mreže lista može doći prazna — tada zadržavamo poslednji broj
              navigator.onLine
                ? this.data.getRezervacije(user.id, 'nastavnik')
                : EMPTY,
            ),
            map((rez) => rez.filter((r) => r.status === 'na_cekanju').length),
          );
        }),
      )
      .subscribe((count) => {
        this.pendingBookingsCount = count;
      });
  }

  private watchPushNotificationClicks() {
    if (!this.swPush.isEnabled) return;
    this.swPush.notificationClicks
      .pipe(takeUntil(this.destroy$))
      .subscribe(({ notification }) => {
        const url = (notification as any).data?.url;
        if (url) this.router.navigateByUrl(url);
      });
  }

  /** Šalje poruke i rezervacije sačuvane bez interneta. */
  private posaljiSacuvano() {
    this.outbox.posalji().catch(() => undefined);
    this.rezervacijeOutbox.posalji().catch(() => undefined);
  }

  /** Ishod rezervacije napravljene offline javljamo gdje god da je korisnik u aplikaciji. */
  private watchOfflineRezervacije() {
    const opis = (r: { predmet: string; datum: Date; vrijeme: string }) =>
      `${r.predmet}, ${new Date(r.datum).toLocaleDateString('sr-Latn-ME')} u ${r.vrijeme}`;

    this.rezervacijeOutbox.poslata$
      .pipe(takeUntil(this.destroy$))
      .subscribe(async ({ rezervacija }) => {
        const toast = await this.toastCtrl.create({
          message: `Rezervacija poslata (${opis(rezervacija)}). Čeka potvrdu nastavnika.`,
          duration: 3500,
          color: 'success',
          icon: 'checkmark-circle',
        });
        toast.present();
      });

    this.rezervacijeOutbox.odbijena$
      .pipe(takeUntil(this.destroy$))
      .subscribe(async ({ stavka, greska }) => {
        const alert = await this.alertCtrl.create({
          header: 'Rezervacija nije prošla',
          message: `${opis(stavka)}: ${porukaGreske(greska, 'Server je odbio rezervaciju.')}`,
          buttons: ['U redu'],
        });
        await alert.present();
      });
  }

  /**
   * Tab otvoren prije deploya traži stari fajl stranice (npr. 4109.abc.js) koji više ne postoji:
   * navigacija tada pada i ekran ostane prazan. Jednom ponovo učitavamo aplikaciju na tu adresu.
   */
  private watchChunkErrors() {
    this.router.events
      .pipe(
        filter((e): e is NavigationError => e instanceof NavigationError),
        takeUntil(this.destroy$),
      )
      .subscribe((e) => {
        const poruka = String((e.error as Error)?.message ?? e.error ?? '');
        if (!/Loading chunk|dynamically imported module|Failed to fetch|MIME type/i.test(poruka)) return;
        const kljuc = 'chunk_reload_' + e.url;
        try {
          if (sessionStorage.getItem(kljuc)) return; // već pokušano: ne ulazimo u petlju
          sessionStorage.setItem(kljuc, '1');
        } catch {
          /* sessionStorage nedostupan */
        }
        window.location.assign(e.url);
      });
  }

  private watchVersionUpdates() {
    if (!this.swUpdate.isEnabled) return;
    this.swUpdate.versionUpdates
      .pipe(
        filter((e): e is VersionReadyEvent => e.type === 'VERSION_READY'),
        takeUntil(this.destroy$),
      )
      .subscribe(async () => {
        const alert = await this.alertCtrl.create({
          header: 'Nova verzija',
          message: 'Dostupna je nova verzija aplikacije.',
          buttons: [
            { text: 'Kasnije', role: 'cancel' },
            { text: 'Osvježi', handler: () => document.location.reload() },
          ],
        });
        await alert.present();
      });

    // Keš je oštećen ili ga je browser obrisao (čest slučaj na iOS-u):
    // stara verzija više ne može da učita svoje fajlove, pa je jedino rješenje reload
    this.swUpdate.unrecoverable
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => document.location.reload());

    // Instalirana aplikacija se rijetko ponovo učitava, pa novu verziju
    // provjeravamo i kad se korisnik vrati u aplikaciju
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        this.swUpdate.checkForUpdate().catch(() => undefined);
      }
    });
  }

  private watchRealtimeMessages() {
    // Više događaja zaredom (npr. označavanje nekoliko poruka kao pročitanih) daje jedan
    // zahtjev, a switchMap odbacuje stariji odgovor koji bi stigao poslije novijeg
    this.osvjeziNeprocitane$
      .pipe(
        debounceTime(300),
        switchMap(() => {
          const user = this.auth.currentUser;
          if (!user) return of(0);
          // Bez mreže lista može doći prazna (nije sačuvana) — tada zadržavamo poslednji broj
          if (!navigator.onLine) return EMPTY;
          this.data.invalidateKonverzacijeCache();
          return this.data
            .getKonverzacije(user.id)
            .pipe(
              map((c) => c.reduce((total, k) => total + k.neprocitane, 0)),
            );
        }),
        takeUntil(this.destroy$),
      )
      .subscribe((count) => this.postaviNeprocitane(count));

    this.realtime.messageReceived$
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => this.refreshUnreadMessages());

    this.realtime.messagesRead$
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => this.refreshUnreadMessages());

    // Korisnik je pročitao poruke — ne čekamo SignalR, koji na iPhone-u zna da kasni
    this.data.porukeProcitane$
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => this.refreshUnreadMessages());

    // Push stigao dok je aplikacija otvorena
    if (this.swPush.isEnabled) {
      this.swPush.messages
        .pipe(takeUntil(this.destroy$))
        .subscribe(() => {
          this.refreshUnreadMessages();
          this.osvjeziTermine$.next();
          if (this.auth.isLoggedIn) this.obavjestenja.osvjeziBroj();
        });
    }

    // Povratak u aplikaciju: dok je bila u pozadini SignalR je mogao biti prekinut
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') return;
      this.refreshUnreadMessages();
      this.osvjeziTermine$.next();
      if (this.auth.isLoggedIn && navigator.onLine) this.obavjestenja.osvjeziBroj();
    });
  }

  private refreshUnreadMessages() {
    this.osvjeziNeprocitane$.next();
  }
}
