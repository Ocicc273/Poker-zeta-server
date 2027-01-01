import type { Server as HttpServer } from 'node:http';
import type { DatabaseSync } from 'node:sqlite';

export type Scheda = {
  voce: string;
  gioco: string;
  stato: 'aperto' | 'chiuso' | 'rimborsato';
  dati: unknown;
  movimenti?: { istante: number; addebito: number; accredito: number; saldo: number }[];
};
export type Ponte = {
  movimento(m: {
    utente: string; voce: string; chiave: string; gioco: string; addebito: number; accredito: number;
    esposto?: number; rimborso?: boolean; nota?: string; dati?: unknown;
  }): Promise<{ saldo: number; esito: string }>;
  annulla(utente: string, chiave: string): Promise<{ saldo: number; esito: string }>;
  giocatore(utente: string): Promise<{ saldo: number; pausa: number; schede: Scheda[] }>;
};
export function bancoRoyale(opz: {
  http: HttpServer; percorso: string; origini: readonly string[]; chiave: string; ponte: Ponte; pronto: () => boolean;
}): {
  db: DatabaseSync;
  conto: {
    leggi(u: string): number;
    pausa(u: string): number;
    movimento(u: string, key: string, gioco: string, costo: number, ritorno: number, nota: string, ora: number,
      giro: { voce: string; famiglia: string; esposto: number; dati: unknown }): number;
    esegui<T>(u: string, fn: () => T): Promise<T>;
    scarica(): Promise<boolean>;
    riapri(u: string, utente: string, voce: string, famiglia: string, esposto: number): void;
    impegnato(utente: string): boolean;
    ferma(entro?: number): Promise<boolean>;
  };
  alias(utente: string): Promise<string>;
  entra(u: string, utente: string, schede: (u: string, v: Scheda[]) => void): Promise<void>;
  gioca(u: string, m: unknown): Promise<{ ok: boolean; motivo?: string; ora?: number; stato?: { fine: string; prossima: number } }>;
  posto(u: string, modello: string): Promise<{ ticket: string }>;
  ferma(): void;
};
export function personaggioDi(url: string, chiave: string, token: string): Promise<string>;
