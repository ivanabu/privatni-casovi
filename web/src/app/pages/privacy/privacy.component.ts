import { Component, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { SeoService } from '../../services/seo.service';

@Component({
  selector: 'app-privacy',
  standalone: true,
  imports: [RouterLink, IonicModule],
  template: `
    <ion-header class="ion-no-border">
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button defaultHref="/" text="Nazad"></ion-back-button>
        </ion-buttons>
        <ion-title>Politika privatnosti</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <div class="legal-container">
        <h1 class="legal-title">Politika privatnosti</h1>
        <p class="legal-updated">Poslednje ažuriranje: 11. decembar 2026.</p>

        <section class="legal-section">
          <p>
            Platforma <strong>Privatni Časovi</strong> poštuje privatnost svojih
            korisnika. Ova politika opisuje koje podatke prikupljamo, kako ih
            koristimo i kako ih štitimo.
          </p>
        </section>

        <section class="legal-section">
          <h2>1. Podaci koje prikupljamo</h2>
          <p><strong>Podaci koje korisnik unosi:</strong></p>
          <ul>
            <li>Ime i prezime</li>
            <li>E-mail adresa</li>
            <li>Broj telefona (opcionalno)</li>
            <li>Grad boravka</li>
            <li>Profilna fotografija (opcionalno)</li>
            <li>Za nastavnike: opis, cijena, predmeti, iskustvo, dostupnost</li>
          </ul>
          <p><strong>Podaci koji se automatski prikupljaju:</strong></p>
          <ul>
            <li>Datum i vrijeme registracije i prijava</li>
            <li>Poruke razmijenjene između korisnika putem platforme</li>
            <li>Rezervacije i istorija termina</li>
            <li>Recenzije i ocjene</li>
          </ul>
        </section>

        <section class="legal-section">
          <h2>2. Kako koristimo vaše podatke</h2>
          <p>Vaše podatke koristimo isključivo kako bismo:</p>
          <ul>
            <li>Omogućili funkcionisanje naloga i platforme</li>
            <li>Prikazali vaš profil drugim korisnicima platforme</li>
            <li>Slali obavještenja o terminima i porukama</li>
            <li>
              Mjerili posjećenost i poboljšali sajt pomoću Google Analyticsa
            </li>
          </ul>
          <p>
            Vaše podatke <strong>ne prodajemo</strong> i
            <strong>ne dijelimo</strong> s trećim licima radi direktnog marketinga.
          </p>
        </section>

        <section class="legal-section">
          <h2>3. Dijeljenje podataka</h2>
          <p>Vaši podaci mogu biti dostupni:</p>
          <ul>
            <li>
              <strong>Drugim korisnicima platforme</strong> — javni dio profila
              nastavnika (ime, grad, predmeti, cijena, opis, ocjena) vidljiv je
              svim posjetiocima. E-mail i telefon su vidljivi samo korisnicima s
              kojima ste u aktivnoj komunikaciji.
            </li>
            <li>
              <strong>Tehničkim provajderima</strong> — API i baza podataka
              smješteni su na infrastrukturi Hetznera, a web aplikacija se
              isporučuje preko Vercela.
            </li>
            <li>
              <strong>Googleu</strong> — Google Analytics prima podatke o
              posjetama radi izrade statistike korišćenja sajta.
            </li>
          </ul>
        </section>

        <section class="legal-section">
          <h2>4. Čuvanje podataka</h2>
          <p>
            Vaši podaci se čuvaju sve dok je vaš nalog aktivan. Nakon brisanja
            naloga, podaci se trajno uklanjaju iz naše baze u roku od 30 dana,
            osim ukoliko postoji zakonska obaveza dužeg čuvanja.
          </p>
        </section>

        <section class="legal-section">
          <h2>5. Vaša prava</h2>
          <p>Imate pravo da:</p>
          <ul>
            <li>Pristupite ličnim podacima koje čuvamo o vama</li>
            <li>Zahtijevate ispravku netačnih podataka</li>
            <li>Zahtijevate brisanje vašeg naloga i podataka</li>
            <li>Povučete saglasnost za obradu podataka</li>
          </ul>
          <p>
            Za ostvarivanje ovih prava kontaktirajte nas na:
            <a href="mailto:privatnicasovi.me@gmail.com" class="legal-link"
              >privatnicasovi.me&#64;gmail.com</a
            >
          </p>
        </section>

        <section class="legal-section">
          <h2>6. Kolačići (Cookies)</h2>
          <p>
            Platforma koristi lokalno skladište pregledača (localStorage) za
            čuvanje podataka o sesiji (token za prijavu).
          </p>
          <p>
            Koristimo Google Analytics, analitičku uslugu kompanije Google.
            Google Analytics koristi kolačiće za razlikovanje posjeta i
            prikuplja podatke kao što su posjećene stranice, interakcije sa
            sajtom i informacije o uređaju i pregledaču. Analitičkim kolačićima
            možete upravljati u postavkama pregledača. Više o obradi podataka
            pročitajte u
            <a href="https://policies.google.com/technologies/partner-sites?hl=sr"
               class="legal-link">Googleovim informacijama o partnerskim sajtovima</a>.
          </p>
        </section>

        <section class="legal-section">
          <h2>7. Sigurnost</h2>
          <p>
            Preduzimamo razumne tehničke i organizacione mjere za zaštitu vaših
            podataka: lozinke se čuvaju u hashovanom obliku, komunikacija se
            odvija putem HTTPS protokola, a pristup bazi je ograničen.
          </p>
        </section>

        <section class="legal-section">
          <h2>8. Djeca</h2>
          <p>
            Platforma nije namijenjena djeci mlađoj od 13 godina bez nadzora
            roditelja ili staratelja. Roditelji mogu kreirati nalog u ime
            djeteta i time preuzimaju odgovornost za korišćenje platforme.
          </p>
        </section>

        <section class="legal-section">
          <h2>9. Izmjena politike</h2>
          <p>
            Zadržavamo pravo izmjene ove politike i u tom slučaju ćemo vas
            obavijestiti putem e-pošte ili obavještenja na platformi. Datum
            poslednje izmjene nalazi se na vrhu stranice.
          </p>
        </section>

        <section class="legal-section">
          <h2>10. Kontakt</h2>
          <p>
            Za sva pitanja vezana za privatnost podataka, kontaktirajte nas na:
            <a href="mailto:privatnicasovi.me@gmail.com" class="legal-link"
              >privatnicasovi.me&#64;gmail.com</a
            >
          </p>
        </section>

        <div class="legal-footer-links">
          <a routerLink="/terms" class="legal-link">Uslovi korišćenja</a>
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
export class PrivacyComponent implements OnInit {
  constructor(private seo: SeoService) {}

  ngOnInit() {
    this.seo.setPage({
      title: 'Politika privatnosti',
      description:
        'Politika privatnosti platforme Privatni Časovi. Saznajte kako prikupljamo, koristimo i štitimo vaše podatke u Crnoj Gori.',
      url: 'https://www.privatnicasovi.me/politika-privatnosti',
    });
  }
}
