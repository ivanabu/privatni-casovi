import { Injectable } from '@angular/core';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/**
 * Instalacija aplikacije na početni ekran.
 *  - Chrome / Edge / Android: preglednik šalje "beforeinstallprompt"; događaj čuvamo
 *    i na klik prikazujemo sistemski dijalog za instalaciju.
 *  - iPhone / iPad: Safari nema takav dijalog, pa prikazujemo uputstvo (Share → Dodaj na početni ekran).
 *    Na iOS-u push notifikacije rade samo u instaliranoj aplikaciji (iOS 16.4+).
 */
@Injectable({ providedIn: 'root' })
export class InstallService {
  private odlozeniPrompt: BeforeInstallPromptEvent | null = null;
  private instalirana = this.radiKaoInstalirana();
  readonly jeIos = this.prepoznajIos();
  prikaziIosUputstvo = false;

  constructor() {
    window.addEventListener('beforeinstallprompt', (e) => {
      // Bez ovoga Chrome sam prikazuje svoj mini-baner; mi nudimo dugme u aplikaciji
      e.preventDefault();
      this.odlozeniPrompt = e as BeforeInstallPromptEvent;
    });
    window.addEventListener('appinstalled', () => {
      this.instalirana = true;
      this.odlozeniPrompt = null;
    });
  }

  /** Da li prikazati dugme "Instaliraj aplikaciju". */
  get mozeSeInstalirati(): boolean {
    return !this.instalirana && (!!this.odlozeniPrompt || this.jeIos);
  }

  async instaliraj(): Promise<void> {
    if (this.odlozeniPrompt) {
      const prompt = this.odlozeniPrompt;
      this.odlozeniPrompt = null; // dijalog se može prikazati samo jednom po događaju
      await prompt.prompt();
      const { outcome } = await prompt.userChoice;
      if (outcome === 'accepted') this.instalirana = true;
      return;
    }
    if (this.jeIos) this.prikaziIosUputstvo = true;
  }

  private radiKaoInstalirana(): boolean {
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true
    );
  }

  private prepoznajIos(): boolean {
    const ua = navigator.userAgent;
    // iPadOS 13+ se predstavlja kao Mac, ali ima ekran na dodir
    return /iphone|ipad|ipod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  }
}
