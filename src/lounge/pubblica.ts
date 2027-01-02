/**
 * Poker Zeta — Bacheca pubblica della Poker Lounge
 *
 * Nove righe, le stesse del piano L1 della Plaza. Ogni riga dice cosa si
 * gioca, a quali condizioni e cosa può fare adesso chi la guarda. Lo stato
 * nasce dai registri del server: il client non lo indovina e non lo conserva.
 *
 * Hold'em, Omaha e Twister aprono un tavolo a chi entra, quindi sono liberi
 * finché il giocatore non occupa già un posto. Le due righe dei tornei sono i
 * prossimi eventi del calendario gratuito, gli stessi della loro lobby.
 * Nessuna lettura del portafoglio, nessun nome di altri giocatori.
 */
import { HOLDEM_STAKES, resolveStakeLevel } from '../game/stakes.js';
import { TWISTER_BUY_INS } from '../game/twister-room.js';
import type { Variant } from '../engine/table-types.js';

export const EventoBacheca = { chiedi: 'client:lounge-board', stato: 'server:lounge-board' } as const;

export type StatoRiga =
  | 'libero' | 'tuo' | 'occupato' | 'privato'
  | 'iscrizioni' | 'iscritto' | 'partita' | 'pieno' | 'vuoto' | 'indisponibile';
export interface Riga {
  n: number;
  stato: StatoRiga;
  posti?: number;
  presenti?: number;
  livello?: number;
  sb?: number;
  bb?: number;
  min?: number;
  max?: number;
  /** Fiches di partenza, quando sono diverse dal costo. */
  stack?: number;
  nome?: string;
  inizio?: number;
  id?: string;
  /** Solo sulla riga del proprio posto: quanto è costato entrare. */
  buyIn?: number;
}
export interface Evento {
  id: string; name: string; status: 'waiting' | 'running' | 'finished' | 'cancelled';
  capacity: number; count: number; scheduledAt: number; startingStack: number; registered: boolean;
}
export interface Fotografia {
  /** Il server si sta fermando: nessun nuovo ingresso. */
  chiuso: boolean;
  cash: { variant: Variant; buyIn: number } | null;
  twister: { buyIn: number } | null;
  privato: boolean;
  /** Un posto nel torneo a iscrizione in Z-Coins, che non ha più una schermata sul sito. */
  altroTorneo: boolean;
  eventi: { pronti: boolean; elenco: readonly Evento[] };
}

const POSTI = 8;
const fasce = [HOLDEM_STAKES[0]!, HOLDEM_STAKES[1]!] as const;

export function bacheca(f: Fotografia): Riga[] {
  const eventi = prossimi(f.eventi.elenco);
  const inTorneo = f.altroTorneo || eventi.some((e) => e.registered);
  const seduto = !!f.cash || !!f.twister || f.privato || inTorneo;
  const libero = (): StatoRiga => (f.chiuso ? 'indisponibile' : seduto ? 'occupato' : 'libero');

  const cash = (n: number, variant: Variant, i: 0 | 1): Riga => {
    const mio = f.cash?.variant === variant ? resolveStakeLevel(f.cash.buyIn) : undefined;
    // Un posto a bui più alti sta sulla seconda riga, con i suoi bui veri.
    const qui = !!mio && (mio.level > 1 ? 1 : 0) === i;
    const l = qui ? mio : fasce[i];
    return { n, stato: qui ? 'tuo' : libero(), posti: POSTI, livello: l.level, sb: l.smallBlind, bb: l.bigBlind,
      min: l.minBuyIn, max: l.maxBuyIn, ...(qui ? { buyIn: f.cash!.buyIn } : {}) };
  };
  const meta = Math.ceil(TWISTER_BUY_INS.length / 2);
  const twister = (n: number, scala: readonly number[]): Riga => {
    const qui = !!f.twister && scala.includes(f.twister.buyIn);
    return { n, stato: qui ? 'tuo' : libero(), posti: 3, min: scala[0]!, max: scala.at(-1)!,
      ...(qui ? { buyIn: f.twister!.buyIn } : {}) };
  };

  return [
    cash(1, 'holdem', 0),
    torneo(2, f, eventi[0]),
    cash(3, 'omaha', 0),
    { n: 4, stato: f.chiuso ? 'indisponibile' : f.privato ? 'tuo' : 'privato', posti: POSTI },
    cash(5, 'holdem', 1),
    torneo(6, f, eventi[1]),
    cash(7, 'omaha', 1),
    twister(8, TWISTER_BUY_INS.slice(0, meta)),
    twister(9, TWISTER_BUY_INS.slice(meta)),
  ];
}

function torneo(n: number, f: Fotografia, e?: Evento): Riga {
  if (!f.eventi.pronti || f.chiuso) return { n, stato: 'indisponibile' };
  if (!e) return { n, stato: 'vuoto' };
  return { n, id: e.id, nome: e.name, posti: e.capacity, presenti: e.count, stack: e.startingStack, inizio: e.scheduledAt,
    stato: e.status === 'running' ? (e.registered ? 'tuo' : 'partita')
      : e.registered ? 'iscritto' : e.count >= e.capacity ? 'pieno' : 'iscrizioni' };
}

/** Prima il proprio evento, poi quelli aperti in ordine di data, poi quelli in corso. */
function prossimi(elenco: readonly Evento[]): Evento[] {
  const peso = (e: Evento) => (e.registered ? 0 : e.status === 'waiting' ? 1 : 2);
  return elenco.filter((e) => e.status === 'waiting' || e.status === 'running')
    .sort((a, b) => peso(a) - peso(b) || a.scheduledAt - b.scheduledAt);
}

/** Avvisa chi sta guardando soltanto quando la sua bacheca cambia. */
export class CanaleBacheca {
  private readonly viste = new Map<string, { utente: string; firma: string; invia: (righe: Riga[]) => void }>();
  constructor(private readonly leggi: (utente: string) => Fotografia) {}
  osserva(socket: string, utente: string, invia: (righe: Riga[]) => void): Riga[] {
    const righe = bacheca(this.leggi(utente));
    this.viste.set(socket, { utente, firma: JSON.stringify(righe), invia });
    return righe;
  }
  lascia(socket: string): void { this.viste.delete(socket); }
  giro(): void {
    for (const v of this.viste.values()) {
      const righe = bacheca(this.leggi(v.utente));
      const firma = JSON.stringify(righe);
      if (firma === v.firma) continue;
      v.firma = firma;
      v.invia(righe);
    }
  }
}
