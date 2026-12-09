import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink, Router, ActivatedRoute } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { HttpClient } from '@angular/common/http';
import { API_BASE_URL } from '../../config/api.config';
import { SeoService } from '../../services/seo.service';

@Component({
  selector: 'app-reset-password',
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
        <!-- Invalid link -->
        <div *ngIf="invalidLink" class="status-card error-card">
          <ion-icon
            name="alert-circle-outline"
            class="status-icon error"
          ></ion-icon>
          <h1>Link nije validan</h1>
          <p>
            Ovaj link za reset lozinke je nevažeći ili je istekao. Molimo
            zatražite novi.
          </p>
          <ion-button
            expand="block"
            shape="round"
            routerLink="/zaboravljena-lozinka"
            class="action-btn"
          >
            Zatražite novi link
          </ion-button>
        </div>

        <!-- Reset form -->
        <ng-container *ngIf="!invalidLink && !done">
          <div class="icon-wrap">
            <ion-icon name="key-outline"></ion-icon>
          </div>
          <h1>Nova lozinka</h1>
          <p class="subtitle">Unesite vašu novu lozinku.</p>

          <div class="form-card">
            <ion-list lines="none">
              <ion-item class="form-item">
                <ion-icon
                  name="lock-closed-outline"
                  slot="start"
                  color="medium"
                ></ion-icon>
                <ion-input
                  [type]="showPass ? 'text' : 'password'"
                  [(ngModel)]="password"
                  placeholder="Nova lozinka"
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

            <ion-text color="danger" *ngIf="error" class="error-text">
              <p>
                <ion-icon name="alert-circle-outline"></ion-icon> {{ error }}
              </p>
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
              {{ loading ? 'Čuvanje...' : 'Sačuvaj lozinku' }}
            </ion-button>
          </div>
        </ng-container>

        <!-- Success -->
        <div *ngIf="done" class="status-card">
          <ion-icon
            name="checkmark-circle-outline"
            class="status-icon success"
          ></ion-icon>
          <h1>Lozinka je promijenjena!</h1>
          <p>Možete se sada prijaviti sa vašom novom lozinkom.</p>
          <ion-button
            expand="block"
            shape="round"
            routerLink="/login"
            class="action-btn"
          >
            Prijavite se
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
        margin: 0 0 24px;
      }
      .form-card {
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
        margin-bottom: 10px;
        --min-height: 52px;
      }
      .error-text p {
        display: flex;
        align-items: center;
        gap: 4px;
        font-size: 0.85rem;
        margin: 0 0 10px 4px;
      }
      .submit-btn {
        --border-radius: 14px;
        margin-top: 4px;
        font-weight: 600;
        height: 50px;
      }
      .status-card {
        background: white;
        border-radius: 20px;
        padding: 32px 24px;
        box-shadow: 0 2px 16px rgba(0, 0, 0, 0.06);
        border: 1px solid #f0f0f0;
        h1 {
          font-size: 1.4rem;
          font-weight: 800;
          color: #1f2937;
          margin: 0 0 10px;
        }
        p {
          color: #6b7280;
          font-size: 0.92rem;
          line-height: 1.55;
          margin: 0 0 20px;
        }
      }
      .error-card {
        border-color: #fee2e2;
      }
      .status-icon {
        font-size: 56px;
        display: block;
        margin: 0 auto 16px;
        &.success {
          color: #16a34a;
        }
        &.error {
          color: #dc2626;
        }
      }
      .action-btn {
        --border-radius: 14px;
        font-weight: 600;
        height: 50px;
      }
    `,
  ],
})
export class ResetPasswordComponent implements OnInit {
  password = '';
  confirmPassword = '';
  showPass = false;
  loading = false;
  error = '';
  done = false;
  invalidLink = false;

  private token = '';
  private email = '';

  constructor(
    private http: HttpClient,
    private route: ActivatedRoute,
    private router: Router,
    private seo: SeoService,
  ) {}

  ngOnInit() {
    this.seo.setPage({
      title: 'Nova lozinka',
      description:
        'Postavite novu lozinku za vaš nalog na platformi Privatni Časovi.',
      noindex: true,
    });
    this.token = this.route.snapshot.queryParamMap.get('token') ?? '';
    this.email = this.route.snapshot.queryParamMap.get('email') ?? '';
    if (!this.token || !this.email) {
      this.invalidLink = true;
    }
  }

  submit() {
    this.error = '';
    if (!this.password || this.password.length < 6) {
      this.error = 'Lozinka mora imati minimum 6 karaktera';
      return;
    }
    if (this.password !== this.confirmPassword) {
      this.error = 'Lozinke se ne poklapaju';
      return;
    }

    this.loading = true;
    this.http
      .post(`${API_BASE_URL}/auth/reset-password`, {
        email: this.email,
        token: this.token,
        newPassword: this.password,
      })
      .subscribe({
        next: () => {
          this.loading = false;
          this.done = true;
        },
        error: (err) => {
          this.loading = false;
          const msg = err?.error;
          if (typeof msg === 'string' && msg.includes('istekli')) {
            this.invalidLink = true;
          } else {
            this.error =
              typeof msg === 'string'
                ? msg
                : 'Došlo je do greške. Pokušajte ponovo.';
          }
        },
      });
  }
}
