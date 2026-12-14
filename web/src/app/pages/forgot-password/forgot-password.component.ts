import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { HttpClient } from '@angular/common/http';
import { API_BASE_URL } from '../../config/api.config';
import { SeoService } from '../../services/seo.service';
import { porukaGreske } from '../../models/models';

@Component({
  selector: 'app-forgot-password',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, IonicModule],
  template: `
    <ion-header class="ion-no-border">
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button defaultHref="/login" text="Nazad"></ion-back-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <div class="container">
        <div class="icon-wrap">
          <ion-icon name="lock-open-outline"></ion-icon>
        </div>

        <h1>Zaboravili ste lozinku?</h1>
        <p class="subtitle">
          Unesite vašu email adresu i poslaćemo vam link za postavljanje nove
          lozinke.
        </p>

        <div class="form-card" *ngIf="!sent">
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
            <ion-text color="danger" *ngIf="emailError" class="field-error">
              <p>
                <ion-icon name="alert-circle-outline"></ion-icon>
                {{ emailError }}
              </p>
            </ion-text>
          </ion-list>

          <ion-text color="danger" *ngIf="error" class="error-text">
            <p><ion-icon name="alert-circle-outline"></ion-icon> {{ error }}</p>
          </ion-text>

          <ion-button
            expand="block"
            shape="round"
            (click)="submit()"
            [disabled]="loading"
            class="submit-btn"
          >
            <ion-spinner
              *ngIf="loading"
              name="crescent"
              slot="start"
            ></ion-spinner>
            {{ loading ? 'Slanje...' : 'Pošalji link' }}
          </ion-button>

          <div class="back-link">
            <a routerLink="/login">Nazad na prijavu</a>
          </div>
        </div>

        <div class="success-card" *ngIf="sent">
          <div class="success-icon">
            <ion-icon name="checkmark-circle-outline"></ion-icon>
          </div>
          <h2>Email je poslan!</h2>
          <p>
            Poslali smo link za reset lozinke na <strong>{{ email }}</strong
            >. Provjerite vaš inbox (i spam folder).
          </p>
          <p class="note">Link važi <strong>30 minuta</strong>.</p>
          <ion-button
            expand="block"
            shape="round"
            routerLink="/login"
            class="submit-btn"
            fill="outline"
          >
            Nazad na prijavu
          </ion-button>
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
      .container {
        max-width: 440px;
        margin: 0 auto;
        padding-top: 20px;
        text-align: center;
      }
      .icon-wrap {
        width: 76px;
        height: 76px;
        border-radius: 22px;
        background: linear-gradient(135deg, #dbeafe, #bfdbfe);
        display: flex;
        align-items: center;
        justify-content: center;
        margin: 0 auto 20px;
        ion-icon {
          font-size: 36px;
          color: #2563eb;
        }
      }
      h1 {
        font-size: 1.55rem;
        font-weight: 800;
        color: #1f2937;
        margin: 0 0 8px;
      }
      .subtitle {
        color: #6b7280;
        font-size: 0.95rem;
        line-height: 1.55;
        margin: 0 0 24px;
      }
      .form-card,
      .success-card {
        background: white;
        border-radius: 20px;
        padding: 24px;
        box-shadow: 0 2px 16px rgba(0, 0, 0, 0.06);
        border: 1px solid #f0f0f0;
        text-align: left;
      }
      .form-item {
        --background: #f8fafc;
        --border-radius: 12px;
        --padding-start: 12px;
        margin-bottom: 4px;
        --min-height: 52px;
      }
      .field-error p,
      .error-text p {
        display: flex;
        align-items: center;
        gap: 4px;
        font-size: 0.82rem;
        margin: 0 0 10px 4px;
      }
      .submit-btn {
        --border-radius: 14px;
        margin: 12px 0 0;
        font-weight: 600;
        height: 50px;
      }
      .back-link {
        text-align: center;
        margin-top: 14px;
        font-size: 0.9rem;
        a {
          color: var(--ion-color-primary);
          font-weight: 600;
          text-decoration: none;
        }
      }
      .success-card {
        text-align: center;
        h2 {
          font-size: 1.3rem;
          font-weight: 800;
          color: #1f2937;
          margin: 0 0 10px;
        }
        p {
          color: #6b7280;
          font-size: 0.92rem;
          line-height: 1.55;
          margin: 0 0 8px;
        }
        .note {
          font-size: 0.82rem;
          color: #9ca3af;
          margin-bottom: 20px;
        }
      }
      .success-icon {
        margin: 0 auto 16px;
        ion-icon {
          font-size: 56px;
          color: #16a34a;
        }
      }
    `,
  ],
})
export class ForgotPasswordComponent implements OnInit {
  email = '';
  emailError = '';
  error = '';
  loading = false;
  sent = false;

  constructor(
    private http: HttpClient,
    private seo: SeoService,
  ) {}

  ngOnInit() {
    this.seo.setPage({
      title: 'Zaboravljena lozinka',
      description:
        'Resetujte lozinku za Privatni Časovi. Unesite email adresu i dobijte link za postavljanje nove lozinke.',
      url: 'https://www.privatnicasovi.me/zaboravljena-lozinka',
      noindex: true,
    });
  }

  isValidEmail(email: string): boolean {
    if (/[\u0080-\uFFFF]/.test(email)) return false;
    return /^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$/.test(email);
  }

  onEmailBlur() {
    if (this.email && !this.isValidEmail(this.email)) {
      this.emailError = 'Unesite ispravnu email adresu (npr. ime@gmail.com)';
    } else {
      this.emailError = '';
    }
  }

  submit() {
    this.error = '';
    if (!this.email) {
      this.error = 'Unesite email adresu';
      return;
    }
    if (!this.isValidEmail(this.email)) {
      this.emailError = 'Unesite ispravnu email adresu (npr. ime@gmail.com)';
      return;
    }

    this.loading = true;
    this.http
      .post(`${API_BASE_URL}/auth/forgot-password`, { email: this.email })
      .subscribe({
        next: () => {
          this.loading = false;
          this.sent = true;
        },
        error: (err) => {
          // Server za nepostojeći email i tako vraća 200, pa greška ovdje znači da slanje
          // stvarno nije uspjelo (nema interneta, server zauzet) — korisnik to mora znati
          this.loading = false;
          this.error = porukaGreske(err, 'Slanje linka nije uspjelo. Pokušajte ponovo za par minuta.');
        },
      });
  }
}
