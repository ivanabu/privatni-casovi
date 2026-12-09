import { Component, Injectable, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule, ModalController } from '@ionic/angular';

export type UlogaUputstva = 'ucenik' | 'nastavnik';

@Component({
  selector: 'app-online-uputstvo',
  standalone: true,
  imports: [CommonModule, IonicModule],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-title>Online časovi</ion-title>
        <ion-buttons slot="end">
          <ion-button (click)="zatvori()">Zatvori</ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      <ol class="koraci" *ngIf="uloga === 'ucenik'; else nastavnik">
        <li>
          <strong>Izaberite „Online“</strong>
          <span
            >U prozoru „Zakaži čas“ izaberite <b>Online</b>, pa predmet, datum i
            vrijeme. Kod nastavnika koji drže samo online časove čas je uvijek
            online.</span
          >
        </li>
        <li>
          <strong>Nastavnik dodaje link</strong>
          <span
            >Kad nastavnik potvrdi čas, dodaje link za video poziv (Google Meet,
            Zoom, Teams…). Dobićete obavještenje i email.</span
          >
        </li>
        <li>
          <strong>Uđite u čas</strong>
          <span
            >U zakazano vrijeme otvorite <b>Termini</b> i kliknite
            <b>„Uđi u čas“</b>. Link se otvara u pregledaču ili u aplikaciji za
            video pozive.</span
          >
        </li>
      </ol>

      <ng-template #nastavnik>
        <ol class="koraci">
          <li>
            <strong>Napravite sastanak</strong>
            <span
              >Na <b>meet.google.com</b> napravite novi sastanak za kasnije, ili u
              Zoomu zakažite sastanak, i kopirajte link. Isti link možete
              koristiti za sve svoje časove.</span
            >
          </li>
          <li>
            <strong>Zalijepite link</strong>
            <span
              >U <b>Terminima</b>, kod online časa, zalijepite link u polje
              „Link za online čas“ i kliknite <b>Sačuvaj</b>. Učenik odmah dobija
              obavještenje i email.</span
            >
          </li>
          <li>
            <strong>Održite čas</strong>
            <span
              >U zakazano vrijeme kliknite <b>„Otvori čas“</b>. Ako link ni sat
              prije časa nije dodat, stići će vam podsjetnik.</span
            >
          </li>
        </ol>
      </ng-template>

      <p class="napomena">
        <ion-icon name="information-circle-outline"></ion-icon>
        <span *ngIf="uloga === 'ucenik'"
          >Prije časa provjerite kameru, mikrofon i internet. Ako link ne stigne
          na vrijeme, pošaljite poruku nastavniku.</span
        >
        <span *ngIf="uloga === 'nastavnik'"
          >Prihvataju se linkovi sa: Zoom, Google Meet, Microsoft Teams, Jitsi,
          Whereby, Webex i Skype.</span
        >
      </p>
    </ion-content>
  `,
  styles: [
    `
      .koraci {
        list-style: none;
        counter-reset: korak;
        margin: 4px 0 16px;
        padding: 0;
      }
      .koraci li {
        counter-increment: korak;
        position: relative;
        padding: 0 0 18px 44px;
        display: flex;
        flex-direction: column;
        gap: 4px;
        color: #374151;
        font-size: 0.92rem;
        line-height: 1.45;
      }
      .koraci li::before {
        content: counter(korak);
        position: absolute;
        left: 0;
        top: -2px;
        width: 30px;
        height: 30px;
        border-radius: 50%;
        background: #2563eb;
        color: #fff;
        font-weight: 700;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .koraci strong {
        color: #1e3a5f;
        font-size: 0.98rem;
      }
      .napomena {
        display: flex;
        gap: 8px;
        align-items: flex-start;
        margin: 0;
        padding: 10px 12px;
        border-radius: 12px;
        background: #eff6ff;
        color: #1e3a8a;
        font-size: 0.85rem;
        line-height: 1.4;
      }
      .napomena ion-icon {
        flex-shrink: 0;
        font-size: 18px;
        margin-top: 1px;
      }
    `,
  ],
})
export class OnlineUputstvoComponent {
  @Input() uloga: UlogaUputstva = 'ucenik';

  constructor(private modalCtrl: ModalController) {}

  zatvori() {
    this.modalCtrl.dismiss();
  }
}

/** Otvara kratko uputstvo „Kako funkcionišu online časovi?“ za učenika ili nastavnika. */
@Injectable({ providedIn: 'root' })
export class OnlineUputstvoService {
  constructor(private modalCtrl: ModalController) {}

  async otvori(uloga: UlogaUputstva): Promise<void> {
    const modal = await this.modalCtrl.create({
      component: OnlineUputstvoComponent,
      componentProps: { uloga },
    });
    await modal.present();
  }
}
