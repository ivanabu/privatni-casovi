import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { AuthService } from '../../services/auth.service';
import { RegistrationStateService } from '../../services/registration-state.service';
import { SeoService } from '../../services/seo.service';

@Component({
  selector: 'app-verify-email',
  standalone: true,
  imports: [CommonModule, FormsModule, IonicModule],
  template: `
    <ion-header class="ion-no-border">
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button
            defaultHref="/register"
            text="Nazad"
          ></ion-back-button>
        </ion-buttons>
        <ion-title>Verifikacija emaila</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <div class="verify-container">
        <div class="verify-icon">
          <ion-icon name="mail-unread-outline"></ion-icon>
        </div>

        <h1 class="verify-title">Provjerite email</h1>
        <p class="verify-subtitle">
          Poslali smo 6-cifreni kod na<br />
          <strong>{{ email }}</strong>
        </p>

        <div class="code-inputs">
          <input
            *ngFor="let i of [0, 1, 2, 3, 4, 5]"
            type="text"
            inputmode="numeric"
            maxlength="1"
            class="code-digit"
            [class.filled]="digits[i]"
            [(ngModel)]="digits[i]"
            (input)="onDigitInput($event, i)"
            (keydown)="onKeyDown($event, i)"
            (paste)="onPaste($event)"
            #digitInput
          />
        </div>

        <ion-text color="danger" *ngIf="error" class="error-text">
          <p><ion-icon name="alert-circle-outline"></ion-icon> {{ error }}</p>
        </ion-text>

        <ion-button
          expand="block"
          shape="round"
          (click)="verify()"
          [disabled]="loading || digits.join('').length < DUZINA_KODA"
          class="verify-btn"
        >
          <ion-spinner
            *ngIf="loading"
            name="crescent"
            slot="start"
          ></ion-spinner>
          {{ loading ? 'Provjera...' : 'Potvrdi registraciju' }}
        </ion-button>

        <div class="resend-row">
          <span class="resend-hint">Niste dobili kod?</span>
          <button
            class="resend-btn"
            (click)="resend()"
            [disabled]="resendCooldown > 0"
          >
            {{
              resendCooldown > 0
                ? 'Ponovi za ' + resendCooldown + 's'
                : 'Pošalji ponovo'
            }}
          </button>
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
      .verify-container {
        max-width: 400px;
        margin: 0 auto;
        padding-top: 32px;
        display: flex;
        flex-direction: column;
        align-items: center;
        text-align: center;
      }
      .verify-icon {
        width: 80px;
        height: 80px;
        border-radius: 24px;
        background: linear-gradient(135deg, #dbeafe, #bfdbfe);
        display: flex;
        align-items: center;
        justify-content: center;
        margin-bottom: 24px;
        ion-icon {
          font-size: 38px;
          color: #2563eb;
        }
      }
      .verify-title {
        font-size: 1.5rem;
        font-weight: 800;
        color: #1f2937;
        margin: 0 0 10px;
      }
      .verify-subtitle {
        color: #6b7280;
        font-size: 0.95rem;
        line-height: 1.6;
        margin: 0 0 32px;
        strong {
          color: #1f2937;
          word-break: break-all;
        }
      }
      .code-inputs {
        display: flex;
        gap: 8px;
        margin-bottom: 24px;
        justify-content: center;
      }
      .code-digit {
        /* 6 polja moraju stati i na uzak telefon (360 px) */
        width: min(48px, calc((100vw - 88px) / 6));
        height: 60px;
        border-radius: 14px;
        border: 2px solid #e5e7eb;
        background: white;
        font-size: 1.8rem;
        font-weight: 700;
        text-align: center;
        color: #1f2937;
        outline: none;
        transition:
          border-color 0.2s,
          box-shadow 0.2s;
        caret-color: transparent;
        &:focus {
          border-color: #2563eb;
          box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.15);
        }
        &.filled {
          border-color: #2563eb;
          background: #eff6ff;
        }
      }
      .error-text p {
        display: flex;
        align-items: center;
        gap: 4px;
        font-size: 0.85rem;
        margin: 0 0 12px;
      }
      .verify-btn {
        width: 100%;
        --border-radius: 14px;
        margin-bottom: 20px;
        font-weight: 600;
        height: 50px;
      }
      .resend-row {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .resend-hint {
        font-size: 0.88rem;
        color: #6b7280;
      }
      .resend-btn {
        background: none;
        border: none;
        cursor: pointer;
        font-size: 0.88rem;
        font-weight: 600;
        color: var(--ion-color-primary);
        padding: 0;
        &:disabled {
          color: #9ca3af;
          cursor: default;
        }
      }
    `,
  ],
})
export class VerifyEmailComponent implements OnInit, OnDestroy {
  email = '';
  // Server šalje 6-cifreni kod (4 cifre su bile premalo protiv pogađanja)
  readonly DUZINA_KODA = 6;
  digits: string[] = Array(6).fill('');
  loading = false;
  error = '';
  resendCooldown = 0;
  private cooldownInterval: any;

  constructor(
    private auth: AuthService,
    private router: Router,
    private regState: RegistrationStateService,
    private seo: SeoService,
  ) {}

  ngOnInit() {
    this.seo.setPage({
      title: 'Verifikacija emaila',
      description:
        'Potvrdite email adresu da biste aktivirali nalog na Privatni Časovi.',
      noindex: true,
    });
    if (!this.regState.pendingData) {
      this.router.navigate(['/register']);
      return;
    }
    this.email = this.regState.pendingData.email;
    // Isto kao na serveru (novi kod najranije za 60 s), inače bi ponovno slanje dobilo grešku
    this.startCooldown(60);
  }

  onDigitInput(event: Event, index: number) {
    const input = event.target as HTMLInputElement;
    const val = input.value.replace(/\D/g, '').slice(-1);
    this.digits[index] = val;
    input.value = val;

    if (val && index < 3) {
      const next = input.parentElement?.querySelectorAll('.code-digit')[
        index + 1
      ] as HTMLInputElement;
      next?.focus();
    }

    if (this.digits.join('').length === this.DUZINA_KODA) {
      this.verify();
    }
  }

  onKeyDown(event: KeyboardEvent, index: number) {
    if (event.key === 'Backspace' && !this.digits[index] && index > 0) {
      const prev = (
        event.target as HTMLElement
      ).parentElement?.querySelectorAll('.code-digit')[
        index - 1
      ] as HTMLInputElement;
      prev?.focus();
    }
  }

  onPaste(event: ClipboardEvent) {
    const pasted =
      event.clipboardData?.getData('text').replace(/\D/g, '').slice(0, this.DUZINA_KODA) ?? '';
    if (pasted.length === this.DUZINA_KODA) {
      event.preventDefault();
      this.digits = pasted.split('');
      const inputs = (
        event.target as HTMLElement
      ).parentElement?.querySelectorAll('.code-digit');
      (inputs?.[3] as HTMLInputElement)?.focus();
      this.verify();
    }
  }

  verify() {
    const code = this.digits.join('');
    if (code.length < this.DUZINA_KODA) return;

    this.loading = true;
    this.error = '';

    this.auth.verifyEmailCode(this.email, code).subscribe({
      next: () => this.completeRegistration(),
      error: (err) => {
        this.error = err.message;
        this.digits = Array(this.DUZINA_KODA).fill('');
        this.loading = false;
        // Focus first input
        setTimeout(() => {
          const firstInput = document.querySelector(
            '.code-digit',
          ) as HTMLInputElement;
          firstInput?.focus();
        }, 100);
      },
    });
  }

  resend() {
    if (this.resendCooldown > 0) return;
    this.error = '';
    this.auth.sendVerificationCode(this.email).subscribe({
      next: () => this.startCooldown(60),
      error: (err) => (this.error = err.message),
    });
  }

  private completeRegistration() {
    const data = this.regState.pendingData!;
    this.auth.register(data).subscribe({
      next: () => {
        this.regState.clear();
        this.router.navigate(['/dashboard']);
      },
      error: (err) => {
        this.error = err.message;
        this.loading = false;
      },
    });
  }

  ngOnDestroy() {
    clearInterval(this.cooldownInterval);
  }

  private startCooldown(seconds: number) {
    clearInterval(this.cooldownInterval);
    this.resendCooldown = seconds;
    this.cooldownInterval = setInterval(() => {
      this.resendCooldown--;
      if (this.resendCooldown <= 0) clearInterval(this.cooldownInterval);
    }, 1000);
  }
}
