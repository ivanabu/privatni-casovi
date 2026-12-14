import {
  Component,
  OnInit,
  OnDestroy,
  ViewChild,
  ElementRef,
  AfterViewChecked,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { IonicModule, ToastController } from '@ionic/angular';
import { Subject, takeUntil } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { ChatNotificationService } from '../../services/chat-notification.service';
import {
  ChatRealtimeService,
  RealtimePoruka,
} from '../../services/chat-realtime.service';
import { DataService } from '../../services/data.service';
import {
  Poruka,
  Konverzacija,
  jeGreskaMreze,
  porukaGreske,
} from '../../models/models';
import { PorukeOutboxService } from '../../services/poruke-outbox.service';
import { SeoService } from '../../services/seo.service';

@Component({
  selector: 'app-chat',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, IonicModule],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button
            [defaultHref]="kontaktId ? '/poruke' : '/dashboard'"
            text="Nazad"
          ></ion-back-button>
        </ion-buttons>
        <ion-title>{{ kontaktId ? chatName : 'Poruke' }}</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content>
      <!-- CONVERSATIONS LIST -->
      <div *ngIf="!kontaktId" class="conversations-list">
        <div *ngIf="konverzacije.length === 0" class="empty-state">
          <ion-icon name="chatbubbles-outline"></ion-icon>
          <h3>Nema poruka</h3>
          <p>Pošaljite poruku nekom nastavniku da započnete konverzaciju</p>
          <ion-button routerLink="/nastavnici" shape="round" fill="outline">
            Pronađi nastavnika
          </ion-button>
        </div>

        <div
          class="conv-card"
          *ngFor="let c of konverzacije"
          [routerLink]="[
            '/poruke',
            c.ucesnici[1] === auth.currentUser?.id
              ? c.ucesnici[0]
              : c.ucesnici[1],
          ]"
        >
          <div class="conv-avatar">{{ c.imeKontakta[0] }}</div>
          <div class="conv-info">
            <div class="conv-top">
              <span class="conv-name">{{ c.imeKontakta }}</span>
              <span class="conv-time">{{
                c.zadnjaPoruka.datum
                  | date: (jeDanas(c.zadnjaPoruka.datum) ? 'HH:mm' : 'dd.MM.')
              }}</span>
            </div>
            <div class="conv-bottom">
              <span class="conv-preview"
                >{{ c.zadnjaPoruka.tekst | slice: 0 : 60
                }}{{ c.zadnjaPoruka.tekst.length > 60 ? '...' : '' }}</span
              >
              <ion-badge
                color="primary"
                *ngIf="c.neprocitane > 0"
                class="unread-badge"
                >{{ c.neprocitane }}</ion-badge
              >
            </div>
          </div>
        </div>
      </div>

      <!-- CHAT VIEW -->
      <div *ngIf="kontaktId" class="chat-view">
        <div class="messages-container" #messagesContainer>
          <div
            *ngFor="let p of poruke"
            class="message-wrapper"
            [class.sent]="isSentMessage(p)"
            [class.received]="!isSentMessage(p)"
          >
            <div class="message-bubble">
              <p>{{ p.tekst }}</p>
              <span class="msg-meta">
                <span class="msg-time">{{ p.datum | date: 'HH:mm' }}</span>
                <span
                  *ngIf="isSentMessage(p)"
                  class="msg-status"
                  [title]="
                    p.naCekanju
                      ? 'Čeka internet konekciju'
                      : p.procitana
                        ? 'Pročitano'
                        : 'Dostavljeno'
                  "
                >
                  <ion-icon
                    *ngIf="p.naCekanju"
                    name="time-outline"
                  ></ion-icon>
                  <ion-icon
                    *ngIf="!p.naCekanju && p.procitana"
                    name="checkmark-done-outline"
                    class="read"
                  ></ion-icon>
                  <ion-icon
                    *ngIf="!p.naCekanju && !p.procitana"
                    name="checkmark-outline"
                  ></ion-icon>
                </span>
              </span>
            </div>
          </div>
          <div *ngIf="poruke.length === 0" class="chat-empty">
            <ion-icon name="chatbubble-ellipses-outline"></ion-icon>
            <p>Započnite konverzaciju</p>
          </div>
        </div>
      </div>
    </ion-content>

    <!-- MESSAGE INPUT -->
    <ion-footer *ngIf="kontaktId" class="chat-footer">
      <div class="input-bar">
        <ion-input
          [(ngModel)]="newMessage"
          placeholder="Napišite poruku..."
          [maxlength]="5000"
          (keyup.enter)="sendMessage()"
          class="msg-input"
        ></ion-input>
        <ion-button
          fill="clear"
          (click)="sendMessage()"
          [disabled]="!newMessage.trim()"
          class="send-btn"
        >
          <ion-icon name="send" color="primary"></ion-icon>
        </ion-button>
      </div>
    </ion-footer>
  `,
  styles: [
    `
      ion-toolbar {
        --background: #fff;
      }

      .conversations-list {
        padding: 30px 12px;
        max-width: var(--app-max-width);
        margin: 0 auto;
      }
      .conv-card {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 14px;
        background: white;
        border-radius: 14px;
        margin-bottom: 8px;
        border: 1px solid #f0f0f0;
        cursor: pointer;
        transition: background 0.15s;
        &:active {
          background: #f8fafc;
        }
      }
      .conv-avatar {
        width: 48px;
        height: 48px;
        border-radius: 14px;
        flex-shrink: 0;
        background: linear-gradient(135deg, #667eea, #764ba2);
        display: flex;
        align-items: center;
        justify-content: center;
        color: white;
        font-weight: 700;
        font-size: 1.1rem;
      }
      .conv-info {
        flex: 1;
        min-width: 0;
      }
      .conv-top {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 3px;
      }
      .conv-name {
        font-weight: 700;
        font-size: 0.92rem;
        color: #1f2937;
      }
      .conv-time {
        font-size: 0.72rem;
        color: #9ca3af;
      }
      .conv-bottom {
        display: flex;
        justify-content: space-between;
        align-items: center;
      }
      .conv-preview {
        font-size: 0.82rem;
        color: #6b7280;
        flex: 1;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .unread-badge {
        font-size: 0.7rem;
        min-width: 20px;
        height: 20px;
        border-radius: 10px;
        flex-shrink: 0;
        margin-left: 8px;
      }

      .empty-state {
        text-align: center;
        padding: 60px 24px;
        ion-icon {
          font-size: 56px;
          color: #d1d5db;
        }
        h3 {
          font-size: 1.1rem;
          color: #6b7280;
          margin: 12px 0 4px;
        }
        p {
          color: #9ca3af;
          font-size: 0.88rem;
          margin-bottom: 16px;
        }
      }

      .chat-view {
        display: flex;
        flex-direction: column;
        height: 100%;
      }
      .messages-container {
        flex: 1;
        padding: 25px 16px;
        overflow-y: auto;
        width: 100%;
        max-width: 100%;
        box-sizing: border-box;
        margin: 0;
      }

      .message-wrapper {
        display: flex;
        margin-bottom: 8px;
      }
      .message-wrapper.sent {
        justify-content: flex-end;
      }
      .message-wrapper.received {
        justify-content: flex-start;
      }

      .message-bubble {
        max-width: 80%;
        padding: 10px 14px;
        border-radius: 16px;
        position: relative;
        p {
          margin: 0 0 2px;
          font-size: 0.9rem;
          line-height: 1.45;
        }
      }
      .sent .message-bubble {
        background: linear-gradient(135deg, #0ea5e9, #0284c7);
        color: white;
        border-bottom-right-radius: 4px;
        .msg-time {
          color: rgba(255, 255, 255, 0.7);
        }
      }
      .received .message-bubble {
        background: #f1f5f9;
        color: #1f2937;
        border-bottom-left-radius: 4px;
        .msg-time {
          color: #9ca3af;
        }
      }
      .msg-time {
        font-size: 0.68rem;
      }

      .msg-meta {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: 3px;
        margin-top: 2px;
      }

      .msg-status {
        display: flex;
        align-items: center;
        ion-icon {
          font-size: 0.85rem;
          color: rgba(255, 255, 255, 0.55);
        }
        ion-icon.read {
          color: #7dd3fc;
        }
      }

      .chat-empty {
        text-align: center;
        padding: 40px;
        ion-icon {
          font-size: 40px;
          color: #d1d5db;
        }
        p {
          color: #9ca3af;
          font-size: 0.88rem;
        }
      }

      .chat-footer {
        background: white;
        border-top: 1px solid #e8e8e8;
        margin-bottom: var(--mobile-tab-bar-offset, 0px);
      }
      .input-bar {
        display: flex;
        align-items: center;
        padding: 16px 24px;
        padding-bottom: calc(10px + env(safe-area-inset-bottom));
        width: 100%;
        max-width: 100%;
        box-sizing: border-box;
        margin: 0;
      }
      .msg-input {
        --background: #f3f4f6;
        --border-radius: 24px;
        --padding-start: 16px;
        --padding-end: 8px;
        flex: 1;
      }
      .send-btn {
        --padding-start: 8px;
        --padding-end: 8px;
      }
      .send-btn ion-icon {
        font-size: 22px;
      }
      @media (min-width: 992px) {
        .chat-footer {
          margin-bottom: 0;
        }
      }
    `,
  ],
})
export class ChatComponent implements OnInit, AfterViewChecked, OnDestroy {
  @ViewChild('messagesContainer') messagesContainer?: ElementRef;
  kontaktId: string | null = null;
  chatName = '';
  konverzacije: Konverzacija[] = [];
  poruke: Poruka[] = [];
  newMessage = '';
  private readonly destroy$ = new Subject<void>();
  private effectiveCurrentUserId: string | null = null;
  private currentUserBackendId: number | null = null;
  /** Stranica je trenutno na ekranu (ne samo živa u Ionic steku). */
  private prikazan = false;
  private bioPrikazan = false;
  private kontaktBackendId: number | null = null;
  private shouldScroll = false;

  constructor(
    public auth: AuthService,
    private data: DataService,
    private route: ActivatedRoute,
    private realtime: ChatRealtimeService,
    private notifications: ChatNotificationService,
    private seo: SeoService,
    private toastCtrl: ToastController,
    private outbox: PorukeOutboxService,
  ) {}

  ngOnInit() {
    this.seo.setPage({
      title: 'Poruke',
      description:
        'Razgovarajte sa nastavnicima i učenicima putem chat sistema platforme Privatni Časovi.',
      noindex: true,
    });
    if (this.auth.currentUser) {
      // Dozvolu za obavještenja tražimo tek na klik (slanje poruke), ne pri otvaranju stranice
      this.realtime.connect().catch((error) => {
        console.error('SignalR connection failed', error);
      });
      this.resolveCurrentUserBackendId();
      this.subscribeToRealtime();
      this.subscribeToOutbox();

      // Dok veza nije radila (zaključan telefon, bez interneta) poruke nisu stizale uživo
      this.realtime.ponovoPovezan$
        .pipe(takeUntil(this.destroy$))
        .subscribe(() => {
          if (this.prikazan) this.osvjeziPrikaz();
        });
      const naVidljivost = () => {
        if (document.visibilityState === 'visible' && this.prikazan) this.osvjeziPrikaz();
      };
      document.addEventListener('visibilitychange', naVidljivost);
      this.destroy$.subscribe(() => document.removeEventListener('visibilitychange', naVidljivost));
    }

    this.route.paramMap.pipe(takeUntil(this.destroy$)).subscribe((params) => {
      this.kontaktId = params.get('kontaktId');
      if (this.kontaktId && this.auth.currentUser) {
        this.resolveKontaktBackendId();
        this.loadMessages();
      } else if (this.auth.currentUser) {
        this.kontaktBackendId = null;
        this.loadConversations();
      }
    });
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }

  /**
   * Ionic drži ranije otvorene stranice žive (skrivene) u steku. Zato chat mora znati da li je
   * stvarno prikazan: skrivena instanca ne smije označavati poruke kao pročitane ni pokazivati
   * obavještenja, a pri ponovnom ulasku mora ponovo učitati podatke (mogli su zastarjeti).
   */
  ionViewWillEnter() {
    const ponovniUlazak = this.bioPrikazan;
    this.prikazan = true;
    this.bioPrikazan = true;
    if (ponovniUlazak) this.osvjeziPrikaz();
  }

  ionViewWillLeave() {
    this.prikazan = false;
  }

  /** Ponovo učitava razgovor ili listu (povratak na stranicu, obnovljena veza, povratak u aplikaciju). */
  private osvjeziPrikaz() {
    if (!this.auth.currentUser) return;
    this.data.invalidateKonverzacijeCache();
    if (this.kontaktId) this.loadMessages();
    else this.loadConversations();
  }

  ngAfterViewChecked() {
    if (this.shouldScroll) {
      this.scrollToBottom();
      this.shouldScroll = false;
    }
  }

  loadMessages() {
    if (!this.auth.currentUser || !this.kontaktId) return;
    this.data
      .getPoruke(this.auth.currentUser.id, this.kontaktId)
      .pipe(takeUntil(this.destroy$))
      .subscribe((p) => {
        // Poruke koje su stigle uživo dok se ovaj zahtjev izvršavao (novije od učitanih) ostaju
        const ucitane = new Set(p.map((m) => m.id));
        const stigleUzivo = this.poruke.filter(
          (m) => m.id.startsWith('p_') && !ucitane.has(m.id),
        );
        this.poruke = [...p, ...stigleUzivo].sort(
          (a, b) => new Date(a.datum).getTime() - new Date(b.datum).getTime(),
        );
        // "Ja" se određuje iz poruka OVOG razgovora (prije je čitano iz prethodnog)
        this.syncEffectiveCurrentUserId();
        const posiljalac =
          this.effectiveCurrentUserId || this.auth.currentUser!.id;
        // Poruke napisane offline prikazujemo na kraju, dok ne budu poslate
        const kontakt = this.kontaktId!;
        this.outbox.zaRazgovor(posiljalac, kontakt).then((naCekanju) => {
          if (!naCekanju.length || this.kontaktId !== kontakt) return;
          const prikazane = new Set(this.poruke.map((m) => m.id));
          this.poruke = [
            ...this.poruke,
            ...naCekanju.filter((m) => !prikazane.has(m.id)),
          ];
          this.shouldScroll = true;
        });
        const currentPublicId =
          this.effectiveCurrentUserId || this.auth.currentUser?.id;
        // Kao pročitano samo kad je razgovor stvarno na ekranu
        if (currentPublicId && this.prikazan) {
          this.data
            .markPorukeAsRead(currentPublicId, this.kontaktId!, this.poruke)
            .pipe(takeUntil(this.destroy$))
            .subscribe(() => {
              this.poruke = this.poruke.map((msg) =>
                msg.primalacId === currentPublicId
                  ? { ...msg, procitana: true }
                  : msg,
              );
            });
        }
        this.shouldScroll = true;
      });
    this.ucitajImeKontakta(this.kontaktId);
  }

  /** Ime u zaglavlju — i kad je kontakt učenik (ranije je tada uvijek pisalo "Razgovor"). */
  private ucitajImeKontakta(kontaktId: string) {
    // Ime proslijeđeno pri navigaciji (npr. iz rezervacija) prikazujemo odmah
    const izNavigacije = (history.state?.ime as string | undefined)?.trim();
    this.chatName = izNavigacije || 'Razgovor';

    if (kontaktId.startsWith('n')) {
      this.data
        .getNastavnikById(kontaktId)
        .pipe(takeUntil(this.destroy$))
        .subscribe((n) => {
          if (n && this.kontaktId === kontaktId)
            this.chatName = `${n.ime} ${n.prezime}`;
        });
      return;
    }

    if (!this.auth.currentUser) return;
    this.data
      .getKonverzacije(this.auth.currentUser.id)
      .pipe(takeUntil(this.destroy$))
      .subscribe((konverzacije) => {
        const k = konverzacije.find((c) => c.ucesnici.includes(kontaktId));
        if (k && k.imeKontakta !== 'Korisnik' && this.kontaktId === kontaktId)
          this.chatName = k.imeKontakta;
      });
  }

  sendMessage() {
    if (!this.newMessage.trim() || !this.kontaktId || !this.auth.currentUser)
      return;
    const senderId = this.effectiveCurrentUserId || this.auth.currentUser.id;
    const text = this.newMessage.trim();
    this.newMessage = '';
    // Klik na "pošalji" je korisnička akcija, pa ovdje smijemo tražiti dozvolu za obavještenja
    this.notifications
      .subscribeToWebPush({ requestPermission: true })
      .catch(() => undefined);
    if (!navigator.onLine) {
      this.staviNaCekanje(senderId, text);
      return;
    }
    this.data
      .sendPoruka({
        posiljalacId: senderId,
        primalacId: this.kontaktId,
        tekst: text,
      })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (sent) => {
          // Dodajemo lokalno; ista poruka je možda već stigla uživo preko SignalR-a
          if (!this.poruke.some((m) => m.id === sent.id)) this.poruke = [...this.poruke, sent];
          this.shouldScroll = true;
          // Update conversations sidebar
          this.data.invalidateKonverzacijeCache();
          this.loadConversations();
        },
        error: async (err) => {
          if (jeGreskaMreze(err)) {
            this.staviNaCekanje(senderId, text);
            return;
          }
          // Tekst vraćamo u polje (ako korisnik u međuvremenu nije počeo novu poruku)
          if (!this.newMessage.trim()) this.newMessage = text;
          const toast = await this.toastCtrl.create({
            // Razlog sa servera (npr. predugačka poruka), ili poruka o internetu kad odgovor nije stigao
            message: porukaGreske(err, 'Poruka nije poslata. Pokušajte ponovo.'),
            duration: 3000,
            color: 'danger',
            icon: 'alert-circle',
          });
          toast.present();
        },
      });
  }

  /** Za listu razgovora: danas samo vrijeme, ranije datum. */
  jeDanas(datum: Date | string): boolean {
    const d = new Date(datum);
    const sada = new Date();
    return (
      d.getFullYear() === sada.getFullYear() &&
      d.getMonth() === sada.getMonth() &&
      d.getDate() === sada.getDate()
    );
  }

  isSentMessage(poruka: Poruka): boolean {
    const currentId = this.effectiveCurrentUserId || this.auth.currentUser?.id;
    return !!currentId && poruka.posiljalacId === currentId;
  }

  private syncEffectiveCurrentUserId() {
    if (!this.kontaktId) return;
    const participants = new Set<string>();
    this.poruke.forEach((m) => {
      participants.add(m.posiljalacId);
      participants.add(m.primalacId);
    });

    if (participants.size < 2) {
      this.effectiveCurrentUserId = this.auth.currentUser?.id || null;
      return;
    }

    const other = this.kontaktId;
    const current = Array.from(participants).find((id) => id !== other);
    this.effectiveCurrentUserId = current || this.auth.currentUser?.id || null;
  }

  private scrollToBottom() {
    if (this.messagesContainer) {
      const el = this.messagesContainer.nativeElement;
      el.scrollTop = el.scrollHeight;
    }
  }

  private loadConversations() {
    if (!this.auth.currentUser) return;

    this.data
      .getKonverzacije(this.auth.currentUser.id)
      .pipe(takeUntil(this.destroy$))
      .subscribe((c) => (this.konverzacije = c));
  }

  private resolveCurrentUserBackendId() {
    if (!this.auth.currentUser) return;

    this.data
      .resolveBackendUserId(this.auth.currentUser.id)
      .pipe(takeUntil(this.destroy$))
      .subscribe((id) => {
        this.currentUserBackendId = id;
      });
  }

  private resolveKontaktBackendId() {
    if (!this.kontaktId) {
      this.kontaktBackendId = null;
      return;
    }

    this.data
      .resolveBackendUserId(this.kontaktId)
      .pipe(takeUntil(this.destroy$))
      .subscribe((id) => {
        this.kontaktBackendId = id;
      });
  }

  /** Bez interneta: poruka se prikazuje sa satom i šalje se kad se veza vrati. */
  private async staviNaCekanje(posiljalacId: string, tekst: string) {
    if (!this.kontaktId) return;
    const poruka = this.outbox.dodaj({
      posiljalacId,
      primalacId: this.kontaktId,
      tekst,
    });
    this.poruke = [...this.poruke, poruka];
    this.shouldScroll = true;
    const toast = await this.toastCtrl.create({
      message: 'Nema interneta. Poruka će biti poslata kad se veza vrati.',
      duration: 2500,
      icon: 'time-outline',
    });
    toast.present();
  }

  private subscribeToOutbox() {
    this.outbox.poslata$
      .pipe(takeUntil(this.destroy$))
      .subscribe(({ tempId, poruka }) => {
        this.poruke = this.poruke.map((m) => (m.id === tempId ? poruka : m));
        this.data.invalidateKonverzacijeCache();
        if (!this.kontaktId) this.loadConversations();
      });

    this.outbox.odbijena$
      .pipe(takeUntil(this.destroy$))
      .subscribe(async ({ tempId, greska }) => {
        this.poruke = this.poruke.filter((m) => m.id !== tempId);
        const toast = await this.toastCtrl.create({
          message: porukaGreske(greska, 'Poruka napisana offline nije poslata.'),
          duration: 3000,
          color: 'danger',
          icon: 'alert-circle',
        });
        toast.present();
      });
  }

  private subscribeToRealtime() {
    this.realtime.messageReceived$
      .pipe(takeUntil(this.destroy$))
      .subscribe((message) => this.handleRealtimeMessage(message));

    this.realtime.messagesRead$.pipe(takeUntil(this.destroy$)).subscribe((evt) => {
      if (this.kontaktId) {
        // Samo poruka koju je pročitao kontakt iz ovog razgovora (ne bilo ko, i ne sve poruke)
        if (
          this.kontaktBackendId !== null &&
          evt.readerId === this.kontaktBackendId
        ) {
          const id = `p_${evt.messageId}`;
          this.poruke = this.poruke.map((m) =>
            m.id === id ? { ...m, procitana: true } : m,
          );
        }
      } else {
        this.data.invalidateKonverzacijeCache();
        this.loadConversations();
      }
    });
  }

  private handleRealtimeMessage(message: RealtimePoruka) {
    if (!this.auth.currentUser) {
      return;
    }

    const isActiveConversation = this.isMessageForActiveConversation(message);
    const mojaPoruka = message.posiljalacId === this.currentUserBackendId;

    if (mojaPoruka) {
      // Sopstvena poruka: iz ovog taba je već dodata (sendMessage), ali poslata sa drugog
      // uređaja ili taba nije — dodajemo je ako je za ovaj razgovor i još je nema
      const id = `p_${message.id}`;
      if (this.kontaktId && isActiveConversation && !this.poruke.some((m) => m.id === id)) {
        this.poruke = [
          ...this.poruke,
          {
            id,
            posiljalacId: this.effectiveCurrentUserId || this.auth.currentUser.id,
            primalacId: this.kontaktId,
            tekst: message.tekst,
            datum: new Date(message.datum),
            procitana: false,
          },
        ];
        this.shouldScroll = true;
      } else if (!this.kontaktId) {
        this.data.invalidateKonverzacijeCache();
        this.loadConversations();
      }
      return;
    }

    if (this.kontaktId && isActiveConversation) {
      // Append incoming message locally
      const currentPublicId =
        this.effectiveCurrentUserId || this.auth.currentUser.id;
      const newMsg: Poruka = {
        id: `p_${message.id}`,
        posiljalacId: this.kontaktId,
        primalacId: currentPublicId,
        tekst: message.tekst,
        datum: new Date(message.datum),
        procitana: false,
      };
      if (this.poruke.some((m) => m.id === newMsg.id)) return;
      this.poruke = [...this.poruke, newMsg];
      this.shouldScroll = true;
      // Skrivena instanca (druga stranica je na ekranu) ne označava poruku kao pročitanu
      if (!this.prikazan) return;
      // Mark as read immediately (we're actively viewing)
      this.data
        .markPorukeAsRead(currentPublicId, this.kontaktId, [newMsg])
        .pipe(takeUntil(this.destroy$))
        .subscribe(() => {
          this.poruke = this.poruke.map((m) =>
            m.id === newMsg.id ? { ...m, procitana: true } : m,
          );
        });
    } else {
      // Message for another conversation - just refresh the list
      this.data.invalidateKonverzacijeCache();
      this.loadConversations();
    }

    // Obavještenje pokazuje samo chat koji je na ekranu; inače se o poruci brine
    // push sa servera i broj u navigaciji (skrivene instance bi ga duplirale ili pogrešno prikazale)
    const shouldNotify =
      this.prikazan &&
      this.currentUserBackendId !== null &&
      message.primalacId === this.currentUserBackendId &&
      (!isActiveConversation || document.visibilityState !== 'visible');

    if (!shouldNotify) {
      return;
    }

    const contactBackendId =
      message.posiljalacId === this.currentUserBackendId
        ? message.primalacId
        : message.posiljalacId;

    this.data
      .getPublicUserId(contactBackendId)
      .pipe(takeUntil(this.destroy$))
      .subscribe((publicId) => {
        this.notifications
          .showIncomingMessage(message.tekst, publicId)
          .catch(() => undefined);
      });
  }

  private isMessageForActiveConversation(message: RealtimePoruka): boolean {
    if (this.currentUserBackendId === null || this.kontaktBackendId === null) {
      return false;
    }

    return (
      (message.posiljalacId === this.currentUserBackendId &&
        message.primalacId === this.kontaktBackendId) ||
      (message.posiljalacId === this.kontaktBackendId &&
        message.primalacId === this.currentUserBackendId)
    );
  }
}
