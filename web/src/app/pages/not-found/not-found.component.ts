import { Component, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { SeoService } from '../../services/seo.service';

@Component({
  selector: 'app-not-found',
  standalone: true,
  imports: [RouterLink, IonicModule],
  template: `
    <ion-content class="ion-padding">
      <div class="not-found">
        <h1>Stranica nije pronađena</h1>
        <p>Adresa koju ste otvorili ne postoji ili je uklonjena.</p>
        <div class="actions">
          <ion-button routerLink="/nastavnici">Pogledaj nastavnike</ion-button>
          <ion-button routerLink="/" fill="outline">Početna</ion-button>
        </div>
      </div>
    </ion-content>
  `,
  styles: [
    `
      .not-found {
        max-width: 480px;
        margin: 80px auto 0;
        text-align: center;
      }
      .not-found h1 {
        font-size: 1.6rem;
        font-weight: 700;
        margin-bottom: 8px;
      }
      .not-found p {
        color: var(--ion-color-medium);
        margin-bottom: 24px;
      }
      .actions {
        display: flex;
        gap: 8px;
        justify-content: center;
        flex-wrap: wrap;
      }
    `,
  ],
})
export class NotFoundComponent implements OnInit {
  constructor(private seo: SeoService) {}

  ngOnInit() {
    // Nepostojeće adrese ne smiju u indeks kao kopije početne (soft 404)
    this.seo.setPage({
      title: 'Stranica nije pronađena',
      noindex: true,
    });
  }
}
