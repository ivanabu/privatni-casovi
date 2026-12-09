import { Component, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { SeoService } from '../../services/seo.service';

@Component({
  selector: 'app-terms',
  standalone: true,
  imports: [RouterLink, IonicModule],
  template: `
    <ion-header class="ion-no-border">
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button defaultHref="/" text="Nazad"></ion-back-button>
        </ion-buttons>
        <ion-title>Uslovi korišćenja</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <div class="legal-container">
        <h1 class="legal-title">Uslovi korišćenja</h1>
        <p class="legal-updated">Poslednje ažuriranje: 11. mart 2026.</p>

        <section class="legal-section">
          <p>
            Dobro došli na <strong>Privatni Časovi</strong> — platformu za
            povezivanje nastavnika i učenika/roditelja u Crnoj Gori. Korišćenjem
            ove platforme prihvatate sledeće uslove. Molimo vas da ih pažljivo
            pročitate.
          </p>
        </section>

        <section class="legal-section">
          <h2>1. Prihvatanje uslova</h2>
          <p>
            Pristupom i korišćenjem platforme Privatni Časovi, potvrđujete da
            ste pročitali, razumjeli i prihvatili ove Uslove korišćenja. Ukoliko
            se ne slažete s njima, molimo vas da prestanete s korišćenjem
            platforme.
          </p>
        </section>

        <section class="legal-section">
          <h2>2. Opis usluge</h2>
          <p>
            Privatni Časovi je online platforma koja omogućava nastavnicima da
            kreiraju profile i nude privatne časove, a učenicima i roditeljima
            da pretražuju, rezervišu i ocjenjuju nastavnike. Platforma ne
            zapošljava nastavnike niti je posrednik u finansijskim transakcijama
            između nastavnika i učenika.
          </p>
        </section>

        <section class="legal-section">
          <h2>3. Nalozi korisnika</h2>
          <p>Korisnici su odgovorni za:</p>
          <ul>
            <li>Tačnost podataka unesenih pri registraciji</li>
            <li>Čuvanje povjerljivosti pristupnih podataka</li>
            <li>Sve aktivnosti koje se odvijaju pod njihovim nalogom</li>
          </ul>
          <p>
            Zadržavamo pravo da ukinemo ili privremeno onemogućimo nalog koji
            krši ove uslove ili koji se koristio na neprikladan način.
          </p>
        </section>

        <section class="legal-section">
          <h2>4. Odgovornost nastavnika</h2>
          <p>Nastavnici koji kreiraju profil na platformi potvrđuju da:</p>
          <ul>
            <li>Sve informacije u profilu su tačne i ažurne</li>
            <li>Imaju odgovarajuće kvalifikacije za predmete koje nude</li>
            <li>Neće koristiti platformu za nedozvoljene aktivnosti</li>
          </ul>
        </section>

        <section class="legal-section">
          <h2>5. Zabranjen sadržaj</h2>
          <p>Korisnicima je zabranjeno:</p>
          <ul>
            <li>Postavljanje lažnih, netačnih ili obmanjujućih informacija</li>
            <li>Uznemiravanje, vrijeđanje ili prijetnje drugim korisnicima</li>
            <li>Dijeljenje privatnih podataka trećih lica bez saglasnosti</li>
            <li>
              Pokušaj neovlašćenog pristupa sistemu ili nalozima drugih
              korisnika
            </li>
            <li>
              Korišćenje platforme u svrhe spama ili reklamiranja nesrodnih
              usluga
            </li>
          </ul>
        </section>

        <section class="legal-section">
          <h2>6. Recenzije i ocjene</h2>
          <p>
            Korisnici mogu ostavljati recenzije isključivo za nastavnike s
            kojima su imali zvaničan termin putem platforme. Recenzije moraju
            biti objektivne i zasnovane na stvarnom iskustvu. Platforma zadržava
            pravo uklanjanja recenzija koje su uvredljive, lažne ili na drugi
            način narušavaju ove uslove.
          </p>
        </section>

        <section class="legal-section">
          <h2>7. Ograničenje odgovornosti</h2>
          <p>
            Platforma Privatni Časovi ne garantuje kvalitet, pouzdanost ili
            dostupnost nastavnika. Svi dogovori o nastavi, cijenama i terminima
            su isključivo između nastavnika i učenika/roditelja. Platforma ne
            snosi odgovornost za štetu nastalu korišćenjem usluge.
          </p>
        </section>

        <section class="legal-section">
          <h2>8. Izmjena uslova</h2>
          <p>
            Zadržavamo pravo izmjene ovih uslova u bilo kom trenutku. O
            značajnim promjenama korisnici će biti obaviješteni putem e-pošte
            ili obavještenja na platformi. Nastavak korišćenja platforme nakon
            izmjene uslova smatra se prihvatanjem novih uslova.
          </p>
        </section>

        <section class="legal-section">
          <h2>9. Mjerodavno pravo</h2>
          <p>
            Ovi uslovi podliježu zakonu Crne Gore. Svi sporovi koji proisteknu
            iz korišćenja platforme rješavaće se pred Osnovnim sudom u
            Podgorici.
          </p>
        </section>

        <section class="legal-section">
          <h2>10. Kontakt</h2>
          <p>
            Za sva pitanja u vezi s uslovima korišćenja možete nas kontaktirati
            na:
            <a href="mailto:privatnicasovi.me@gmail.com" class="legal-link"
              >privatnicasovi.me&#64;gmail.com</a
            >
          </p>
        </section>

        <div class="legal-footer-links">
          <a routerLink="/privacy" class="legal-link">Politika privatnosti</a>
          <span class="sep">·</span>
          <a routerLink="/" class="legal-link">Početna stranica</a>
        </div>
      </div>
    </ion-content>
  `,
  styles: [
    `
      .legal-container {
        max-width: 720px;
        margin: 0 auto;
        padding: 8px 0 40px;
      }
      .legal-title {
        font-size: 1.6rem;
        font-weight: 700;
        color: #1f2937;
        margin: 0 0 4px;
      }
      .legal-updated {
        font-size: 0.8rem;
        color: #9ca3af;
        margin: 0 0 28px;
      }
      .legal-section {
        margin-bottom: 24px;
      }
      .legal-section h2 {
        font-size: 1.05rem;
        font-weight: 700;
        color: var(--ion-color-primary);
        margin: 0 0 8px;
      }
      .legal-section p,
      .legal-section li {
        font-size: 0.93rem;
        color: #374151;
        line-height: 1.65;
        margin: 0 0 6px;
      }
      .legal-section ul {
        padding-left: 20px;
        margin: 6px 0;
      }
      .legal-link {
        color: var(--ion-color-primary);
        text-decoration: none;
      }
      .legal-link:hover {
        text-decoration: underline;
      }
      .legal-footer-links {
        display: flex;
        align-items: center;
        gap: 10px;
        padding-top: 24px;
        border-top: 1px solid #e5e7eb;
        font-size: 0.85rem;
      }
      .sep {
        color: #d1d5db;
      }
    `,
  ],
})
export class TermsComponent implements OnInit {
  constructor(private seo: SeoService) {}

  ngOnInit() {
    this.seo.setPage({
      title: 'Uslovi korišćenja',
      description:
        'Uslovi korišćenja platforme Privatni Časovi u Crnoj Gori. Pročitajte pravila i uslove korišćenja naše platforme.',
      url: 'https://www.privatnicasovi.me/uslovi-koristenja',
    });
  }
}
