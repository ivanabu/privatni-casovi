import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink, Router } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { AuthService } from '../../services/auth.service';
import { RegistrationStateService } from '../../services/registration-state.service';
import { SeoService } from '../../services/seo.service';
import {
  GRADOVI,
  PREDMETI,
  PRIPREME,
  INSTRUMENTI,
  NASELJA_BY_GRAD,
  NivoObrazovanja,
  VrstaPripreme,
} from '../../models/models';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, IonicModule],
  template: `
    <ion-header class="ion-no-border">
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button defaultHref="/" text="Nazad"></ion-back-button>
        </ion-buttons>
        <ion-title>Registracija</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <div class="register-container">
        <div class="reg-header">
          <h1>Kreirajte nalog</h1>
          <p>Pridružite se platformi Privatni Časovi</p>
        </div>

        <!-- ROLE SELECTION -->
        <div class="role-selection">
          <div
            class="role-card"
            [class.selected]="uloga === 'ucenik'"
            (click)="uloga = 'ucenik'"
          >
            <ion-icon name="school-outline"></ion-icon>
            <h3>Učenik / Roditelj</h3>
            <p>Tražim nastavnika za privatne časove</p>
          </div>
          <div
            class="role-card"
            [class.selected]="uloga === 'nastavnik'"
            (click)="uloga = 'nastavnik'"
          >
            <ion-icon name="easel-outline"></ion-icon>
            <h3>Nastavnik</h3>
            <p>Želim da držim privatne časove</p>
          </div>
        </div>

        <div class="form-card">
          <ion-list lines="none">
            <div class="form-row">
              <ion-item class="form-item">
                <ion-input
                  [(ngModel)]="ime"
                  placeholder="Ime"
                  autocomplete="given-name"
                ></ion-input>
              </ion-item>
              <ion-item class="form-item">
                <ion-input
                  [(ngModel)]="prezime"
                  placeholder="Prezime"
                  autocomplete="family-name"
                ></ion-input>
              </ion-item>
            </div>

            <ion-item class="form-item">
              <ion-icon
                name="mail-outline"
                slot="start"
                color="medium"
              ></ion-icon>
              <ion-input
                type="email"
                [(ngModel)]="email"
                placeholder="Email adresa"
                autocomplete="email"
                (ionBlur)="onEmailBlur()"
              ></ion-input>
            </ion-item>
            <ion-text
              color="danger"
              *ngIf="emailError"
              class="email-field-error"
            >
              <p>
                <ion-icon name="alert-circle-outline"></ion-icon>
                {{ emailError }}
              </p>
            </ion-text>

            <ion-item class="form-item">
              <ion-icon
                name="location-outline"
                slot="start"
                color="medium"
              ></ion-icon>
              <ion-select
                [(ngModel)]="grad"
                placeholder="Grad"
                interface="action-sheet"
                [interfaceOptions]="{ header: 'Izaberite grad' }"
                (ionChange)="onGradChange()"
              >
                <ion-select-option *ngFor="let g of gradovi" [value]="g">{{
                  g
                }}</ion-select-option>
              </ion-select>
            </ion-item>

            <div class="teacher-fields" *ngIf="uloga === 'nastavnik'">
              <div class="section-label">Podaci o nastavi</div>
              <ion-item class="form-item">
                <ion-icon
                  name="location-outline"
                  slot="start"
                  color="medium"
                ></ion-icon>
                <ion-select
                  [(ngModel)]="dioGrada"
                  placeholder="Dio grada (obavezno)"
                  interface="action-sheet"
                  [interfaceOptions]="{ header: 'Izaberite naselje' }"
                >
                  <ion-select-option
                    *ngFor="let n of naseljaOpcije"
                    [value]="n"
                    >{{ n }}</ion-select-option
                  >
                </ion-select>
              </ion-item>
              <ion-item class="form-item">
                <ion-icon
                  name="book-outline"
                  slot="start"
                  color="medium"
                ></ion-icon>
                <ion-select
                  [(ngModel)]="predmeti"
                  (ngModelChange)="onPredmetiChange()"
                  placeholder="Predmeti koje predajete"
                  interface="alert"
                  multiple="true"
                >
                  <ion-select-option
                    *ngFor="let p of predmetiOpcije"
                    [value]="p"
                    >{{ p }}</ion-select-option
                  >
                </ion-select>
              </ion-item>

              <ion-item class="form-item">
                <ion-icon
                  name="musical-notes-outline"
                  slot="start"
                  color="medium"
                ></ion-icon>
                <ion-select
                  [(ngModel)]="instrumenti"
                  (ngModelChange)="onPredmetiChange()"
                  placeholder="Muzički instrumenti (opciono)"
                  interface="alert"
                  multiple="true"
                >
                  <ion-select-option
                    *ngFor="let i of instrumentiOpcije"
                    [value]="i"
                    >{{ i }}</ion-select-option
                  >
                </ion-select>
              </ion-item>

              <ion-item class="form-item">
                <ion-icon
                  name="school-outline"
                  slot="start"
                  color="medium"
                ></ion-icon>
                <ion-select
                  [(ngModel)]="nivoi"
                  (ngModelChange)="onNivoiChange()"
                  placeholder="Nivoi obrazovanja"
                  interface="alert"
                  multiple="true"
                  [disabled]="predmeti.length === 0 && instrumenti.length === 0"
                >
                  <ion-select-option value="osnovna"
                    >Osnovna škola</ion-select-option
                  >
                  <ion-select-option value="srednja"
                    >Srednja škola</ion-select-option
                  >
                  <ion-select-option value="fakultet"
                    >Fakultet</ion-select-option
                  >
                  <ion-select-option value="ostalo">Ostalo</ion-select-option>
                </ion-select>
              </ion-item>

              <ion-item class="form-item">
                <ion-icon
                  name="trophy-outline"
                  slot="start"
                  color="medium"
                ></ion-icon>
                <ion-select
                  [(ngModel)]="priprema"
                  placeholder="Priprema za ispite"
                  interface="alert"
                  multiple="true"
                >
                  <ion-select-option
                    *ngFor="let p of pripremeOpcije"
                    [value]="p.value"
                    >{{ p.label }}</ion-select-option
                  >
                </ion-select>
              </ion-item>

              <ion-item class="form-item">
                <ion-icon
                  name="ribbon-outline"
                  slot="start"
                  color="medium"
                ></ion-icon>
                <ion-input
                  type="number"
                  [(ngModel)]="iskustvo"
                  placeholder="Godine iskustva"
                  min="0"
                  max="50"
                ></ion-input>
              </ion-item>

              <div *ngIf="nivoi.length > 0" class="price-per-level">
                <p class="price-section-label">Cijena po satu (€)</p>
                <ion-item *ngFor="let nivo of nivoi" class="form-item">
                  <ion-icon
                    name="cash-outline"
                    slot="start"
                    color="medium"
                  ></ion-icon>
                  <ion-input
                    type="number"
                    [(ngModel)]="cijenePoNivou[nivo]"
                    [placeholder]="nivoLabel(nivo) + ' (€)'"
                  ></ion-input>
                </ion-item>
              </div>

              <div class="toggle-row">
                <ion-item lines="none">
                  <ion-icon
                    name="videocam-outline"
                    slot="start"
                    color="tertiary"
                  ></ion-icon>
                  <ion-label>Online časovi</ion-label>
                  <ion-toggle [(ngModel)]="online"></ion-toggle>
                </ion-item>
                <ion-text class="info-note" *ngIf="online">
                  Napomena: online časove držite kao i do sada, aplikacija služi
                  samo za rezervaciju i dogovor sa vašim učenicima.
                </ion-text>
                <ion-item lines="none">
                  <ion-icon
                    name="navigate-outline"
                    slot="start"
                    color="secondary"
                  ></ion-icon>
                  <ion-label>Uživo časovi</ion-label>
                  <ion-toggle [(ngModel)]="lokacija"></ion-toggle>
                </ion-item>
              </div>

              <!-- Grupni časovi su sakriveni dok backend ne podrži grupne termine -->
            </div>

            <ion-item class="form-item">
              <ion-icon
                name="lock-closed-outline"
                slot="start"
                color="medium"
              ></ion-icon>
              <ion-input
                [type]="showPass ? 'text' : 'password'"
                [(ngModel)]="password"
                placeholder="Lozinka"
              ></ion-input>
              <ion-button
                fill="clear"
                slot="end"
                (click)="showPass = !showPass"
              >
                <ion-icon
                  [name]="showPass ? 'eye-off-outline' : 'eye-outline'"
                  color="medium"
                ></ion-icon>
              </ion-button>
            </ion-item>

            <ion-item class="form-item">
              <ion-icon
                name="lock-closed-outline"
                slot="start"
                color="medium"
              ></ion-icon>
              <ion-input
                type="password"
                [(ngModel)]="confirmPassword"
                placeholder="Potvrdite lozinku"
              ></ion-input>
            </ion-item>
          </ion-list>

          <div class="terms-row">
            <ion-checkbox
              [(ngModel)]="prihvataUslove"
              class="terms-checkbox"
            ></ion-checkbox>
            <span class="terms-label">
              Prihvatam
              <a routerLink="/uslovi-koristenja">Uslove korišćenja</a>
              i
              <a routerLink="/politika-privatnosti">Politiku privatnosti</a>
            </span>
          </div>

          <ion-text color="danger" *ngIf="error" class="error-text">
            <p><ion-icon name="alert-circle-outline"></ion-icon> {{ error }}</p>
          </ion-text>

          <ion-button
            expand="block"
            shape="round"
            (click)="register()"
            [disabled]="loading"
            class="reg-btn"
          >
            <ion-spinner
              *ngIf="loading"
              name="crescent"
              slot="start"
            ></ion-spinner>
            {{ loading ? 'Registracija...' : 'Registruj se' }}
          </ion-button>

          <div class="login-link">
            Već imate nalog? <a routerLink="/login">Prijavite se</a>
          </div>
        </div>
      </div>
    </ion-content>
  `,
  styles: [
    `
      ion-content {
        --background: #f8fafc;
      }
      ion-toolbar {
        --background: transparent;
      }
      .register-container {
        max-width: 500px;
        margin: 0 auto;
        padding-top: 10px;
      }
      .reg-header {
        text-align: center;
        margin-bottom: 20px;
        h1 {
          font-size: 1.5rem;
          font-weight: 800;
          color: #1f2937;
          margin: 0 0 4px;
        }
        p {
          color: #6b7280;
          font-size: 0.92rem;
          margin: 0;
        }
      }
      .divider {
        text-align: center;
        position: relative;
        margin: 16px 0;
        &::before {
          content: '';
          position: absolute;
          left: 0;
          right: 0;
          top: 50%;
          border-top: 1px solid #e5e7eb;
        }
        span {
          position: relative;
          background: #f8fafc;
          padding: 0 12px;
          color: #9ca3af;
          font-size: 0.82rem;
        }
      }
      .role-selection {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 12px;
        margin-bottom: 20px;
      }
      .role-card {
        padding: 20px 12px;
        border-radius: 16px;
        text-align: center;
        cursor: pointer;
        border: 2px solid #e5e7eb;
        background: white;
        transition: all 0.2s;
        ion-icon {
          font-size: 32px;
          color: #9ca3af;
          transition: color 0.2s;
        }
        h3 {
          font-size: 0.9rem;
          font-weight: 700;
          color: #374151;
          margin: 8px 0 4px;
        }
        p {
          font-size: 0.75rem;
          color: #6b7280;
          margin: 0;
        }
        &.selected {
          border-color: var(--ion-color-primary);
          background: rgba(var(--ion-color-primary-rgb), 0.04);
          ion-icon {
            color: var(--ion-color-primary);
          }
        }
      }
      .form-card {
        background: white;
        border-radius: 20px;
        padding: 20px;
        box-shadow: 0 2px 16px rgba(0, 0, 0, 0.06);
        border: 1px solid #f0f0f0;
      }
      .form-row {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 10px;
      }
      .form-item {
        --background: #f8fafc;
        --border-radius: 12px;
        --padding-start: 12px;
        margin-bottom: 10px;
        --min-height: 50px;
      }
      .teacher-fields {
        margin-top: 8px;
      }
      .section-label {
        font-size: 0.72rem;
        font-weight: 700;
        color: #6b7280;
        text-transform: uppercase;
        letter-spacing: 0.6px;
        margin: 8px 4px 6px;
      }
      .toggle-row {
        display: grid;
        gap: 6px;
        margin-bottom: 8px;
        ion-item {
          --background: transparent;
          --padding-start: 8px;
        }
        ion-icon {
          margin-left: 4px;
        }
      }
      .info-note {
        font-size: 0.78rem;
        color: #64748b;
        line-height: 1.35;
        background: #f1f5f9;
        border: 1px solid #e2e8f0;
        border-radius: 10px;
        padding: 8px 10px;
        margin: 0 6px 6px;
      }
      .price-per-level {
        margin: 4px 0;
      }
      .price-section-label {
        font-size: 0.8rem;
        font-weight: 600;
        color: var(--ion-color-medium);
        text-transform: uppercase;
        letter-spacing: 0.04em;
        margin: 8px 16px 2px;
      }
      .error-text p {
        display: flex;
        align-items: center;
        gap: 4px;
        font-size: 0.85rem;
        margin: 0 0 8px 4px;
      }
      .email-field-error {
        display: block;
        margin: -6px 4px 6px;
        p {
          display: flex;
          align-items: center;
          gap: 4px;
          font-size: 0.82rem;
          margin: 0;
        }
      }
      .reg-btn {
        --border-radius: 14px;
        margin: 12px 0 16px;
        font-weight: 600;
        height: 50px;
      }
      .terms-row {
        display: flex;
        align-items: flex-start;
        gap: 10px;
        margin: 12px 4px 4px;
      }
      .terms-checkbox {
        margin-top: 2px;
        flex-shrink: 0;
      }
      .terms-label {
        font-size: 0.85rem;
        color: #4b5563;
        line-height: 1.5;
        a {
          color: var(--ion-color-primary);
          font-weight: 600;
          text-decoration: none;
        }
      }
      .login-link {
        text-align: center;
        font-size: 0.9rem;
        color: #6b7280;
        a {
          color: var(--ion-color-primary);
          font-weight: 600;
          text-decoration: none;
        }
      }
    `,
  ],
})
export class RegisterComponent implements OnInit {
  /** Ionic čuva stranicu u steku: pri povratku sa verifikacije dugme ne smije ostati zaključano. */
  ionViewWillEnter() {
    this.loading = false;
  }

  uloga: 'nastavnik' | 'ucenik' = 'ucenik';
  ime = '';
  prezime = '';
  email = '';
  grad = '';
  dioGrada = '';
  password = '';
  confirmPassword = '';
  showPass = false;
  loading = false;
  error = '';
  gradovi = GRADOVI;
  predmetiOpcije = PREDMETI;
  instrumentiOpcije = INSTRUMENTI;
  naseljaByGrad = NASELJA_BY_GRAD;
  pripremeOpcije = PRIPREME;
  predmeti: string[] = [];
  instrumenti: string[] = [];
  nivoi: NivoObrazovanja[] = [];
  priprema: VrstaPripreme[] = [];
  cijenePoNivou: Partial<Record<NivoObrazovanja, number>> = {};
  iskustvo: number | null = null;
  online = true;
  lokacija = true;
  grupniCasovi = false;
  prihvataUslove = false;
  emailError = '';

  isValidEmail(email: string): boolean {
    if (/[\u0080-\uFFFF]/.test(email)) return false;
    return /^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$/.test(email);
  }

  onEmailBlur() {
    if (this.email && !this.isValidEmail(this.email)) {
      this.emailError =
        'Email adresa nije ispravna (ne smije sadržavati č, š, ć, ž, đ i mora biti validan email)';
    } else {
      this.emailError = '';
    }
  }

  get naseljaOpcije(): string[] {
    if (!this.grad) return [];
    return this.naseljaByGrad[this.grad] || ['Centar'];
  }

  constructor(
    private auth: AuthService,
    private router: Router,
    private regState: RegistrationStateService,
    private seo: SeoService,
  ) {}

  ngOnInit() {
    this.seo.setPage({
      title: 'Registracija',
      description:
        'Registrujte se na platformu Privatni Časovi u Crnoj Gori. Kreirajte nalog kao nastavnik ili učenik i počnite danas.',
      url: 'https://www.privatnicasovi.me/register',
    });
  }

  register() {
    if (!this.ime || !this.prezime) {
      this.error = 'Unesite ime i prezime';
      return;
    }
    if (!this.email) {
      this.error = 'Unesite email adresu';
      return;
    }
    if (!this.isValidEmail(this.email)) {
      this.emailError =
        'Email adresa nije ispravna (ne smije sadržavati č, š, ć, ž, đ i mora biti validan email)';
      this.error = 'Email adresa nije ispravna';
      return;
    }
    this.emailError = '';
    if (!this.password || this.password.length < 6) {
      this.error = 'Lozinka mora imati minimum 6 karaktera';
      return;
    }
    if (this.password !== this.confirmPassword) {
      this.error = 'Lozinke se ne poklapaju';
      return;
    }
    if (!this.prihvataUslove) {
      this.error = 'Morate prihvatiti Uslove korišćenja i Politiku privatnosti';
      return;
    }
    if (this.uloga === 'nastavnik') {
      if (this.predmeti.length === 0 && this.instrumenti.length === 0) {
        this.error = 'Izaberite bar jedan predmet ili instrument';
        return;
      }
      if (this.nivoi.length === 0) {
        this.error = 'Izaberite bar jedan nivo obrazovanja';
        return;
      }
      if (!this.dioGrada.trim()) {
        this.error = 'Izaberite dio grada';
        return;
      }
      // Gledaju se samo cijene za nivoe koji su i dalje izabrani
      if (Object.keys(this.aktivneCijene()).length === 0) {
        this.error = 'Unesite cijenu časa za bar jedan izabrani nivo obrazovanja';
        return;
      }
      if (this.iskustvo != null && (this.iskustvo < 0 || this.iskustvo > 80)) {
        this.error = 'Godine iskustva moraju biti između 0 i 80';
        return;
      }
      if (!this.online && !this.lokacija) {
        this.error = 'Izaberite online ili uživo časove';
        return;
      }
    }

    this.loading = true;
    this.error = '';

    this.regState.pendingData = {
      email: this.email,
      password: this.password,
      ime: this.ime,
      prezime: this.prezime,
      uloga: this.uloga,
      grad: this.grad,
      dioGrada: this.dioGrada,
      predmeti: this.uloga === 'nastavnik' ? this.predmeti : undefined,
      instrumenti: this.uloga === 'nastavnik' ? this.instrumenti : undefined,
      nivoi: this.uloga === 'nastavnik' ? this.nivoi : undefined,
      priprema: this.uloga === 'nastavnik' ? this.priprema : undefined,
      cijenaPoSatu:
        this.uloga === 'nastavnik' ? this.computeCijenaPoSatu() : undefined,
      cijenaPoNivou:
        this.uloga === 'nastavnik' ? this.aktivneCijene() : undefined,
      iskustvo: this.uloga === 'nastavnik' ? (this.iskustvo ?? 0) : undefined,
      grupniCasovi: undefined,
      online: this.uloga === 'nastavnik' ? this.online : undefined,
      lokacija: this.uloga === 'nastavnik' ? this.lokacija : undefined,
    };

    this.auth.sendVerificationCode(this.email).subscribe({
      next: () => this.router.navigate(['/verify-email']),
      error: (err) => {
        this.error = err.message;
        this.loading = false;
      },
    });
  }

  onGradChange() {
    if (!this.dioGrada) return;
    if (!this.naseljaOpcije.includes(this.dioGrada)) {
      this.dioGrada = '';
    }
  }

  onPredmetiChange() {
    // Nivo (i cijena) treba i nastavnicima koji predaju samo instrument
    if (this.predmeti.length === 0 && this.instrumenti.length === 0) {
      this.nivoi = [];
      this.cijenePoNivou = {};
    }
  }

  onNivoiChange() {
    // Cijena odznačenog nivoa ne smije da ostane i utiče na "od X €"
    const zadrzane: Partial<Record<NivoObrazovanja, number>> = {};
    for (const nivo of this.nivoi) {
      if (this.cijenePoNivou[nivo] != null) zadrzane[nivo] = this.cijenePoNivou[nivo];
    }
    this.cijenePoNivou = zadrzane;
  }

  /** Cijene (> 0) samo za trenutno izabrane nivoe. */
  private aktivneCijene(): Partial<Record<NivoObrazovanja, number>> {
    const rezultat: Partial<Record<NivoObrazovanja, number>> = {};
    for (const nivo of this.nivoi) {
      const v = Number(this.cijenePoNivou[nivo]);
      if (Number.isFinite(v) && v > 0) rezultat[nivo] = v;
    }
    return rezultat;
  }

  nivoLabel(nivo: NivoObrazovanja): string {
    const labels: Record<NivoObrazovanja, string> = {
      osnovna: 'Osnovna škola (€/čas)',
      srednja: 'Srednja škola (€/čas)',
      fakultet: 'Fakultet (€/čas)',
      ostalo: 'Priprema za ispite / Ostalo (€/čas)',
    };
    return labels[nivo] ?? nivo;
  }

  private computeCijenaPoSatu(): number {
    const values = Object.values(this.aktivneCijene()) as number[];
    return values.length > 0 ? Math.min(...values) : 0;
  }
}
