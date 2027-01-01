/**
 * Poker Zeta — Movimenti di Z-Coins dei giochi di Zeta Royale
 *
 * Come table-session: il server chiede, il database decide. Un rifiuto delle
 * regole è «definitivo»; ogni altro errore si può ritentare con la stessa
 * chiave, perché una ricevuta già scritta non muove le fiche due volte.
 */
import type { Ponte, Scheda } from '../royale/banco.generato.mjs';

export class ErroreRoyale extends Error {
  constructor(message: string, readonly definitivo: boolean) {
    super(message);
    this.name = 'ErroreRoyale';
  }
}

type Accesso = { url: string; segreto: string };

async function chiedi<T>({ url, segreto }: Accesso, azione: string, dati: Record<string, unknown> = {}): Promise<T> {
  let r: Response;
  let corpo: { dati?: T; error?: string } = {};
  try {
    r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-match-server-secret': segreto },
      body: JSON.stringify({ azione, ...dati }),
      signal: AbortSignal.timeout(6_000),
    });
    corpo = (await r.json().catch(() => ({}))) as typeof corpo;
  } catch (e) {
    throw new ErroreRoyale(`Portafoglio irraggiungibile: ${(e as Error).message}`, false);
  }
  if (!r.ok || corpo.dati === undefined)
    throw new ErroreRoyale(corpo.error ?? `Errore portafoglio (${r.status})`, r.status === 409 || r.status === 400);
  return corpo.dati;
}

export type PonteRoyale = Ponte & {
  ripresa(mia: boolean): Promise<number>;
  schedeAperte(): Promise<(Omit<Scheda, 'stato'> & { utente: string })[]>;
  estratto(utente: string): Promise<unknown[]>;
  pausa(utente: string, fino: number): Promise<unknown>;
  archivio(): Promise<{ chiave: string; dati: unknown }[]>;
  salvaArchivio(voci: { chiave: string; dati: unknown }[]): Promise<unknown>;
};

/** `istanza` distingue i giri di questo processo da quelli di chi lo ha preceduto. */
export function ponteRoyale(istanza: string, accesso: Accesso): PonteRoyale {
  const chiama = <T>(azione: string, dati?: Record<string, unknown>) => chiedi<T>(accesso, azione, dati);
  return {
    movimento: (m) => chiama('movimento', { ...m, istanza }),
    annulla: (utente, chiave) => chiama('annulla', { utente, chiave }),
    giocatore: async (utente) => {
      const v = await chiama<Awaited<ReturnType<Ponte['giocatore']>> | null>('giocatore', { utente });
      if (!v || !Number.isSafeInteger(v.saldo)) throw new ErroreRoyale('Portafoglio non trovato', true);
      return v;
    },
    ripresa: (mia) => chiama('ripresa', { istanza, mia }),
    schedeAperte: () => chiama('schede-aperte'),
    estratto: (utente) => chiama('estratto', { utente }),
    pausa: (utente, fino) => chiama('pausa', { utente, fino }),
    archivio: () => chiama('archivio-leggi'),
    salvaArchivio: (voci) => chiama('archivio-scrivi', { voci }),
  };
}
