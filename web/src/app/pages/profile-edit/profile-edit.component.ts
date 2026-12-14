import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule, ToastController, AlertController, NavController } from '@ionic/angular';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { DataService } from '../../services/data.service';
import { ObavjestenjaService } from '../../services/obavjestenja.service';
import {
  GRADOVI,
  PREDMETI,
  PRIPREME,
  INSTRUMENTI,
  NASELJA_BY_GRAD,
  NivoObrazovanja,
  VrstaPripreme,
  Nastavnik,
  Dostupnost,
  porukaGreske,
} from '../../models/models';
import { SeoService } from '../../services/seo.service';

@Component({
  selector: 'app-profile-edit',
  standalone: true,
  imports: [CommonModule, FormsModule, IonicModule],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start"
          ><ion-back-button
            defaultHref="/dashboard"
            text="Nazad"
          ></ion-back-button
        ></ion-buttons>
        <ion-title>Moj profil</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <div class="profile-container">
        <div class="avatar-section">
          <div class="avatar-circle">
            <ion-icon name="person"></ion-icon>
          </div>
          <h2>{{ auth.currentUser?.ime }} {{ auth.currentUser?.prezime }}</h2>
          <ion-badge [color]="auth.isNastavnik ? 'success' : 'tertiary'">
            {{ auth.isNastavnik ? 'Nastavnik' : 'Učenik / Roditelj' }}
          </ion-badge>
        </div>

        <div class="form-card">
          <h3>Lični podaci</h3>
          <ion-list lines="none">
            <div class="form-row">
              <ion-item class="form-item">
                <ion-input
                  label="Ime"
                  labelPlacement="stacked"
                  [(ngModel)]="ime"
                ></ion-input>
              </ion-item>
              <ion-item class="form-item">
                <ion-input
                  label="Prezime"
                  labelPlacement="stacked"
                  [(ngModel)]="prezime"
                ></ion-input>
              </ion-item>
            </div>
            <ion-item class="form-item">
              <ion-input
                label="Email"
                labelPlacement="stacked"
                type="email"
                [(ngModel)]="email"
                disabled
              ></ion-input>
            </ion-item>
            <ion-item class="form-item">
              <ion-input
                label="Telefon"
                labelPlacement="stacked"
                type="tel"
                [(ngModel)]="telefon"
                placeholder="+382 6X XXX XXX"
              ></ion-input>
            </ion-item>
            <ion-item class="form-item">
              <ion-select
                label="Grad"
                labelPlacement="stacked"
                [(ngModel)]="grad"
                placeholder="Izaberite grad"
                interface="action-sheet"
                (ionChange)="onGradChange()"
              >
                <ion-select-option *ngFor="let g of gradovi" [value]="g">{{
                  g
                }}</ion-select-option>
              </ion-select>
            </ion-item>
            <ion-item class="form-item" *ngIf="auth.isNastavnik">
              <ion-select
                label="Dio grada"
                labelPlacement="stacked"
                [(ngModel)]="dioGrada"
                placeholder="Izaberite dio grada"
                interface="action-sheet"
                [interfaceOptions]="{ header: 'Izaberite naselje' }"
                [disabled]="!grad"
              >
                <ion-select-option
                  *ngFor="let n of naseljaOpcije"
                  [value]="n"
                  >{{ n }}</ion-select-option
                >
              </ion-select>
            </ion-item>
          </ion-list>

          <ion-button
            expand="block"
            shape="round"
            (click)="saveProfile()"
            [disabled]="saving"
            class="save-btn"
          >
            <ion-spinner
              *ngIf="saving"
              name="crescent"
              slot="start"
            ></ion-spinner>
            {{ saving ? 'Čuvanje...' : 'Sačuvaj promjene' }}
          </ion-button>
        </div>

        <div class="form-card" *ngIf="auth.isNastavnik">
          <h3>Podaci o nastavi</h3>
          <ion-list lines="none">
            <ion-item class="form-item">
              <ion-textarea
                label="Opis na profilu"
                labelPlacement="stacked"
                [(ngModel)]="opis"
                rows="3"
                placeholder="Kratak opis..."
              ></ion-textarea>
            </ion-item>

            <ion-item class="form-item">
              <ion-select
                label="Predmeti"
                labelPlacement="stacked"
                [(ngModel)]="predmeti"
                (ngModelChange)="onPredmetiChange()"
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
              <ion-select
                label="Muzički instrumenti"
                labelPlacement="stacked"
                [(ngModel)]="instrumenti"
                (ngModelChange)="onPredmetiChange()"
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
              <ion-select
                label="Nivoi obrazovanja"
                labelPlacement="stacked"
                [(ngModel)]="nivoi"
                (ngModelChange)="onNivoiChange()"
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
                <ion-select-option value="fakultet">Fakultet</ion-select-option>
                <ion-select-option value="ostalo">Ostalo</ion-select-option>
              </ion-select>
            </ion-item>

            <ion-item class="form-item">
              <ion-select
                label="Priprema za ispite"
                labelPlacement="stacked"
                [(ngModel)]="priprema"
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

            <div *ngIf="nivoi.length > 0" class="price-per-level">
              <p class="price-section-label">Cijena za časove</p>
              <ion-item class="form-item" *ngFor="let nivo of nivoi">
                <ion-input
                  [label]="nivoLabel(nivo)"
                  labelPlacement="stacked"
                  type="number"
                  min="0"
                  [(ngModel)]="cijenePoNivou[nivo]"
                ></ion-input>
              </ion-item>
            </div>

            <ion-item class="form-item">
              <ion-input
                label="Godine iskustva"
                labelPlacement="stacked"
                type="number"
                min="0"
                [(ngModel)]="iskustvo"
              ></ion-input>
            </ion-item>

            <div class="toggle-row">
              <ion-item lines="none">
                <ion-icon
                  name="videocam-outline"
                  slot="start"
                  color="tertiary"
                ></ion-icon>
                <ion-toggle
                  label="Online časovi"
                  labelPlacement="start"
                  justify="space-between"
                  [(ngModel)]="online"
                ></ion-toggle>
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
                <ion-toggle
                  label="Uživo časovi"
                  labelPlacement="start"
                  justify="space-between"
                  [(ngModel)]="lokacija"
                ></ion-toggle>
              </ion-item>
            </div>

            <!-- Grupni časovi su sakriveni dok backend ne podrži grupne termine -->
          </ion-list>

          <div class="availability-card">
            <h4>Raspored dostupnosti</h4>
            <p class="availability-hint">
              Ako ne unesete termine, podrazumijeva se da ste slobodni cijeli
              dan. Primjer unosa termina: <strong>od 12 do 17</strong>.
            </p>
            <div class="day-block" *ngFor="let day of daysOfWeek">
              <div class="day-header">
                <strong>{{ day }}</strong>
                <ion-button
                  size="small"
                  fill="clear"
                  [disabled]="
                    getDaySlots(day).length >= 3 || wholeDayAvailable[day]
                  "
                  (click)="addSlot(day)"
                >
                  <ion-icon name="add-outline"></ion-icon>
                  Dodaj termin
                </ion-button>
              </div>
              <ion-item lines="none" class="whole-day-item">
                <ion-toggle
                  [checked]="wholeDayAvailable[day]"
                  (ionChange)="onWholeDayChange(day, $event)"
                  size="small"
                  color="success"
                >
                  <span class="whole-day-label">Slobodan cijeli dan</span>
                </ion-toggle>
              </ion-item>
              <ng-container *ngIf="!wholeDayAvailable[day]">
                <div
                  class="slot-row"
                  *ngFor="let slot of getDaySlots(day); let i = index"
                >
                  <ion-item class="form-item time-item">
                    <ion-input
                      label="Od"
                      labelPlacement="stacked"
                      type="time"
                      lang="hr"
                      [(ngModel)]="slot.od"
                      placeholder="12:00"
                    ></ion-input>
                  </ion-item>
                  <ion-item class="form-item time-item">
                    <ion-input
                      label="Do"
                      labelPlacement="stacked"
                      type="time"
                      lang="hr"
                      [(ngModel)]="slot.do"
                      placeholder="17:00"
                    ></ion-input>
                  </ion-item>
                  <ion-button
                    size="small"
                    fill="clear"
                    color="danger"
                    (click)="removeSlot(day, i)"
                  >
                    <ion-icon name="trash-outline"></ion-icon>
                  </ion-button>
                </div>
                <div class="slot-empty" *ngIf="getDaySlots(day).length === 0">
                  Nema termina. Klikni
                  <ion-icon name="add-outline"></ion-icon> da dodaš (max 3).
                </div>
              </ng-container>
            </div>
          </div>

          <ion-button
            expand="block"
            shape="round"
            (click)="saveProfile()"
            [disabled]="saving"
            class="save-btn"
          >
            <ion-spinner
              *ngIf="saving"
              name="crescent"
              slot="start"
            ></ion-spinner>
            {{ saving ? 'Čuvanje...' : 'Sačuvaj promjene' }}
          </ion-button>
        </div>

        <div class="toggle-row email-novosti" *ngIf="emailNovosti !== null">
          <ion-item lines="none">
            <ion-icon name="mail-outline" slot="start" color="primary"></ion-icon>
            <ion-toggle
              labelPlacement="start"
              justify="space-between"
              [checked]="emailNovosti"
              (ionChange)="promijeniEmailNovosti($event)"
              >Email sa novostima</ion-toggle
            >
          </ion-item>
          <ion-text class="info-note">
            Povremene vijesti o novim funkcijama. Emailovi o rezervacijama i
            terminima stižu i kad je ovo isključeno.
          </ion-text>
        </div>

        <div class="danger-zone">
          <ion-button
            expand="block"
            fill="outline"
            color="primary"
            shape="round"
            (click)="goBackToProfile()"
          >
            <ion-icon name="arrow-back-outline" slot="start"></ion-icon>
            Nazad na profil
          </ion-button>
          <ion-button
            expand="block"
            fill="outline"
            color="danger"
            shape="round"
            (click)="confirmDeleteAccount()"
            class="delete-account-btn"
          >
            <ion-icon name="trash-outline" slot="start"></ion-icon>
            Obriši profil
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
        --background: #fff;
      }
      .profile-container {
        max-width: 500px;
        margin: 0 auto;
      }
      .avatar-section {
        text-align: center;
        margin-bottom: 20px;
        h2 {
          font-size: 1.3rem;
          font-weight: 700;
          color: #1f2937;
          margin: 10px 0 6px;
        }
      }
      .avatar-circle {
        width: 80px;
        height: 80px;
        border-radius: 50%;
        margin: 0 auto;
        background: linear-gradient(135deg, #0ea5e9, #0284c7);
        display: flex;
        align-items: center;
        justify-content: center;
        ion-icon {
          font-size: 40px;
          color: white;
        }
      }
      .form-card {
        background: white;
        border-radius: 20px;
        padding: 20px;
        box-shadow: 0 2px 16px rgba(0, 0, 0, 0.06);
        border: 1px solid #f0f0f0;
        margin-bottom: 16px;
        h3 {
          font-size: 1rem;
          font-weight: 700;
          color: #1f2937;
          margin: 0 0 12px;
        }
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
      }
      .email-novosti {
        margin: 8px 0 20px;
        ion-item,
        ion-toggle {
          width: 100%;
        }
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
      .save-btn {
        --border-radius: 14px;
        margin-top: 12px;
        font-weight: 600;
        height: 50px;
      }
      .danger-zone {
        padding: 0 0 40px;
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .delete-account-btn {
        margin-top: 4px;
      }
      .availability-card {
        margin-top: 12px;
        padding: 12px;
        background: #f8fafc;
        border-radius: 12px;
        border: 1px dashed #e5e7eb;
      }
      .availability-hint {
        font-size: 0.78rem;
        color: #94a3b8;
        margin: 0 0 12px;
      }
      .day-block {
        margin-bottom: 10px;
      }
      .day-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 6px;
      }
      .slot-row {
        display: grid;
        grid-template-columns: 1fr 1fr auto;
        gap: 8px;
        align-items: end;
        margin-bottom: 8px;
      }
      .time-item {
        margin-bottom: 0;
        --highlight-color-focused: #0284c7;
        --border-color: #d1d5db;
        --border-width: 1.5px;
        --border-style: solid;
      }
      .time-item ion-input::part(native) {
        accent-color: #0284c7;
        font-size: 0.88rem;
        font-weight: 500;
        color: #1f2937;
      }
      .slot-empty {
        font-size: 0.78rem;
        color: #94a3b8;
        display: flex;
        align-items: center;
        gap: 6px;
      }
      .whole-day-item {
        --background: transparent;
        --padding-start: 0;
        --min-height: 34px;
        margin-bottom: 6px;
      }
      .whole-day-label {
        font-size: 0.82rem;
        color: #374151;
      }
    `,
  ],
})
export class ProfileEditComponent implements OnInit {
  ime = '';
  prezime = '';
  email = '';
  telefon = '';
  grad = '';
  dioGrada = '';
  saving = false;
  gradovi = GRADOVI;
  naseljaByGrad = NASELJA_BY_GRAD;
  predmetiOpcije = PREDMETI;
  instrumentiOpcije = INSTRUMENTI;
  pripremeOpcije = PRIPREME;
  predmeti: string[] = [];
  instrumenti: string[] = [];
  nivoi: NivoObrazovanja[] = [];
  priprema: VrstaPripreme[] = [];
  opis = '';
  cijenePoNivou: Partial<Record<NivoObrazovanja, number>> = {};
  iskustvo = 0;
  online = true;
  lokacija = true;
  grupniCasovi = false;
  daysOfWeek = [
    'Ponedeljak',
    'Utorak',
    'Srijeda',
    'Četvrtak',
    'Petak',
    'Subota',
    'Nedjelja',
  ];
  availability: Record<string, { od: string; do: string }[]> = {};
  wholeDayAvailable: Record<string, boolean> = {};
  private unique<T>(items: T[]): T[] {
    return Array.from(new Set(items));
  }

  constructor(
    public auth: AuthService,
    private router: Router,
    private navCtrl: NavController,
    private toastCtrl: ToastController,
    private alertCtrl: AlertController,
    private seo: SeoService,
    private dataService: DataService,
    private obavjestenja: ObavjestenjaService,
  ) {}

  /** null dok se ne učita (tada se prekidač ne prikazuje) */
  emailNovosti: boolean | null = null;

  promijeniEmailNovosti(event: Event) {
    const prima = (event as CustomEvent<{ checked: boolean }>).detail.checked;
    const prije = this.emailNovosti;
    this.emailNovosti = prima;
    this.obavjestenja.setEmailNovosti(prima).subscribe({
      error: async () => {
        this.emailNovosti = prije;
        const toast = await this.toastCtrl.create({
          message: 'Podešavanje nije sačuvano. Provjerite internet konekciju.',
          duration: 2500,
          color: 'danger',
        });
        toast.present();
      },
    });
  }

  ngOnInit() {
    this.obavjestenja.getEmailNovosti().subscribe({
      next: (prima) => (this.emailNovosti = prima),
      error: () => (this.emailNovosti = null),
    });
    this.seo.setPage({
      title: 'Moj profil',
      description:
        'Uredite vaš profil na platformi Privatni Časovi u Crnoj Gori.',
      noindex: true,
    });
    this.daysOfWeek.forEach((day) => {
      this.availability[day] = [];
      this.wholeDayAvailable[day] = true;
    });
    if (this.auth.currentUser) {
      this.ime = this.auth.currentUser.ime;
      this.prezime = this.auth.currentUser.prezime;
      this.email = this.auth.currentUser.email;
      this.telefon = this.auth.currentUser.telefon || '';
      this.grad = this.auth.currentUser.grad || '';
      this.dioGrada = this.auth.currentUser.dioGrada || '';

      if (this.auth.isNastavnik) {
        const n = this.auth.currentUser as Nastavnik;
        this.predmeti = this.unique(n.predmeti || []);
        this.instrumenti = this.unique(n.instrumenti || []);
        this.nivoi = this.unique(n.nivoi || []);
        this.priprema = this.unique(n.priprema || []);
        this.opis = n.opis || '';
        this.cijenePoNivou = { ...(n.cijenaPoNivou || {}) };
        this.iskustvo = n.iskustvo || 0;
        this.online = !!n.online;
        this.lokacija = !!n.lokacija;
        this.grupniCasovi = !!n.grupniCasovi;
        this.mapAvailability(n.dostupnost || []);
        this.onPredmetiChange();
      }
    }
  }

  async saveProfile() {
    const greska = this.validiraj();
    if (greska) {
      const toast = await this.toastCtrl.create({
        message: greska,
        duration: 3000,
        color: 'warning',
        icon: 'alert-circle',
      });
      toast.present();
      return;
    }
    this.saving = true;
    const dostupnosti = this.flattenAvailability();
    const updates = {
      ime: this.ime,
      prezime: this.prezime,
      telefon: this.telefon,
      grad: this.grad,
      dioGrada: this.dioGrada,
      ...(this.auth.isNastavnik
        ? {
            predmeti: this.unique(this.predmeti),
            instrumenti: this.unique(this.instrumenti),
            nivoi: this.imaPredmetIliInstrument ? this.unique(this.nivoi) : [],
            priprema: this.unique(this.priprema),
            opis: this.opis,
            cijenaPoSatu: this.computeCijenaPoSatu(),
            cijenaPoNivou: this.aktivneCijene(),
            iskustvo: this.iskustvo,
            online: this.online,
            lokacija: this.lokacija,
            dostupnost: dostupnosti,
          }
        : {}),
    };
    this.auth.updateProfile(updates).subscribe({
      next: async () => {
        this.dataService.invalidateNastavniciCache();
        this.saving = false;
        const toast = await this.toastCtrl.create({
          message: 'Profil uspješno ažuriran!',
          duration: 2000,
          color: 'success',
          icon: 'checkmark-circle',
        });
        toast.present();
      },
      error: async (err) => {
        this.saving = false;
        const toast = await this.toastCtrl.create({
          // Npr. "Opis može imati najviše 5000 karaktera." sa servera
          message: porukaGreske(err, 'Greška pri čuvanju profila. Pokušajte ponovo.'),
          duration: 3000,
          color: 'danger',
          icon: 'alert-circle',
        });
        toast.present();
      },
    });
  }

  goBackToProfile() {
    this.router.navigate(['/dashboard']);
  }

  async confirmDeleteAccount() {
    const alert = await this.alertCtrl.create({
      header: 'Obriši profil',
      message:
        'Da li ste sigurni da želite da obrišete svoj profil? Ova radnja je NEPOVRATNA — svi vaši podaci, rezervacije i poruke će biti trajno obrisani.',
      buttons: [
        {
          text: 'Otkaži',
          role: 'cancel',
        },
        {
          text: 'Obriši profil',
          role: 'destructive',
          cssClass: 'alert-delete-button',
          handler: () => {
            this.auth.deleteAccount().subscribe({
              next: () => {
                // navigateRoot briše stek stranica (vidi AppComponent.logout)
                this.navCtrl.navigateRoot('/');
              },
              error: async () => {
                const toast = await this.toastCtrl.create({
                  message: 'Greška pri brisanju profila. Pokušajte ponovo.',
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

  private get imaPredmetIliInstrument(): boolean {
    return this.predmeti.length > 0 || this.instrumenti.length > 0;
  }

  /** Cijene (> 0) samo za trenutno izabrane nivoe — odznačeni nivo ne smije uticati na cijenu. */
  private aktivneCijene(): Partial<Record<NivoObrazovanja, number>> {
    const rezultat: Partial<Record<NivoObrazovanja, number>> = {};
    for (const nivo of this.nivoi) {
      const v = Number(this.cijenePoNivou[nivo]);
      if (Number.isFinite(v) && v > 0) rezultat[nivo] = v;
    }
    return rezultat;
  }

  /** Vraća poruku o grešci ili null ako je forma ispravna. */
  private validiraj(): string | null {
    if (!this.ime.trim() || !this.prezime.trim()) return 'Unesite ime i prezime';
    if (!this.auth.isNastavnik) return null;
    if (!this.imaPredmetIliInstrument)
      return 'Izaberite bar jedan predmet ili instrument';
    if (this.nivoi.length === 0) return 'Izaberite bar jedan nivo obrazovanja';
    if (Object.keys(this.aktivneCijene()).length === 0)
      return 'Unesite cijenu časa za bar jedan izabrani nivo obrazovanja';
    if (!this.online && !this.lokacija)
      return 'Izaberite online ili uživo časove';
    if (this.iskustvo == null || this.iskustvo < 0 || this.iskustvo > 80)
      return 'Godine iskustva moraju biti između 0 i 80';
    for (const day of this.daysOfWeek) {
      if (this.wholeDayAvailable[day]) continue;
      for (const slot of this.availability[day] || []) {
        if (slot.od && slot.do && slot.od >= slot.do)
          return `${day}: termin mora da se završi poslije početka (${slot.od}–${slot.do})`;
      }
    }
    return null;
  }

  addSlot(day: string) {
    if (this.availability[day].length >= 3) return;
    this.availability[day].push({ od: '', do: '' });
  }

  removeSlot(day: string, index: number) {
    this.availability[day].splice(index, 1);
  }

  get naseljaOpcije(): string[] {
    if (!this.grad) return [];
    return this.naseljaByGrad[this.grad] || ['Centar'];
  }

  onGradChange() {
    if (this.dioGrada && !this.naseljaOpcije.includes(this.dioGrada)) {
      this.dioGrada = '';
    }
  }

  onPredmetiChange() {
    // Nivo (i cijena) treba i nastavnicima koji predaju samo instrument
    if (!this.imaPredmetIliInstrument) {
      this.nivoi = [];
      this.onNivoiChange();
    }
  }

  onNivoiChange() {
    const zadrzane: Partial<Record<NivoObrazovanja, number>> = {};
    for (const nivo of this.nivoi) {
      if (this.cijenePoNivou[nivo] != null) zadrzane[nivo] = this.cijenePoNivou[nivo];
    }
    this.cijenePoNivou = zadrzane;
  }

  private mapAvailability(items: Dostupnost[]) {
    this.daysOfWeek.forEach((day) => {
      this.availability[day] = [];
      this.wholeDayAvailable[day] = true;
    });
    items.forEach((d) => {
      if (!this.availability[d.dan]) this.availability[d.dan] = [];
      this.availability[d.dan].push({ od: d.od, do: d.do });
      this.wholeDayAvailable[d.dan] = false;
    });
  }

  onWholeDayChange(day: string, event: any) {
    this.wholeDayAvailable[day] = event.detail.checked;
  }

  private flattenAvailability(): Dostupnost[] {
    const result: Dostupnost[] = [];
    this.daysOfWeek.forEach((day) => {
      if (this.wholeDayAvailable[day]) return;
      (this.availability[day] || []).forEach((slot) => {
        if (!slot.od || !slot.do) return;
        result.push({ dan: day, od: slot.od, do: slot.do });
      });
    });
    return result;
  }

  getDaySlots(day: string) {
    return this.availability[day] || [];
  }
}
