import { Injectable } from '@angular/core';
import { Nastavnik } from '../models/models';

export interface PendingRegistration {
  email: string;
  password: string;
  ime: string;
  prezime: string;
  uloga: 'nastavnik' | 'ucenik';
  telefon?: string;
  grad?: string;
  dioGrada?: string;
  predmeti?: string[];
  instrumenti?: string[];
  nivoi?: Nastavnik['nivoi'];
  cijenaPoNivou?: Partial<Record<Nastavnik['nivoi'][number], number>>;
  priprema?: Nastavnik['priprema'];
  cijenaPoSatu?: number;
  grupniCasovi?: boolean;
  online?: boolean;
  lokacija?: boolean;
  iskustvo?: number;
}

@Injectable({ providedIn: 'root' })
export class RegistrationStateService {
  pendingData: PendingRegistration | null = null;

  clear() {
    this.pendingData = null;
  }
}
