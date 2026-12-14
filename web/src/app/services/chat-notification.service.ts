import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { SwPush } from '@angular/service-worker';
import { firstValueFrom, of } from 'rxjs';
import { catchError, take, timeout } from 'rxjs/operators';
import { API_BASE_URL } from '../config/api.config';

@Injectable({
  providedIn: 'root',
})
export class ChatNotificationService {
  private readonly apiUrl = API_BASE_URL;
  /** Odjava pretplate u toku (pri odjavi korisnika) — nova prijava je mora sačekati. */
  private odjavaUToku?: Promise<void>;

  constructor(
    private swPush: SwPush,
    private http: HttpClient,
  ) {}

  /**
   * Da li ima smisla ponuditi dugme "Uključi obavještenja": push je podržan,
   * a korisnik dozvolu još nije ni dao ni odbio.
   */
  get mozeTrazitiDozvolu(): boolean {
    return (
      this.swPush.isEnabled &&
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'default'
    );
  }

  async requestPermissionIfNeeded(): Promise<void> {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return;
    }

    if (Notification.permission === 'default') {
      await Notification.requestPermission();
    }
  }

  /**
   * Prijavljuje uređaj za push obavještenja.
   * Dozvolu tražimo samo kad je `requestPermission` true, tj. kao odgovor na klik korisnika
   * (Safari/iOS odbijaju zahtjev bez korisničke akcije, Chrome ga prikazuje kao "tihi").
   */
  async subscribeToWebPush(
    options: { requestPermission?: boolean } = {},
  ): Promise<void> {
    if (!this.swPush.isEnabled || !('Notification' in window)) {
      return;
    }

    if (Notification.permission !== 'granted') {
      if (!options.requestPermission || Notification.permission === 'denied') {
        return;
      }
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') return;
    }

    // Ako se prethodni korisnik upravo odjavio, njegova pretplata se još gasi; da je to gašenje
    // ne bi "ubilo" pretplatu koju sada pravimo za novog korisnika, prvo ga sačekamo
    // (ovo je poslije traženja dozvole, da Safari ne izgubi korisnički klik)
    if (this.odjavaUToku) await this.odjavaUToku;

    try {
      const rawPublicKey = await firstValueFrom(
        this.http.get(`${this.apiUrl}/push/public-key`, {
          responseType: 'text',
        }),
      );

      // Angular 17's SwPush calls atob() internally, which requires standard base64
      // (not base64url). Convert - → + and _ → / then add required padding.
      const base64Key = rawPublicKey
        .trim()
        .replace(/-/g, '+')
        .replace(/_/g, '/');
      const paddedKey = base64Key.padEnd(
        base64Key.length + ((4 - (base64Key.length % 4)) % 4),
        '=',
      );

      const subscription = await this.swPush.requestSubscription({
        serverPublicKey: paddedKey,
      });

      await firstValueFrom(
        this.http.post(`${this.apiUrl}/push/subscribe`, {
          endpoint: subscription.endpoint,
          p256dh: btoa(
            String.fromCharCode(
              ...new Uint8Array(subscription.getKey('p256dh')!),
            ),
          ),
          auth: btoa(
            String.fromCharCode(
              ...new Uint8Array(subscription.getKey('auth')!),
            ),
          ),
        }),
      );
    } catch (err) {
      console.error('Web Push subscription failed', err);
    }
  }

  /**
   * Odjava push obavještenja na ovom uređaju (pri odjavi korisnika).
   * `accessToken` se šalje eksplicitno jer je sesija u tom trenutku već obrisana;
   * bez tokena se pretplata gasi samo u browseru.
   */
  async unsubscribeFromWebPush(accessToken: string | null): Promise<void> {
    if (!this.swPush.isEnabled) return;
    const odjava = this.odjaviUredjaj(accessToken).catch(() => undefined);
    this.odjavaUToku = odjava;
    try {
      await odjava;
    } finally {
      if (this.odjavaUToku === odjava) this.odjavaUToku = undefined;
    }
  }

  private async odjaviUredjaj(accessToken: string | null): Promise<void> {
    // swPush.subscription se nikad ne završava — uzimamo samo trenutnu vrijednost
    const sub = await firstValueFrom(
      this.swPush.subscription.pipe(
        take(1),
        timeout(3000),
        catchError(() => of(null)),
      ),
    );
    if (!sub) return;

    if (accessToken) {
      try {
        await firstValueFrom(
          this.http.delete(`${this.apiUrl}/push/subscribe`, {
            body: { endpoint: sub.endpoint },
            headers: new HttpHeaders({
              Authorization: `Bearer ${accessToken}`,
            }),
          }),
        );
      } catch (err) {
        console.error('Web Push unsubscribe (server) failed', err);
      }
    }

    // U browseru gasimo pretplatu u svakom slučaju, da uređaj ne prima tuđa obavještenja
    try {
      await this.swPush.unsubscribe();
    } catch (err) {
      console.error('Web Push unsubscribe failed', err);
    }
  }

  async showIncomingMessage(body: string, kontaktId?: string): Promise<void> {
    if (
      typeof window === 'undefined' ||
      !('Notification' in window) ||
      Notification.permission !== 'granted' ||
      !('serviceWorker' in navigator)
    ) {
      return;
    }

    const registration = await navigator.serviceWorker.ready;
    await registration.showNotification('Nova poruka', {
      body,
      tag: kontaktId ? `chat-${kontaktId}` : 'chat-message',
      data: {
        url: kontaktId ? `/poruke/${kontaktId}` : '/poruke',
      },
    });
  }
}
