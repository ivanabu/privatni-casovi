import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AlertController, IonicModule, ToastController } from '@ionic/angular';
import {
  AdminObavjestenje,
  NovoObavjestenje,
  ObavjestenjaService,
  ObavjestenjePublika,
  Primaoci,
} from '../../services/obavjestenja.service';
import { porukaGreske } from '../../models/models';

const PUBLIKA_NAZIV: Record<ObavjestenjePublika, string> = {
  svi: 'svima',
  nastavnik: 'svim nastavnicima',
  ucenik: 'svim učenicima',
};

/** Tab "Obavještenja" u admin panelu: slanje obavještenja grupi korisnika i istorija slanja. */
@Component({
  selector: 'app-admin-obavjestenja',
  standalone: true,
  imports: [CommonModule, FormsModule, IonicModule],
  template: `
    <div class="ob-wrap">
      <div class="ob-card">
        <h3>Novo obavještenje</h3>

        <label class="ob-label">Kome šaljete</label>
        <ion-segment [(ngModel)]="forma.publika" (ionChange)="ucitajPrimaoce()">
          <ion-segment-button value="svi"><ion-label>Svima</ion-label></ion-segment-button>
          <ion-segment-button value="nastavnik"><ion-label>Nastavnicima</ion-label></ion-segment-button>
          <ion-segment-button value="ucenik"><ion-label>Učenicima</ion-label></ion-segment-button>
        </ion-segment>
        <p class="ob-hint" *ngIf="primaoci">
          {{ primaoci.ukupno }} korisnika · {{ primaoci.saPushom }} sa uključenim push obavještenjima ·
          {{ primaoci.saEmailom }} prima email novosti
        </p>

        <label class="ob-label" for="ob-naslov">Naslov *</label>
        <ion-input id="ob-naslov" [(ngModel)]="forma.naslov" [maxlength]="120" fill="outline"
          placeholder="npr. Nova funkcija: dijeljenje profila"></ion-input>

        <label class="ob-label" for="ob-sadrzaj">Sadržaj *</label>
        <ion-textarea id="ob-sadrzaj" [(ngModel)]="forma.sadrzaj" [maxlength]="2000" [autoGrow]="true"
          [rows]="5" fill="outline" placeholder="Tekst obavještenja"></ion-textarea>
        <p class="ob-hint">{{ forma.sadrzaj.length }}/2000</p>

        <label class="ob-label" for="ob-link">Link (nije obavezno)</label>
        <ion-input id="ob-link" [(ngModel)]="forma.link" fill="outline"
          placeholder="/nastavnici ili https://…"></ion-input>
        <p class="ob-hint">Putanja u aplikaciji (počinje sa /) ili spoljašnja adresa sa https://</p>

        <label class="ob-label" for="ob-link-tekst" *ngIf="forma.link">Tekst dugmeta</label>
        <ion-input id="ob-link-tekst" *ngIf="forma.link" [(ngModel)]="forma.linkTekst" [maxlength]="60"
          fill="outline" placeholder="Saznajte više"></ion-input>

        <label class="ob-label">Kanali</label>
        <ion-item lines="none" class="ob-check">
          <ion-checkbox [checked]="true" [disabled]="true" labelPlacement="end" justify="start">
            U aplikaciji (zvonce) — uvijek
          </ion-checkbox>
        </ion-item>
        <ion-item lines="none" class="ob-check">
          <ion-checkbox [(ngModel)]="forma.push" labelPlacement="end" justify="start">Push notifikacija</ion-checkbox>
        </ion-item>
        <ion-item lines="none" class="ob-check">
          <ion-checkbox [(ngModel)]="forma.email" labelPlacement="end" justify="start">Email</ion-checkbox>
        </ion-item>
        <p class="ob-upozorenje" *ngIf="forma.email && primaoci">
          Email ide preko Gmail naloga sa dnevnim limitom od ~500 poruka.
          <ng-container *ngIf="primaoci.saEmailom > primaoci.maxEmailova">
            Biće poslat prvim {{ primaoci.maxEmailova }} od {{ primaoci.saEmailom }} korisnika.
          </ng-container>
          Slanje traje oko {{ trajanjeEmaila }}.
        </p>

        <div class="ob-preview" *ngIf="forma.naslov || forma.sadrzaj">
          <span class="ob-preview__oznaka">Pregled</span>
          <strong>{{ forma.naslov || 'Naslov' }}</strong>
          <p>{{ forma.sadrzaj }}</p>
          <span class="ob-preview__dugme" *ngIf="forma.link">{{ forma.linkTekst || 'Saznajte više' }}</span>
        </div>

        <ion-button expand="block" shape="round" (click)="posalji()"
          [disabled]="salje || !forma.naslov.trim() || !forma.sadrzaj.trim()">
          <ion-icon name="send-outline" slot="start"></ion-icon>
          Pošalji {{ nazivPublike }}
        </ion-button>
      </div>

      <div class="ob-card">
        <div class="ob-istorija-header">
          <h3>Poslata obavještenja</h3>
          <ion-button fill="clear" size="small" (click)="ucitajIstoriju()">
            <ion-icon name="refresh-outline" slot="icon-only"></ion-icon>
          </ion-button>
        </div>
        <p class="ob-hint" *ngIf="!istorija.length">Još nema poslatih obavještenja.</p>
        <div class="ob-stavka" *ngFor="let o of istorija">
          <div class="ob-stavka__glava">
            <strong>{{ o.naslov }}</strong>
            <ion-button fill="clear" size="small" color="danger" (click)="obrisi(o)" aria-label="Obriši">
              <ion-icon name="trash-outline" slot="icon-only"></ion-icon>
            </ion-button>
          </div>
          <p class="ob-stavka__meta">
            {{ o.datum | date: 'dd.MM.yyyy. HH:mm' }} · {{ nazivZa(o.publika) }} · {{ o.brojPrimalaca }} korisnika
          </p>
          <p class="ob-stavka__meta">
            <span *ngIf="o.saljePush">Push: {{ o.pushPoslato }} · </span>
            <span *ngIf="o.saljeEmail">Email: {{ o.emailPoslato }} · </span>
            <span [class.ob-u-toku]="!o.slanjeZavrseno || o.prekinuto">{{
              o.prekinuto ? 'prekinuto (server restartovan)' : o.slanjeZavrseno ? 'završeno' : 'slanje u toku…'
            }}</span>
          </p>
        </div>
      </div>
    </div>
  `,
  styles: [
    `
      .ob-wrap { max-width: 760px; margin: 0 auto; padding: 16px; display: grid; gap: 16px; }
      .ob-card { background: #fff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 20px; }
      .ob-card h3 { margin: 0 0 12px; font-size: 1.1rem; font-weight: 700; }
      .ob-label { display: block; font-weight: 600; font-size: 0.85rem; color: #334155; margin: 14px 0 6px; }
      .ob-hint { font-size: 0.8rem; color: #64748b; margin: 6px 0 0; }
      .ob-check { --padding-start: 0; --min-height: 36px; }
      .ob-upozorenje { font-size: 0.8rem; color: #92400e; background: #fffbeb; border-radius: 10px; padding: 10px 12px; margin: 8px 0 0; }
      .ob-preview { margin: 16px 0; padding: 14px 16px; border-radius: 12px; background: #f8fafc; border-left: 4px solid var(--ion-color-primary); }
      .ob-preview__oznaka { display: block; font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.06em; color: #94a3b8; margin-bottom: 4px; }
      .ob-preview p { white-space: pre-line; margin: 6px 0 0; color: #475569; }
      .ob-preview__dugme { display: inline-block; margin-top: 10px; padding: 6px 14px; border-radius: 999px; background: var(--ion-color-primary); color: #fff; font-size: 0.85rem; font-weight: 600; }
      .ob-istorija-header { display: flex; align-items: center; justify-content: space-between; }
      .ob-stavka { border-top: 1px solid #f1f5f9; padding: 10px 0; }
      .ob-stavka__glava { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
      .ob-stavka__meta { margin: 2px 0 0; font-size: 0.8rem; color: #64748b; }
      .ob-u-toku { color: #b45309; font-weight: 600; }
    `,
  ],
})
export class AdminObavjestenjaComponent implements OnInit, OnDestroy {
  forma: Required<NovoObavjestenje> = this.praznaForma();
  primaoci: Primaoci | null = null;
  istorija: AdminObavjestenje[] = [];
  salje = false;
  private osvjezavanje: ReturnType<typeof setInterval> | null = null;

  constructor(
    private obavjestenja: ObavjestenjaService,
    private alertCtrl: AlertController,
    private toastCtrl: ToastController,
  ) {}

  ngOnInit() {
    this.ucitajPrimaoce();
    this.ucitajIstoriju();
  }

  ngOnDestroy() {
    if (this.osvjezavanje) clearInterval(this.osvjezavanje);
  }

  get nazivPublike(): string {
    return PUBLIKA_NAZIV[this.forma.publika];
  }

  nazivZa(p: ObavjestenjePublika): string {
    return PUBLIKA_NAZIV[p];
  }

  get trajanjeEmaila(): string {
    const broj = Math.min(this.primaoci?.saEmailom ?? 0, this.primaoci?.maxEmailova ?? 0);
    const minuta = Math.ceil((broj * 2) / 60); // ~1 s pauze + ~1 s slanja po emailu
    return minuta <= 1 ? 'minut' : `${minuta} min`;
  }

  ucitajPrimaoce() {
    this.obavjestenja.adminPrimaoci(this.forma.publika).subscribe({
      next: (p) => (this.primaoci = p),
      error: () => (this.primaoci = null),
    });
  }

  ucitajIstoriju() {
    this.obavjestenja.adminLista().subscribe((lista) => {
      this.istorija = lista;
      // Dok slanje traje, istorija se sama osvježava da se vidi napredak
      const uToku = lista.some((o) => !o.slanjeZavrseno);
      if (uToku && !this.osvjezavanje) {
        this.osvjezavanje = setInterval(() => this.ucitajIstoriju(), 5000);
      } else if (!uToku && this.osvjezavanje) {
        clearInterval(this.osvjezavanje);
        this.osvjezavanje = null;
      }
    });
  }

  async posalji() {
    const kanali = ['u aplikaciji', this.forma.push && 'push', this.forma.email && 'email']
      .filter(Boolean)
      .join(', ');
    const alert = await this.alertCtrl.create({
      header: 'Poslati obavještenje?',
      message: `„${this.forma.naslov.trim()}“ dobiće ${this.nazivPublike} (${this.primaoci?.ukupno ?? '?'} korisnika): ${kanali}. Poslato se ne može povući.`,
      buttons: [
        { text: 'Odustani', role: 'cancel' },
        { text: 'Pošalji', handler: () => this.potvrdiSlanje() },
      ],
    });
    await alert.present();
  }

  private potvrdiSlanje() {
    this.salje = true;
    const { link, linkTekst, ...ostalo } = this.forma;
    this.obavjestenja
      .adminPosalji({
        ...ostalo,
        naslov: ostalo.naslov.trim(),
        sadrzaj: ostalo.sadrzaj.trim(),
        link: link.trim() || undefined,
        linkTekst: link.trim() ? linkTekst.trim() || undefined : undefined,
      })
      .subscribe({
        next: async () => {
          this.salje = false;
          this.forma = this.praznaForma();
          this.ucitajPrimaoce();
          this.ucitajIstoriju();
          (await this.toastCtrl.create({ message: 'Obavještenje je poslato.', duration: 2500, color: 'success' })).present();
        },
        error: async (err) => {
          this.salje = false;
          (await this.toastCtrl.create({
            message: porukaGreske(err, 'Slanje nije uspjelo.'),
            duration: 3500,
            color: 'danger',
          })).present();
        },
      });
  }

  async obrisi(o: AdminObavjestenje) {
    const alert = await this.alertCtrl.create({
      header: 'Obrisati obavještenje?',
      message: 'Nestaće iz aplikacije svim korisnicima. Već poslati push i email ostaju kod primalaca.',
      buttons: [
        { text: 'Odustani', role: 'cancel' },
        {
          text: 'Obriši',
          role: 'destructive',
          handler: () => this.obavjestenja.adminObrisi(o.id).subscribe(() => this.ucitajIstoriju()),
        },
      ],
    });
    await alert.present();
  }

  private praznaForma(): Required<NovoObavjestenje> {
    return { naslov: '', sadrzaj: '', link: '', linkTekst: '', publika: 'svi', push: true, email: false };
  }
}
