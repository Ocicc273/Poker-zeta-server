/**
 * Poker Zeta — Regole dei tavoli di Amici
 *
 * Unico punto in cui stanno i limiti dei tavoli privati: li usano la
 * creazione, l'ingresso, gli accrediti, la contabilità e il recupero.
 * Valgono con e senza CLUB_PHASE3_ENABLED, anche per chi chiama il
 * server senza passare dall'interfaccia.
 *
 * Importi sempre in centesimi di fiche. Questa scala è separata da
 * quella dei tavoli pubblici e non incontra mai il portafoglio.
 */
import { CHIP_SCALE, chipUnits } from './club-ledger.js';
import { MAX_SEATS_PRIVATE } from './table-config.js';
import { nota } from '../journey/accesso.js';

/** Un accredito va da 20 a 300 fiches intere. Le vincite al tavolo non hanno tetto. */
export const ACCREDITO = { minimo: 20 * CHIP_SCALE, massimo: 300 * CHIP_SCALE } as const;
/** Da 0,25/0,50 a 1/2. La modalità incrementale si ferma all'ultimo. */
export const LIVELLI = [
  { smallBlind: 25, bigBlind: 50 },
  { smallBlind: 50, bigBlind: 100 },
  { smallBlind: 100, bigBlind: 200 },
] as const;
/** Secondi per agire. */
export const TEMPI = [13, 15, 18, 20, 25] as const;
/** Secondi di riserva per giocatore, oltre al tempo d'azione. */
export const RISERVE = [0, 15, 30, 45, 60] as const;
/** Ogni quante mani la riserva torna piena. */
export const RIPRISTINI = [10, 20, 30, 40, 50] as const;
/** Ogni quante mani salgono i bui. Zero: bui fissi. */
export const AUMENTI = [0, 5, 10, 15, 20, 30] as const;
export const AUMENTO_BASE = 10;
export const RAKE_MASSIMA = 6;
/** La sala della Poker Lounge, sempre a disposizione di chi ospita. */
export const SALA_LOUNGE = 'poker-lounge';

export const messaggi = {
  CLUB_RICHIESTO: 'I tavoli fra amici si aprono dal club. Aggiorna la pagina e scegli il tuo club.',
  CLUB_NON_AUTORIZZATO: 'Accesso al club non autorizzato.',
  GESTORE_RICHIESTO: 'Solo chi gestisce il club può farlo.',
  VARIANTE_NON_DISPONIBILE: 'Nel club si gioca a Texas Hold’em.',
  RICHIESTA_NON_VALIDA: 'Richiesta non valida. Riprova.',
  RICHIESTA_RIUSATA: 'Questa richiesta è già stata usata con altri valori.',
  NOME_NON_VALIDO: 'Il nome del tavolo va da 3 a 40 caratteri.',
  POSTI_NON_VALIDI: 'Scegli da 2 a 8 posti.',
  BUI_NON_VALIDI: 'Scegli bui da 0,25/0,50 a 1/2.',
  TEMPI_NON_VALIDI: 'Scegli tempi e intervalli fra quelli proposti.',
  RAKE_NON_VALIDA: 'La rake va da 0 a 6% a passi interi.',
  BUYIN_NON_VALIDI: 'Gli accrediti del tavolo vanno da 20 a 300 fiches.',
  ACCREDITO_FUORI_SCALA: 'Assegna un importo intero nei limiti del tavolo, fra 20 e 300 fiches.',
  ACCREDITO_HOST_MANCANTE: 'Assegna uno stack anche a te.',
  ACCREDITO_ASSENTE: 'Chi ospita non ti ha ancora assegnato uno stack per questo tavolo.',
  RICARICA_OLTRE_IL_TETTO: 'La ricarica non può portare lo stack oltre il massimo del tavolo.',
  POSTI_ESAURITI: 'Il tavolo è al completo.',
  TAVOLO_NON_DISPONIBILE: 'Il tavolo è chiuso oppure il codice non è valido.',
  TAVOLO_IN_CHIUSURA: 'Il tavolo si sta chiudendo.',
  TAVOLO_SOSPESO: 'Contabilità in verifica: tavolo sospeso.',
  GIA_SEDUTO: 'Sei già seduto a un altro tavolo.',
  TAVOLO_GIA_APERTO: 'Hai già un tavolo aperto. Rientra oppure chiudilo.',
  HOST_NON_ALZABILE: 'Chi ospita lascia il tavolo da sé oppure lo chiude.',
  GIOCATORE_GIA_SEDUTO: 'Il giocatore è già seduto: usa una ricarica.',
  GIOCATORE_NON_SEDUTO: 'Il giocatore non è seduto a questo tavolo.',
  MANO_IN_CORSO: 'Aspetta la fine della mano.',
  SERVONO_DUE: 'Servono almeno due giocatori collegati.',
  AVVIO_NON_DISPONIBILE: 'La partita è già cominciata.',
  ARENA_BLOCCATA: 'Questa arena non è ancora fra quelle che hai sbloccato.',
  ARENA_NON_VERIFICABILE: 'Accesso all’arena non verificabile. Riprova o scegli la Poker Lounge.',
  SALVATAGGIO_IN_CORSO: 'Salvataggio contabile in attesa.',
} as const;
export type CodiceAmici = keyof typeof messaggi;

/** Il codice è stabile e serve a tradurre. Il testo resta per i client precedenti. */
export class ErroreAmici extends Error {
  constructor(readonly code: CodiceAmici, messaggio: string = messaggi[code]) {
    super(messaggio);
    this.name = 'ErroreAmici';
  }
}
export const codiceDi = (error: unknown): string | undefined =>
  error instanceof ErroreAmici ? error.code : undefined;

export interface RegoleTavolo {
  arena: string;
  turnSeconds: number;
  reserveSeconds: number;
  reserveEvery: number;
  raiseEvery: number;
  minUnits: number;
  maxUnits: number;
}
/** Tavoli aperti prima di queste regole: tempo di allora, bui fissi. */
export const REGOLE_PRECEDENTI: RegoleTavolo = {
  arena: SALA_LOUNGE, turnSeconds: 25, reserveSeconds: 0, reserveEvery: 10, raiseEvery: 0,
  minUnits: ACCREDITO.minimo, maxUnits: ACCREDITO.massimo,
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const uuid = (v: unknown): v is string => typeof v === 'string' && UUID.test(v);
const fra = (elenco: readonly number[], v: unknown): v is number =>
  typeof v === 'number' && elenco.includes(v);

/** Fiches intere dentro l'intervallo del tavolo, restituite in centesimi. */
export function accredito(raw: unknown, regole: Pick<RegoleTavolo, 'minUnits' | 'maxUnits'>): number {
  let units: number;
  try { units = chipUnits(raw); } catch { throw new ErroreAmici('ACCREDITO_FUORI_SCALA'); }
  if (units % CHIP_SCALE || units < regole.minUnits || units > regole.maxUnits)
    throw new ErroreAmici('ACCREDITO_FUORI_SCALA');
  return units;
}

export function livelloDa(small: unknown, big: unknown): number {
  let s: number, b: number;
  try { s = chipUnits(small); b = chipUnits(big); } catch { throw new ErroreAmici('BUI_NON_VALIDI'); }
  const i = LIVELLI.findIndex(l => l.smallBlind === s && l.bigBlind === b);
  if (i < 0) throw new ErroreAmici('BUI_NON_VALIDI');
  return i;
}

export interface RichiestaTavolo {
  gameMode?: unknown; requestId?: unknown; clubId?: unknown; tableName?: unknown;
  maxSeats?: unknown; rakePercent?: unknown; smallBlind?: unknown; bigBlind?: unknown;
  initialStacks?: unknown; arena?: unknown; turnSeconds?: unknown; reserveSeconds?: unknown;
  reserveEvery?: unknown; raiseEvery?: unknown; minStack?: unknown; maxStack?: unknown;
}
export interface TavoloRichiesto {
  requestId: string; clubId: string; tableName: string; maxSeats: number; rakePercent: number;
  smallBlind: number; bigBlind: number; allocations: Record<string, number>; regole: RegoleTavolo;
}

/** Legge la richiesta per intero o la rifiuta. Nessun valore viene corretto di nascosto. */
export function leggiTavolo(r: RichiestaTavolo | null | undefined, hostId: string): TavoloRichiesto {
  if (!r || typeof r !== 'object') throw new ErroreAmici('RICHIESTA_NON_VALIDA');
  if (!uuid(r.clubId)) throw new ErroreAmici('CLUB_RICHIESTO');
  if (!uuid(r.requestId)) throw new ErroreAmici('RICHIESTA_NON_VALIDA');
  if (r.gameMode !== undefined && r.gameMode !== 'holdem') throw new ErroreAmici('VARIANTE_NON_DISPONIBILE');
  const tableName = typeof r.tableName === 'string'
    ? r.tableName.replace(/[\p{Cc}\p{Cf}]/gu, '').replace(/\s+/g, ' ').trim() : '';
  if (tableName.length < 3 || tableName.length > 40) throw new ErroreAmici('NOME_NON_VALIDO');
  if (!Number.isInteger(r.maxSeats) || Number(r.maxSeats) < 2 || Number(r.maxSeats) > MAX_SEATS_PRIVATE)
    throw new ErroreAmici('POSTI_NON_VALIDI');
  const maxSeats = Number(r.maxSeats);
  if (!Number.isInteger(r.rakePercent) || Number(r.rakePercent) < 0 || Number(r.rakePercent) > RAKE_MASSIMA)
    throw new ErroreAmici('RAKE_NON_VALIDA');
  const livello = LIVELLI[livelloDa(r.smallBlind, r.bigBlind)]!;
  const base = REGOLE_PRECEDENTI;
  const arena = r.arena === undefined ? SALA_LOUNGE : r.arena;
  if (arena !== SALA_LOUNGE && !nota(arena)) throw new ErroreAmici('ARENA_BLOCCATA');
  const turnSeconds = r.turnSeconds ?? base.turnSeconds, reserveSeconds = r.reserveSeconds ?? base.reserveSeconds;
  const reserveEvery = r.reserveEvery ?? base.reserveEvery, raiseEvery = r.raiseEvery ?? base.raiseEvery;
  if (!fra(TEMPI, turnSeconds) || !fra(RISERVE, reserveSeconds) || !fra(RIPRISTINI, reserveEvery)
    || !fra(AUMENTI, raiseEvery)) throw new ErroreAmici('TEMPI_NON_VALIDI');
  let minUnits: number = ACCREDITO.minimo, maxUnits: number = ACCREDITO.massimo;
  try {
    minUnits = accredito(r.minStack ?? ACCREDITO.minimo / CHIP_SCALE, base);
    maxUnits = accredito(r.maxStack ?? ACCREDITO.massimo / CHIP_SCALE, base);
  } catch { throw new ErroreAmici('BUYIN_NON_VALIDI'); }
  if (minUnits > maxUnits) throw new ErroreAmici('BUYIN_NON_VALIDI');
  const stacks = r.initialStacks;
  if (!stacks || typeof stacks !== 'object' || Array.isArray(stacks)) throw new ErroreAmici('ACCREDITO_HOST_MANCANTE');
  const righe = Object.entries(stacks);
  if (righe.length > maxSeats) throw new ErroreAmici('POSTI_ESAURITI');
  if (righe.some(([id]) => !uuid(id))) throw new ErroreAmici('RICHIESTA_NON_VALIDA');
  const regole: RegoleTavolo = { arena, turnSeconds, reserveSeconds, reserveEvery, raiseEvery, minUnits, maxUnits };
  const allocations = Object.fromEntries(righe.map(([id, v]) => [id, accredito(v, regole)]));
  if (!Object.hasOwn(allocations, hostId)) throw new ErroreAmici('ACCREDITO_HOST_MANCANTE');
  return { requestId: r.requestId, clubId: r.clubId, tableName, maxSeats,
    rakePercent: Number(r.rakePercent), ...livello, allocations, regole };
}
