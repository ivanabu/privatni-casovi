import { Injectable, NgZone } from '@angular/core';
import {
  HubConnection,
  HubConnectionBuilder,
  HubConnectionState,
} from '@microsoft/signalr';
import { Subject } from 'rxjs';
import { API_BASE_URL } from '../config/api.config';
import { AuthService } from './auth.service';

export interface RealtimePoruka {
  id: number;
  posiljalacId: number;
  primalacId: number;
  tekst: string;
  datum: string;
  procitana: boolean;
}

export interface RealtimeProcitanaPoruka {
  messageId: number;
  readerId: number;
  contactId: number;
}

@Injectable({
  providedIn: 'root',
})
export class ChatRealtimeService {
  private connection?: HubConnection;
  private connectPromise?: Promise<void>;
  /** Korisnik je prijavljen i konekcija treba da postoji (false poslije disconnect/odjave). */
  private trebaKonekcija = false;
  private readonly hubUrl = `${API_BASE_URL.replace(/\/api\/?$/, '')}/hubs/poruke`;

  readonly messageReceived$ = new Subject<RealtimePoruka>();
  readonly messagesRead$ = new Subject<RealtimeProcitanaPoruka>();
  /** Veza je obnovljena: poruke stigle dok je bila prekinuta treba ponovo učitati. */
  readonly ponovoPovezan$ = new Subject<void>();

  constructor(
    private zone: NgZone,
    private auth: AuthService,
  ) {
    // Ako je konekcija pala (nema interneta, telefon je bio zaključan, istekao token...),
    // spajamo se ponovo kad se internet vrati ili kad se aplikacija ponovo otvori
    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => this.ponovoSpojiAkoTreba());
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') this.ponovoSpojiAkoTreba();
      });
    }
  }

  private ponovoSpojiAkoTreba() {
    if (
      !this.trebaKonekcija ||
      !this.connection ||
      this.connection.state !== HubConnectionState.Disconnected
    ) {
      return;
    }
    this.connect().catch(() => undefined);
  }

  connect(): Promise<void> {
    const token = localStorage.getItem('auth_token');
    if (!token) {
      return Promise.resolve();
    }
    this.trebaKonekcija = true;

    if (this.connection?.state === HubConnectionState.Connected) {
      return Promise.resolve();
    }

    if (this.connectPromise) {
      return this.connectPromise;
    }

    if (!this.connection) {
      this.connection = new HubConnectionBuilder()
        .withUrl(this.hubUrl, {
          // Token se osvježava ako je istekao (SignalR zahtjevi ne idu kroz HTTP interceptor),
          // i za prvo spajanje i za automatsko ponovno spajanje
          accessTokenFactory: () => this.auth.getFreshAccessToken(),
          withCredentials: false,
        })
        .withAutomaticReconnect()
        .build();

      this.connection.on('ReceiveMessage', (payload: RealtimePoruka) => {
        this.zone.run(() => this.messageReceived$.next(payload));
      });

      this.connection.on('MessagesRead', (payload: RealtimeProcitanaPoruka) => {
        this.zone.run(() => this.messagesRead$.next(payload));
      });

      this.connection.onclose(() => {
        this.connectPromise = undefined;
      });

      this.connection.onreconnected(() => {
        this.zone.run(() => this.ponovoPovezan$.next());
      });
    }

    this.connectPromise = this.connection.start().catch((error) => {
      this.connectPromise = undefined;
      throw error;
    });

    return this.connectPromise;
  }

  async disconnect(): Promise<void> {
    this.trebaKonekcija = false;
    this.connectPromise = undefined;
    if (!this.connection) {
      return;
    }

    if (this.connection.state !== HubConnectionState.Disconnected) {
      await this.connection.stop();
    }
  }
}
