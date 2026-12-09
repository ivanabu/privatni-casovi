import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink, Router, ActivatedRoute } from '@angular/router';
import { IonicModule, ViewWillEnter } from '@ionic/angular';
import { AuthService } from '../../services/auth.service';
import { SeoService } from '../../services/seo.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, IonicModule],
  template: `
    <ion-header class="ion-no-border">
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button defaultHref="/" text="Nazad"></ion-back-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <div class="login-container">
        <div class="login-header">
          <div class="login-icon">
            <a
              routerLink="/"
              class="desktop-brand"
              routerLinkActive="desktop-brand--active"
            >
              <img
                src="assets/icons/vertical-blue.png"
                alt="Privatni Časovi"
                class="desktop-brand-logo"
              />
            </a>
          </div>
          <h1>Dobro došli</h1>
          <p>Prijavite se na svoj nalog</p>
        </div>

        <div class="form-card">
          <ion-list lines="none">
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
                name="lock-closed-outline"
                slot="start"
                color="medium"
              ></ion-icon>
              <ion-input
                [type]="showPassword ? 'text' : 'password'"
                [(ngModel)]="password"
                placeholder="Lozinka"
              ></ion-input>
              <ion-button
                fill="clear"
                slot="end"
                (click)="showPassword = !showPassword"
              >
                <ion-icon
                  [name]="showPassword ? 'eye-off-outline' : 'eye-outline'"
                  color="medium"
                ></ion-icon>
              </ion-button>
            </ion-item>
          </ion-list>

          <ion-text color="danger" *ngIf="error" class="error-text">
            <p><ion-icon name="alert-circle-outline"></ion-icon> {{ error }}</p>
          </ion-text>

          <ion-button
            expand="block"
            shape="round"
            (click)="login()"
            [disabled]="loading"
            class="login-btn"
          >
            <ion-spinner
              *ngIf="loading"
              name="crescent"
              slot="start"
            ></ion-spinner>
            {{ loading ? 'Prijavljivanje...' : 'Prijavi se' }}
          </ion-button>

          <div class="forgot-link">
            <a routerLink="/zaboravljena-lozinka">Zaboravili ste lozinku?</a>
          </div>

          <div class="register-link">
            Nemate nalog?
            <a routerLink="/register">Registrujte se</a>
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
      .login-container {
        max-width: 440px;
        margin: 0 auto;
        padding-top: 20px;
      }
      .login-header {
        text-align: center;
        margin-bottom: 28px;
        h1 {
          font-size: 1.6rem;
          font-weight: 800;
          color: #1f2937;
          margin: 12px 0 4px;
        }
        p {
          color: #6b7280;
          font-size: 0.95rem;
          margin: 0;
        }
      }
      .login-icon {
        margin: 0 auto 4px;
        display: flex;
        align-items: center;
        justify-content: center;
        img {
          height: 110px;
          width: auto;
          display: block;
        }
      }
      .form-card {
        background: white;
        border-radius: 20px;
        padding: 24px;
        box-shadow: 0 2px 16px rgba(0, 0, 0, 0.06);
        border: 1px solid #f0f0f0;
      }
      .form-item {
        --background: #f8fafc;
        --border-radius: 12px;
        --padding-start: 12px;
        margin-bottom: 12px;
        --min-height: 52px;
        ion-icon {
          font-size: 20px;
        }
      }
      .error-text {
        p {
          display: flex;
          align-items: center;
          gap: 4px;
          font-size: 0.85rem;
          margin: 0 0 12px 4px;
        }
      }
      .email-field-error {
        display: block;
        margin: -6px 4px 8px;
        p {
          display: flex;
          align-items: center;
          gap: 4px;
          font-size: 0.82rem;
          margin: 0;
        }
      }
      .login-btn {
        --border-radius: 14px;
        margin: 8px 0 16px;
        font-weight: 600;
        height: 50px;
      }
      .register-link {
        text-align: center;
        font-size: 0.9rem;
        color: #6b7280;
        a {
          color: var(--ion-color-primary);
          font-weight: 600;
          text-decoration: none;
        }
      }
      .forgot-link {
        text-align: center;
        margin-bottom: 10px;
        a {
          font-size: 0.88rem;
          color: #6b7280;
          text-decoration: none;
          &:hover {
            color: var(--ion-color-primary);
          }
        }
      }
      .role-modal-overlay {
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        background: rgba(0, 0, 0, 0.5);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 9999;
        padding: 20px;
      }
      .role-modal {
        background: white;
        border-radius: 24px;
        padding: 32px 24px 24px;
        max-width: 420px;
        width: 100%;
        text-align: center;
        box-shadow: 0 8px 32px rgba(0, 0, 0, 0.15);
        h2 {
          font-size: 1.4rem;
          font-weight: 800;
          color: #1f2937;
          margin: 0 0 4px;
        }
        > p {
          color: #6b7280;
          font-size: 0.92rem;
          margin: 0 0 20px;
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
      .confirm-btn {
        --border-radius: 14px;
        font-weight: 600;
        height: 50px;
      }
    `,
  ],
})
export class LoginComponent implements OnInit, ViewWillEnter {
  email = '';
  password = '';
  showPassword = false;
  loading = false;
  error = '';
  emailError = '';

  constructor(
    private auth: AuthService,
    private router: Router,
    private route: ActivatedRoute,
    private seo: SeoService,
  ) {}

  ngOnInit() {
    this.seo.setPage({
      title: 'Prijava',
      description:
        'Prijavite se na platformu Privatni Časovi u Crnoj Gori i pronađite ili ponudite privatne časove.',
      url: 'https://www.privatnicasovi.me/login',
      // Stranica za prijavu ne treba u rezultatima pretrage
      noindex: true,
    });
  }

  ionViewWillEnter() {
    this.email = '';
    this.password = '';
    this.showPassword = false;
    this.loading = false;
    this.error = '';
    this.emailError = '';
  }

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

  login() {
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
    if (!this.password) {
      this.error = 'Unesite lozinku';
      return;
    }
    this.loading = true;
    this.error = '';

    this.auth.login(this.email, this.password).subscribe({
      next: () => {
        this.loading = false;
        if (this.auth.currentUser?.uloga === 'admin') {
          this.router.navigateByUrl('/admin');
          return;
        }
        const returnUrl =
          this.route.snapshot.queryParams['returnUrl'] || '/dashboard';
        this.router.navigateByUrl(returnUrl);
      },
      error: (err) => {
        this.error = err.message;
        this.loading = false;
      },
    });
  }
}
