/**
 * Poker Zeta — Registro delle partite Twister
 *
 * Differenza dal cash: qui il buy-in è un'ISCRIZIONE, spesa e non
 * più restituibile. Quello che torna è un PREMIO, deciso dal
 * piazzamento e dal moltiplicatore. Perciò non esiste timer di
 * abbandono: chi stacca resta seduto e viene foldato dal timer di
 * turno fino all'eliminazione.
 *
 * Giro del denaro: il giocatore versa B, il bankroll 2B,
 * montepremi M×B. Al bankroll torna il residuo (3−M)×B PIÙ le
 * quote spettanti ai bot, che dai 100× in su non sono zero. Se si
 * dimenticassero le seconde, il bankroll si eroderebbe come nel
 * cash.
 */

import type { Server } from 'socket.io';
import { riferimento, riprendi } from './rientro.js';

import {
  sanitizeTwisterBuyIn,
  TwisterRoom,
  TWISTER_BOT_COUNT,
  type TwisterResult,
  type TwisterRoomOptions,
} from './twister-room.js';

import { drawMultiplier } from './twister-multipliers.js';

import {
  closeTableSession,
  drawFromBotPool,
  openTableSession,
  returnToBotPool,
  WalletError,
} from '../wallet/table-session.js';

import { progressi } from '../journey/progress.js';

import { ServerEvent } from './protocol.js';
import { avviso, chiusura, codificato } from '../messaggi.js';
import type { PlayerId } from '../engine/index.js';

/** Quanto resta viva una partita FINITA, solo per mostrare l'esito. */
const FINISHED_GRACE_MS = 90_000;

interface ActiveTwister {
  room: TwisterRoom;
  sessionId: string;
  playerId: PlayerId;
  socketId: string | null;
  accessId?: string;
  /** Z Coins prelevati dal bankroll: 2 × buy-in. */
  drawn: number;
  buyIn: number;
  settled: boolean;
  liquidazione?: Promise<void>;
  ricevuta?: ReturnType<typeof chiusura> & { daVerificare: boolean };
  cleanupTimer: ReturnType<typeof setTimeout> | null;
}

const games = new Map<PlayerId, ActiveTwister>();

let io: Server | null = null;

export function configureTwisterManager(server: Server): void {
  io = server;
}

function emitToPlayer(playerId: PlayerId, event: string, payload: unknown): void {
  const entry = games.get(playerId);
  if (!io || !entry || entry.socketId === null) return;
  io.to(entry.socketId).emit(event, payload);
}

/* ── Iscrizione ──────────────────────────────────────────── */

export interface JoinTwisterResult {
  room: TwisterRoom;
  reattached: boolean;
}

/**
 * Ordine non arbitrario: moltiplicatore, poi addebito, poi
 * bankroll. Ogni passo che fallisce annulla i precedenti.
 */
export async function joinTwister(
  socketId: string,
  playerId: PlayerId,
  playerName: string,
  requestedBuyIn: unknown,
  accessId?: string,
  /** La tappa scelta, già ammessa da chi riceve la richiesta. */
  arena?: string,
): Promise<JoinTwisterResult> {
  if (accessId !== undefined && !riferimento(accessId)) throw new WalletError('Ingresso non valido.');
  const existing = games.get(playerId);

  if (existing) {
    riprendiConEsito(existing, socketId, accessId);
    return { room: existing.room, reattached: true };
  }

  if (typeof requestedBuyIn !== 'number' || !Number.isSafeInteger(requestedBuyIn) || requestedBuyIn !== sanitizeTwisterBuyIn(requestedBuyIn))
    throw new WalletError('Controlla il buy-in e conferma un importo disponibile.');
  const buyIn = requestedBuyIn;

  // Estratto dal server prima della prima mano, con node:crypto.
  const multiplier = drawMultiplier();

  const sessionId = await openTableSession(playerId, buyIn);

  // Va prelevato INTERO o niente: una partita a tre pagata da due
  // non ha montepremi.
  const dovuto = buyIn * TWISTER_BOT_COUNT;
  let drawn = 0;
  try {
    drawn = await drawFromBotPool(dovuto);
  } catch (error) {
    await closeTableSession(sessionId, buyIn).catch(() => undefined);
    throw error;
  }

  if (drawn < dovuto) {
    if (drawn > 0) {
      await returnToBotPool(drawn, 'twister_refused').catch(() => undefined);
    }
    await closeTableSession(sessionId, buyIn).catch(() => undefined);
    throw new WalletError(
      'Nessun Twister disponibile in questo momento. Riprova più tardi.',
    );
  }

  let mani = 0;
  const options: TwisterRoomOptions = {
    roomId: `twister-${playerId}`,
    // Ogni mano vale come al cash. Le fiche sono da torneo e non
    // entrano nelle statistiche delle Z Coins vinte.
    onHandComplete: ({ won }) => {
      mani += 1;
      void progressi.partita({ eventId: `${sessionId}-m${mani}`, userId: playerId, mode: 'twister',
        handsPlayed: 1, handsWon: won ? 1 : 0, arena });
    },
    humanPlayerId: playerId,
    humanName: playerName,
    buyIn,
    multiplier,
    sendState: (view) =>
      emitToPlayer(playerId, ServerEvent.TableState, {
        ...view,
        tableId: `twister-${playerId}`,
        format: 'twister' as const,
        twisterMultiplier: multiplier,
        twisterBuyIn: buyIn,
      }),
    sendError: (message) =>
      emitToPlayer(playerId, ServerEvent.Error, avviso(message, codificato(message).codice ?? 'AZIONE_RIFIUTATA')),
    onFinish: (result) => {
      const entry = games.get(playerId);
      if (!entry || entry.liquidazione) return;
      entry.liquidazione = settle(playerId, result).catch((error) => {
        console.error(`Liquidazione Twister fallita (${playerId}):`, error);
      });
    },
  };

  const room = new TwisterRoom(options);

  games.set(playerId, {
    room,
    sessionId,
    playerId,
    socketId,
    accessId,
    drawn,
    buyIn,
    settled: false,
    cleanupTimer: null,
  });

  room.start();

  return { room, reattached: false };
}

/* ── Liquidazione ────────────────────────────────────────── */

/**
 * Paga il premio e rimanda al bankroll tutto il resto. Una volta
 * sola: closeTableSession è idempotente, quindi un doppio invio
 * non raddoppia niente.
 *
 * La causale in wallet_transactions sarà quella della chiusura
 * tavolo, non "premio Twister": cifra giusta, etichetta imprecisa.
 */
async function settle(playerId: PlayerId, result: TwisterResult): Promise<void> {
  const entry = games.get(playerId);
  if (!entry || entry.settled) return;
  entry.settled = true;

  const premioUmano =
    result.prizes.find((p) => p.playerId === playerId)?.zCoins ?? 0;

  // PZ Journey. L'esito della partita è un evento a parte dalle sue
  // mani: l'identificatore è la sessione, che si liquida una volta sola.
  void progressi.partita({
    eventId: `${entry.sessionId}-twister`,
    userId: playerId,
    mode: 'twister',
    twisterPlayed: true,
    twisterWon: premioUmano > 0,
  });

  // Le quote dei bot non sono premi: sono fiche del pool.
  const quoteBot = result.prizes
    .filter((p) => p.playerId !== playerId)
    .reduce((somma, p) => somma + p.zCoins, 0);

  const alBankroll = result.residuo + quoteBot;

  // Prima il bankroll: un mancato rientro nel pool non lascia
  // traccia, una sessione non chiusa sì.
  if (alBankroll > 0) {
    await returnToBotPool(alBankroll, 'twister_margin').catch((error) => {
      console.error(`Rientro nel bankroll fallito (${alBankroll}):`, error);
    });
  } else if (alBankroll < 0) {
    // Sopra 3× il montepremi supera i tre buy-in raccolti: la
    // differenza deve USCIRE dal pool, non nascere dal nulla.
    // Senza questo ramo ogni moltiplicatore alto conia Z Coins.
    const mancante = -alBankroll;
    const preso = await drawFromBotPool(mancante).catch((error) => {
      console.error(`Prelievo per il jackpot fallito (${mancante}):`, error);
      return 0;
    });

    if (preso < mancante) {
      // Il premio è già stato annunciato al giocatore e va pagato:
      // qui si lascia solo la traccia di quanto è stato coniato.
      console.error(
        `DEFICIT TWISTER: mancano ${mancante - preso} Z Coins dal pool per ${playerId}`,
      );
    }
  }

  let daVerificare = false;
  try {
    await closeTableSession(entry.sessionId, premioUmano);
    console.log(
      `Twister concluso per ${playerId}: ${result.multiplier}x, premio ${premioUmano}, al bankroll ${alBankroll}`,
    );
  } catch (error) {
    daVerificare = true;
    console.error(`Accredito del premio fallito (${entry.sessionId}):`, error);
  }

  // Un rientro durante la schermata finale deve ritrovare anche l'esito.
  // Non si ricalcola il premio e non si apre un'altra sessione.
  if (games.get(playerId) !== entry) return;
  entry.ricevuta = {
    daVerificare,
    ...(daVerificare
      ? chiusura('Twister concluso. Verifica il risultato nei movimenti del wallet.')
      : premioUmano > 0
        ? chiusura(`${result.multiplier}× — hai vinto ${premioUmano.toLocaleString('it-IT')} Z Coins`, 'TWISTER_VINTO', { x: result.multiplier, n: premioUmano })
        : chiusura(`${result.multiplier}× — nessun premio questa volta`, 'TWISTER_SENZA_PREMIO', { x: result.multiplier })),
  };
  emitToPlayer(playerId, ServerEvent.TableClosed, entry.ricevuta);

  entry.cleanupTimer = setTimeout(() => {
    const corrente = games.get(playerId);
    if (corrente === entry && corrente.settled) {
      corrente.room.close();
      games.delete(playerId);
    }
  }, FINISHED_GRACE_MS);
}

/* ── Distacco ────────────────────────────────────────────── */

/** Non muove fiche: nel Twister non si esce, si viene eliminati. */
export function detachTwisterSocket(playerId: PlayerId, socketId: string): void {
  const entry = games.get(playerId);
  if (!entry) return;
  if (entry.socketId !== socketId) return;
  entry.socketId = null;
}

/* ── Interrogazioni ──────────────────────────────────────── */

export function getTwisterByPlayer(playerId: PlayerId): TwisterRoom | undefined {
  return games.get(playerId)?.room;
}

/** La partita da finire. Una già liquidata mostra solo l'esito e non occupa il posto. */
export function postoTwister(playerId: PlayerId): { buyIn: number } | null {
  const partita = games.get(playerId);
  return partita && !partita.settled ? { buyIn: partita.buyIn } : null;
}

export function activeTwisterCount(): number {
  let count = 0;
  for (const entry of games.values()) {
    if (!entry.settled) count += 1;
  }
  return count;
}
/**
 * Chiude una partita GIÀ liquidata, quando il giocatore preme
 * "esci" sulla schermata del risultato.
 *
 * Rifiuta se non è liquidata: durante il gioco non si esce, e
 * lasciarlo fare qui vorrebbe dire un buy-in speso senza
 * piazzamento — cioè fiche perse per un tocco sbagliato.
 */
export function dismissTwister(playerId: PlayerId): boolean {
  const entry = games.get(playerId);
  if (!entry?.ricevuta) return false;

  if (entry.cleanupTimer !== null) clearTimeout(entry.cleanupTimer);
  entry.room.close();
  games.delete(playerId);
  return true;
}

/* ── Spegnimento ─────────────────────────────────────────── */

/* ── Spegnimento ─────────────────────────────────────────── */

/**
 * Annulla le partite in corso: buy-in rimborsato, quota restituita
 * al bankroll, come se l'iscrizione non fosse mai avvenuta. Le
 * fiche da torneo non valgono fuori dal tavolo e una partita
 * interrotta non ha piazzamento, quindi l'annullamento è l'unica
 * cosa onesta. Il crash duro resta scoperto: serve la
 * riconciliazione all'avvio, debito già aperto anche per il cash.
 */
export async function closeAllTwisterRooms(): Promise<void> {
  const entries = [...games.values()];
  games.clear();

  await Promise.allSettled(
    entries.map(async (entry) => {
      if (entry.cleanupTimer !== null) clearTimeout(entry.cleanupTimer);
      entry.room.close();
      if (entry.settled) {
        await entry.liquidazione;
        return;
      }

      if (entry.drawn > 0) {
        await returnToBotPool(entry.drawn, 'twister_cancelled').catch((error) => {
          console.error(`Annullamento: rientro di ${entry.drawn} fallito:`, error);
        });
      }

      await closeTableSession(entry.sessionId, entry.buyIn).catch((error) => {
        console.error(`Annullamento: rimborso fallito (${entry.sessionId}):`, error);
      });

      console.log(`Twister annullato per ${entry.playerId}: rimborsati ${entry.buyIn}`);
    }),
  );
}

// I bot non ricevono emote e non cambiano strategia.
export function gestiTwister(id: string, socket: string) {
  const entry = games.get(id);
  if (!entry || entry.socketId !== socket) return;
  return { tavolo: entry.room.roomId, collegati: [socket] };
}

function riprendiConEsito(posto: ActiveTwister, socketId: string, accessId?: string) {
  riprendi(io, posto, socketId, accessId);
  if (posto.ricevuta) emitToPlayer(posto.playerId, ServerEvent.TableClosed, posto.ricevuta);
}

// Percorso senza creazione, iscrizione, addebito o ricalcolo dello stack.
export function rientraTwister(id: PlayerId, socketId: string, accessId: string) {
  const posto = games.get(id);
  if (!posto || posto.accessId !== accessId) return false;
  riprendiConEsito(posto, socketId, accessId);
  return true;
}

export function attivoTwister(id: PlayerId, socketId: string) {
  return games.get(id)?.socketId === socketId;
}
