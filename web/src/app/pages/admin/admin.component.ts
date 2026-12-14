import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule, NavController } from '@ionic/angular';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { SeoService } from '../../services/seo.service';
import { API_BASE_URL } from '../../config/api.config';
import { AdminObavjestenjaComponent } from '../../components/admin-obavjestenja/admin-obavjestenja.component';

interface Aktivnost {
  tip: 'rezervacija' | 'recenzija' | 'poruka';
  datum: string;
  tekst: string;
  status: string;
}

interface OvajMjesec {
  rezervacije: number;
  noviUcenici: number;
  noviNastavnici: number;
  poruke: number;
  otkazano: number;
  zavrseno: number;
}

interface Ukupno {
  rezervacije: number;
  ucenici: number;
  nastavnici: number;
  recenzije: number;
}

interface GrafikonPoint {
  mjesec: string;
  rezervacije: number;
  noviUcenici: number;
}

interface Analitika {
  ovajMjesec: OvajMjesec;
  ukupno: Ukupno;
  grafikoni: GrafikonPoint[];
}

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [CommonModule, FormsModule, IonicModule, AdminObavjestenjaComponent],
  template: `
    <ion-header>
      <ion-toolbar color="dark">
        <ion-title>
          <ion-icon
            name="shield-checkmark-outline"
            style="margin-right:8px;vertical-align:middle"
          ></ion-icon>
          Admin Panel
        </ion-title>
        <ion-buttons slot="end">
          <ion-button (click)="logout()" fill="clear" color="light">
            <ion-icon name="log-out-outline" slot="start"></ion-icon>
            Odjava
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
      <ion-toolbar color="dark">
        <ion-segment
          [(ngModel)]="activeTab"
          color="light"
          (ionChange)="onTabChange()"
        >
          <ion-segment-button value="analitika">
            <ion-icon name="bar-chart-outline"></ion-icon>
            <ion-label>Analitika</ion-label>
          </ion-segment-button>
          <ion-segment-button value="aktivnosti">
            <ion-icon name="list-outline"></ion-icon>
            <ion-label>Aktivnosti</ion-label>
          </ion-segment-button>
          <ion-segment-button value="obavjestenja">
            <ion-icon name="megaphone-outline"></ion-icon>
            <ion-label>Obavještenja</ion-label>
          </ion-segment-button>
        </ion-segment>
      </ion-toolbar>
    </ion-header>

    <ion-content class="admin-content">
      <app-admin-obavjestenja
        *ngIf="activeTab === 'obavjestenja'"
      ></app-admin-obavjestenja>

      <!-- ANALITIKA TAB -->
      <div *ngIf="activeTab === 'analitika'">
        <div *ngIf="loadingAnalitika" class="loading-center">
          <ion-spinner name="crescent" color="primary"></ion-spinner>
          <p>Učitavanje statistike...</p>
        </div>

        <div *ngIf="!loadingAnalitika && analitika">
          <!-- Ovaj Mjesec Section -->
          <div class="section-title">
            <ion-icon name="calendar-outline"></ion-icon>
            Ovaj Mjesec
          </div>

          <div class="stats-grid">
            <div class="stat-card stat-blue">
              <div class="stat-icon">
                <ion-icon name="calendar-number-outline"></ion-icon>
              </div>
              <div class="stat-value">
                {{ analitika.ovajMjesec.rezervacije }}
              </div>
              <div class="stat-label">Rezervacije</div>
            </div>
            <div class="stat-card stat-green">
              <div class="stat-icon">
                <ion-icon name="person-add-outline"></ion-icon>
              </div>
              <div class="stat-value">
                {{ analitika.ovajMjesec.noviUcenici }}
              </div>
              <div class="stat-label">Novi učenici</div>
            </div>
            <div class="stat-card stat-teal">
              <div class="stat-icon">
                <ion-icon name="school-outline"></ion-icon>
              </div>
              <div class="stat-value">
                {{ analitika.ovajMjesec.noviNastavnici }}
              </div>
              <div class="stat-label">Novi nastavnici</div>
            </div>
            <div class="stat-card stat-purple">
              <div class="stat-icon">
                <ion-icon name="chatbubbles-outline"></ion-icon>
              </div>
              <div class="stat-value">{{ analitika.ovajMjesec.poruke }}</div>
              <div class="stat-label">Poruke</div>
            </div>
            <div class="stat-card stat-orange">
              <div class="stat-icon">
                <ion-icon name="checkmark-circle-outline"></ion-icon>
              </div>
              <div class="stat-value">{{ analitika.ovajMjesec.zavrseno }}</div>
              <div class="stat-label">Završeni časovi</div>
            </div>
            <div class="stat-card stat-red">
              <div class="stat-icon">
                <ion-icon name="close-circle-outline"></ion-icon>
              </div>
              <div class="stat-value">{{ analitika.ovajMjesec.otkazano }}</div>
              <div class="stat-label">Otkazani časovi</div>
            </div>
          </div>

          <!-- Ukupno Section -->
          <div class="section-title">
            <ion-icon name="stats-chart-outline"></ion-icon>
            Ukupno na platformi
          </div>

          <div class="stats-grid stats-grid-4">
            <div class="stat-card stat-blue-light">
              <div class="stat-icon">
                <ion-icon name="calendar-outline"></ion-icon>
              </div>
              <div class="stat-value">{{ analitika.ukupno.rezervacije }}</div>
              <div class="stat-label">Rezervacija</div>
            </div>
            <div class="stat-card stat-green-light">
              <div class="stat-icon">
                <ion-icon name="people-outline"></ion-icon>
              </div>
              <div class="stat-value">{{ analitika.ukupno.ucenici }}</div>
              <div class="stat-label">Učenika</div>
            </div>
            <div class="stat-card stat-teal-light">
              <div class="stat-icon">
                <ion-icon name="person-outline"></ion-icon>
              </div>
              <div class="stat-value">{{ analitika.ukupno.nastavnici }}</div>
              <div class="stat-label">Nastavnika</div>
            </div>
            <div class="stat-card stat-yellow-light">
              <div class="stat-icon">
                <ion-icon name="star-outline"></ion-icon>
              </div>
              <div class="stat-value">{{ analitika.ukupno.recenzije }}</div>
              <div class="stat-label">Recenzija</div>
            </div>
          </div>

          <!-- Bar Chart -->
          <div class="section-title">
            <ion-icon name="trending-up-outline"></ion-icon>
            Rezervacije - Posljednjih 6 Mjeseci
          </div>

          <ion-card class="chart-card">
            <ion-card-content>
              <div class="bar-chart" *ngIf="analitika.grafikoni.length > 0">
                <div class="bar-wrapper" *ngFor="let d of analitika.grafikoni">
                  <div class="bar-column">
                    <div class="bar-value">{{ d.rezervacije }}</div>
                    <div
                      class="bar"
                      [style.height.px]="getBarHeight(d.rezervacije)"
                    ></div>
                  </div>
                  <div class="bar-label">{{ d.mjesec }}</div>
                </div>
              </div>
            </ion-card-content>
          </ion-card>
        </div>
      </div>

      <!-- AKTIVNOSTI TAB -->
      <div *ngIf="activeTab === 'aktivnosti'">
        <div *ngIf="loadingAktivnosti" class="loading-center">
          <ion-spinner name="crescent" color="primary"></ion-spinner>
          <p>Učitavanje aktivnosti...</p>
        </div>

        <ion-list
          *ngIf="!loadingAktivnosti"
          lines="full"
          class="aktivnosti-list"
        >
          <ion-item *ngFor="let a of aktivnosti" class="aktivnost-item">
            <ion-icon
              slot="start"
              [name]="getIcon(a.tip)"
              [color]="getColor(a.tip)"
              class="aktivnost-icon"
            ></ion-icon>
            <ion-label>
              <p class="aktivnost-tekst">{{ a.tekst }}</p>
              <p class="aktivnost-meta">
                <ion-badge
                  *ngIf="a.status"
                  [color]="getStatusColor(a.status)"
                  class="status-badge"
                >
                  {{ getStatusLabel(a.status) }}
                </ion-badge>
                <span class="aktivnost-datum">{{
                  a.datum | date: 'dd.MM.yyyy HH:mm'
                }}</span>
              </p>
            </ion-label>
          </ion-item>

          <ion-item *ngIf="aktivnosti.length === 0">
            <ion-label class="no-data">Nema aktivnosti za prikaz.</ion-label>
          </ion-item>
        </ion-list>

        <div
          class="load-more"
          *ngIf="!loadingAktivnosti && aktivnosti.length > 0"
        >
          <ion-button
            fill="outline"
            expand="block"
            (click)="loadMoreAktivnosti()"
            [disabled]="loadingMore"
          >
            <ion-spinner
              *ngIf="loadingMore"
              name="crescent"
              slot="start"
            ></ion-spinner>
            Učitaj više
          </ion-button>
        </div>
      </div>
    </ion-content>
  `,
  styles: [
    `
      .admin-content {
        --background: #f5f5f5;
      }

      .loading-center {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        padding: 60px 20px;
        gap: 12px;
        color: var(--ion-color-medium);
      }

      .section-title {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 14px;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.5px;
        color: var(--ion-color-medium);
        padding: 20px 16px 8px;
      }

      .stats-grid {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 10px;
        padding: 0 12px 8px;
      }

      .stats-grid-4 {
        grid-template-columns: repeat(2, 1fr);
      }

      @media (min-width: 600px) {
        .stats-grid {
          grid-template-columns: repeat(3, 1fr);
        }
        .stats-grid-4 {
          grid-template-columns: repeat(4, 1fr);
        }
      }

      .stat-card {
        border-radius: 12px;
        padding: 14px 10px;
        text-align: center;
        box-shadow: 0 1px 4px rgba(0, 0, 0, 0.08);
      }

      .stat-icon {
        font-size: 22px;
        margin-bottom: 4px;
      }
      .stat-value {
        font-size: 26px;
        font-weight: 700;
        line-height: 1.1;
      }
      .stat-label {
        font-size: 11px;
        opacity: 0.8;
        margin-top: 3px;
      }

      .stat-blue {
        background: #e3f2fd;
        color: #1565c0;
      }
      .stat-green {
        background: #e8f5e9;
        color: #2e7d32;
      }
      .stat-teal {
        background: #e0f2f1;
        color: #00695c;
      }
      .stat-purple {
        background: #f3e5f5;
        color: #6a1b9a;
      }
      .stat-orange {
        background: #fff3e0;
        color: #e65100;
      }
      .stat-red {
        background: #ffebee;
        color: #c62828;
      }

      .stat-blue-light {
        background: #fff;
        border: 2px solid #1976d2;
        color: #1976d2;
      }
      .stat-green-light {
        background: #fff;
        border: 2px solid #388e3c;
        color: #388e3c;
      }
      .stat-teal-light {
        background: #fff;
        border: 2px solid #00796b;
        color: #00796b;
      }
      .stat-yellow-light {
        background: #fff;
        border: 2px solid #f57c00;
        color: #f57c00;
      }

      .chart-card {
        margin: 0 12px 16px;
        border-radius: 12px;
      }

      .bar-chart {
        display: flex;
        align-items: flex-end;
        justify-content: space-around;
        height: 140px;
        padding-top: 20px;
      }

      .bar-wrapper {
        display: flex;
        flex-direction: column;
        align-items: center;
        flex: 1;
      }

      .bar-column {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: flex-end;
        height: 120px;
      }

      .bar-value {
        font-size: 11px;
        font-weight: 600;
        color: #1976d2;
        margin-bottom: 3px;
      }

      .bar {
        width: 28px;
        background: linear-gradient(to top, #1976d2, #42a5f5);
        border-radius: 4px 4px 0 0;
        min-height: 4px;
        transition: height 0.3s ease;
      }

      .bar-label {
        font-size: 10px;
        color: var(--ion-color-medium);
        margin-top: 4px;
        text-align: center;
      }

      .aktivnosti-list {
        background: transparent;
      }

      .aktivnost-item {
        --background: #ffffff;
        --border-radius: 8px;
        margin: 6px 10px;
        border-radius: 8px;
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
      }

      .aktivnost-icon {
        font-size: 22px;
        margin-right: 4px;
      }

      .aktivnost-tekst {
        font-size: 14px;
        color: var(--ion-text-color);
        white-space: normal;
        line-height: 1.4;
      }

      .aktivnost-meta {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-top: 4px;
      }

      .status-badge {
        font-size: 10px;
      }

      .aktivnost-datum {
        font-size: 11px;
        color: var(--ion-color-medium);
      }

      .no-data {
        text-align: center;
        color: var(--ion-color-medium);
        padding: 40px 0;
      }

      .load-more {
        padding: 12px 16px 24px;
      }
    `,
  ],
})
export class AdminComponent implements OnInit {
  activeTab: 'analitika' | 'aktivnosti' | 'obavjestenja' = 'analitika';

  analitika: Analitika | null = null;
  loadingAnalitika = true;

  aktivnosti: Aktivnost[] = [];
  loadingAktivnosti = false;
  loadingMore = false;
  currentPage = 1;

  private maxBarValue = 1;

  constructor(
    private http: HttpClient,
    private auth: AuthService,
    private router: Router,
    private navCtrl: NavController,
    private seo: SeoService,
  ) {}

  ngOnInit() {
    this.seo.setPage({ title: 'Admin panel', noindex: true });
    this.loadAnalitika();
  }

  onTabChange() {
    if (this.activeTab === 'aktivnosti' && this.aktivnosti.length === 0) {
      this.loadAktivnosti();
    }
  }

  loadAnalitika() {
    this.loadingAnalitika = true;
    this.http.get<Analitika>(`${API_BASE_URL}/admin/analitika`).subscribe({
      next: (data) => {
        this.analitika = data;
        this.maxBarValue = Math.max(
          ...data.grafikoni.map((g) => g.rezervacije),
          1,
        );
        this.loadingAnalitika = false;
      },
      error: () => {
        this.loadingAnalitika = false;
      },
    });
  }

  loadAktivnosti() {
    this.loadingAktivnosti = true;
    this.currentPage = 1;
    this.http
      .get<Aktivnost[]>(`${API_BASE_URL}/admin/aktivnosti?page=1&pageSize=50`)
      .subscribe({
        next: (data) => {
          this.aktivnosti = data;
          this.loadingAktivnosti = false;
        },
        error: () => {
          this.loadingAktivnosti = false;
        },
      });
  }

  loadMoreAktivnosti() {
    this.loadingMore = true;
    this.currentPage++;
    this.http
      .get<
        Aktivnost[]
      >(`${API_BASE_URL}/admin/aktivnosti?page=${this.currentPage}&pageSize=50`)
      .subscribe({
        next: (data) => {
          this.aktivnosti = [...this.aktivnosti, ...data];
          this.loadingMore = false;
        },
        error: () => {
          this.loadingMore = false;
          // Stranica nije učitana: sljedeći klik je pokušava ponovo, ne preskače je
          this.currentPage--;
        },
      });
  }

  getBarHeight(value: number): number {
    return Math.max((value / this.maxBarValue) * 110, 4);
  }

  getIcon(tip: string): string {
    switch (tip) {
      case 'rezervacija':
        return 'calendar-outline';
      case 'recenzija':
        return 'star-outline';
      case 'poruka':
        return 'chatbubble-outline';
      default:
        return 'ellipse-outline';
    }
  }

  getColor(tip: string): string {
    switch (tip) {
      case 'rezervacija':
        return 'primary';
      case 'recenzija':
        return 'warning';
      case 'poruka':
        return 'success';
      default:
        return 'medium';
    }
  }

  getStatusColor(status: string): string {
    switch (status) {
      case 'potvrdjeno':
        return 'success';
      case 'zavrseno':
        return 'secondary';
      case 'otkazano':
        return 'danger';
      case 'na_cekanju':
        return 'warning';
      case 'istekao':
        return 'medium';
      default:
        return 'medium';
    }
  }

  getStatusLabel(status: string): string {
    switch (status) {
      case 'potvrdjeno':
        return 'Potvrđeno';
      case 'zavrseno':
        return 'Završeno';
      case 'otkazano':
        return 'Otkazano';
      case 'na_cekanju':
        return 'Na čekanju';
      case 'istekao':
        return 'Isteklo';
      default:
        return status;
    }
  }

  logout() {
    this.auth.logout();
    // navigateRoot briše stek stranica (vidi AppComponent.logout)
    this.navCtrl.navigateRoot('/login');
  }
}
