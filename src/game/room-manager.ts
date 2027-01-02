/**
 * Poker Zeta — Registro delle stanze attive
 *
 * Le stanze sono indicizzate per GIOCATORE, non per connessione.
 * È la differenza fra "hai perso la linea, hai perso il piatto" e
 * "hai perso la linea, rientri e ritrovi la tua mano".
 *
 * Il socket è una finestra: si può chiudere e riaprire. La partita
 * e le fiche impegnate sopravvivono, entro un tempo di attesa.
 */

import type { Server } from 'socket.io';
import { riferimento, riprendi } from './rientro.js';
import { BOT_COUNT, Room, type RoomOptions } from './room.js';
import { sanitizeBuyIn } from './table-config.js';
import {
  closeTableSession,
  drawFromBotPool,
  openTableSession,
  recordRake,
  returnToBotPool,
  WalletError,
} from '../wallet/table-session.js';
import { progressi } from '../journey/progress.js';
import { ServerEvent } from './protocol.js';
import { avviso, codificato } from '../messaggi.js';
import type { PlayerId } from '../engine/index.js';
import type { Variant } from '../engine/table-types.js';

/**
 * Quanto si tiene in vita un tavolo senza nessuno attaccato.
 *
 * Troppo corto e una galleria in metropolitana costa il buy-in;
 * troppo lungo e le fiche restano bloccate fuori dal wallet dopo
 * che il giocatore se n'è andato davvero.
 */
const ABANDON_MS = 120_000;

interface ActiveRoom {
  room: Room;
  sessionId: string;
  playerId: PlayerId;
  /** Quanto è entrato: serve a sapere, all'uscita, se si alza in utile. */
  buyIn: number;
  /** Variante del tavolo aperto: serve a rifiutare un rientro sbagliato. */
  variant: Variant;
  /** null quando nessun socket è collegato in questo momento. */
  socketId: string | null;
  accessId?: string;
  abandonTimer: ReturnType<typeof setTimeout> | null;
}

const rooms = new Map<PlayerId, ActiveRoom>();

let io: Server | null = null;

/** Da chiamare una volta all'avvio, prima di aprire stanze. */
export function configureRoomManager(server: Server): void {
  io = server;
}

/**
 * Invia al socket attualmente collegato al giocatore.
 * Se non c'è nessuno collegato, il messaggio si perde: è voluto,
 * il client riceverà la fotografia completa quando si riattacca.
 */
function emitToPlayer(playerId: PlayerId, event: string, payload: unknown): void {
  const entry = rooms.get(playerId);
  if (!io || !entry || entry.socketId === null) return;
  io.to(entry.socketId).emit(event, payload);
}

function cancelAbandonTimer(entry: ActiveRoom): void {
  if (entry.abandonTimer !== null) {
    clearTimeout(entry.abandonTimer);
    entry.abandonTimer = null;
  }
}

/* ── Ingresso ────────────────────────────────────────────── */

export interface JoinResult {
  room: Room;
  /** True se il giocatore è rientrato in una partita già aperta. */
  reattached: boolean;
}

/**
 * Attacca il socket a una stanza: la ritrova se esiste, altrimenti
 * la crea addebitando il buy-in.
 *
 * Il buy-in richiesto viene ignorato in caso di rientro: si è già
 * seduti a quel tavolo con quelle fiche, e riaddebitare sarebbe
 * esattamente il difetto che questo modulo elimina.
 */
export async function joinRoom(
  socketId: string,
  playerId: PlayerId,
  playerName: string,
  requestedBuyIn: unknown,
  requestedVariant?: unknown,
  accessId?: string,
  /** La tappa scelta, già ammessa da chi riceve la richiesta. */
  arena?: string,
): Promise<JoinResult> {
  if (accessId !== undefined && !riferimento(accessId)) throw new WalletError('Ingresso non valido.');
  if (requestedVariant !== undefined && requestedVariant !== 'holdem' && requestedVariant !== 'omaha')
    throw new WalletError('Scegli una variante disponibile.');
  // I client senza variante continuano a chiedere Hold'em.
  const variant: Variant = requestedVariant === 'omaha' ? 'omaha' : 'holdem';

  if (uscite.has(playerId)) throw new WalletError('È in corso la chiusura del tuo ultimo tavolo.');
  const existing = rooms.get(playerId);

  if (existing) {
    // Un tavolo aperto vince sulla richiesta nuova: le fiche sono
    // già impegnate lì. Senza questo controllo si aprirebbe la
    // schermata Omaha su una partita Hold'em, con due carte in mano.
    if (existing.variant !== variant) {
      throw new WalletError(
        existing.variant === 'omaha'
          ? 'Hai un tavolo Omaha aperto. Lascialo prima di sederti al Hold\'em.'
          : 'Hai un tavolo Hold\'em aperto. Lascialo prima di sederti all\'Omaha.',
      );
    }

    cancelAbandonTimer(existing);
    riprendi(io, existing, socketId, accessId);
    return { room: existing.room, reattached: true };
  }

  // Lo stesso valore normalizzato viene addebitato e usato come
  // stack: se i due divergessero, il giocatore pagherebbe una
  // cifra e ne riceverebbe un'altra.
  if (typeof requestedBuyIn !== 'number' || !Number.isSafeInteger(requestedBuyIn) || requestedBuyIn !== sanitizeBuyIn(requestedBuyIn))
    throw new WalletError('Controlla il buy-in e conferma un importo disponibile.');
  const buyIn = requestedBuyIn;

  // L'addebito viene prima: se fallisce, nessuna stanza deve
  // esistere.
  const sessionId = await openTableSession(playerId, buyIn);

  // Le fiche dei bot escono da un pool finito. Se il pool non
  // basta, il tavolo non si apre e il buy-in torna indietro:
  // meglio negare l'ingresso che sedere avversari senza fiche.
  let drawn = 0;
  try {
    drawn = await drawFromBotPool(buyIn * BOT_COUNT);
  } catch (error) {
    await closeTableSession(sessionId, buyIn).catch(() => undefined);
    throw error;
  }

  const perBot = Math.floor(drawn / BOT_COUNT);

  if (perBot < 1) {
    // Si restituisce quel poco che era stato prelevato, e si
    // rimborsa il buy-in chiudendo subito la sessione.
    await returnToBotPool(drawn, 'table_refused').catch(() => undefined);
    await closeTableSession(sessionId, buyIn).catch(() => undefined);
    throw new WalletError(
      'Nessun tavolo disponibile in questo momento. Riprova più tardi.',
    );
  }

  // L'eventuale resto della divisione rientra subito: tenerlo
  // fuori dal pool senza che nessuno lo usi sarebbe una perdita
  // silenziosa.
  const resto = drawn - perBot * BOT_COUNT;
  if (resto > 0) {
    await returnToBotPool(resto, 'table_remainder').catch(() => undefined);
  }

  /** Numero d'ordine della mano dentro questa sessione (PZ Journey). */
  let maniDellaSessione = 0;

  const options: RoomOptions = {
    roomId: `room-${playerId}`,
    humanPlayerId: playerId,
    humanName: playerName,
    buyIn,
    botStacks: Array.from({ length: BOT_COUNT }, () => perBot),
    variant,
    sendState: (view) =>
      emitToPlayer(playerId, ServerEvent.TableState, {
        ...view,
        format: variant === 'omaha' ? 'omaha' : 'cash',
      }),
    sendError: (message) =>
      // Un rifiuto del motore che non ha un codice suo resta un'azione rifiutata.
      emitToPlayer(playerId, ServerEvent.Error, avviso(message, codificato(message).codice ?? 'AZIONE_RIFIUTATA')),
    onHandComplete: ({ won, chipsWon }) => {
      // Non si aspetta l'esito: la mano è già conclusa e il
      // giocatore non deve attendere il database per vederne il
      // risultato. XP, statistiche e missioni viaggiano insieme.
      //
      // PZ Journey. Il contatore vive qui dentro e non riparte
      // finché la sessione è aperta: è quello che rende
      // l'identificatore stabile fra un tentativo e il suo
      // ritentativo. Se il server ripartisse a metà sessione il
      // contatore ricomincerebbe e i primi eventi verrebbero
      // scartati come doppioni — si perde dell'XP, non se ne
      // raddoppia: è il verso giusto in cui sbagliare.
      maniDellaSessione += 1;
      void progressi.partita({
        eventId: `${sessionId}-m${maniDellaSessione}`,
        userId: playerId,
        mode: variant === 'omaha' ? 'omaha' : 'holdem',
        handsPlayed: 1,
        handsWon: won ? 1 : 0,
        chipsWon: won ? Math.max(0, Math.floor(chipsWon)) : 0,
        arena,
      });
    },
  };

  const room = new Room(options);

  rooms.set(playerId, {
    room,
    sessionId,
    playerId,
    buyIn,
    variant,
    socketId,
    accessId,
    abandonTimer: null,
  });

  return { room, reattached: false };
}

/* ── Distacco e abbandono ────────────────────────────────── */

/**
 * Il socket se n'è andato, ma il giocatore forse no.
 *
 * Non chiude nulla e non muove fiche: avvia solo il conto alla
 * rovescia. Se il giocatore rientra prima della scadenza, ritrova
 * tutto com'era.
 */
export function detachSocket(playerId: PlayerId, socketId: string): void {
  const entry = rooms.get(playerId);
  if (!entry) return;

  // Una disconnessione tardiva di un socket vecchio non deve
  // staccare quello nuovo che nel frattempo si è già attaccato.
  if (entry.socketId !== socketId) return;

  entry.socketId = null;
  cancelAbandonTimer(entry);

  entry.abandonTimer = setTimeout(() => {
    entry.abandonTimer = null;
    void closeRoom(playerId).catch((error) => {
      console.error(`Chiusura per abbandono fallita (${playerId}):`, error);
    });
  }, ABANDON_MS);
}

/* ── Uscita ──────────────────────────────────────────────── */

/**
 * Chiude la stanza e restituisce lo stack al wallet.
 *
 * Non solleva verso l'esterno: viene invocata anche da un timer,
 * dove non c'è nessuno a cui riportare l'errore. Se il riaccredito
 * fallisce, la sessione resta aperta nel database e le fiche sono
 * recuperabili — per questo esiste la tabella table_sessions.
 */
const uscite = new Map<PlayerId, Promise<number | null>>();
export function closeRoom(playerId: PlayerId): Promise<number | null> {
  const chiusura = uscite.get(playerId);
  if (chiusura) return chiusura;
  const esito = restituisci(playerId).finally(() => uscite.delete(playerId));
  uscite.set(playerId, esito);
  return esito;
}

async function restituisci(playerId: PlayerId): Promise<number | null> {
  const entry = rooms.get(playerId);
  if (!entry) return null;

  rooms.delete(playerId);
  cancelAbandonTimer(entry);

  const finalStack = entry.room.humanStack();
  entry.room.close();

  // PZ Journey: alzarsi in utile è l'unica cosa che si può sapere
  // solo adesso. L'identificatore non porta un numero di mano
  // perché la sessione si chiude una volta sola — se la chiamata
  // venisse ritentata, sarebbe lo stesso evento.
  if (finalStack > entry.buyIn) {
    void progressi.partita({
      eventId: `${entry.sessionId}-fine`,
      userId: playerId,
      mode: entry.variant === 'omaha' ? 'omaha' : 'holdem',
      leftInProfit: true,
    });
  }
// Le fiche rimaste ai bot tornano nel pool. Va fatto anche se il
  // riaccredito del giocatore fallisce: sono due contabilità
  // separate e una non deve trascinare l'altra.
  const botTotal = entry.room.botStacksTotal();
  if (botTotal > 0) {
    await returnToBotPool(botTotal).catch((error) => {
      console.error(
        `Rientro nel bankroll bot fallito (${botTotal} fiche):`,
        error,
      );
    });
  }
  // Il rake va scritto sulla sessione prima di chiuderla:
  // dopo la chiusura quella riga non è più la corrente e il
  // totale si perderebbe. Un fallimento qui non blocca il
  // riaccredito — le fiche del rake sono già uscite dagli
  // stack, questa è solo la registrazione contabile.
  const rake = entry.room.rakeTotal();
  if (rake > 0) {
    await recordRake(entry.sessionId, rake).catch((error) => {
      console.error(
        `Registrazione del rake fallita ` +
          `(${rake} fiche, sessione ${entry.sessionId}):`,
        error,
      );
    });
  }
  try {
    const returned = await closeTableSession(entry.sessionId, finalStack);
    console.log(
      `Tavolo chiuso per ${playerId}: riaccreditate ${returned} Z Coins`,
    );
    return returned;
  } catch (error) {
    console.error(
      `Riaccredito fallito per la sessione ${entry.sessionId} ` +
        `(giocatore ${playerId}, stack ${finalStack}):`,
      error,
    );
    return null;
  }
}

/* ── Interrogazioni ──────────────────────────────────────── */

export function getRoomByPlayer(playerId: PlayerId): Room | undefined {
  return rooms.get(playerId)?.room;
}

/** Il posto cash del giocatore, per la bacheca della Lounge. */
export function postoCash(playerId: PlayerId): { variant: Variant; buyIn: number } | null {
  const posto = rooms.get(playerId);
  return posto ? { variant: posto.variant, buyIn: posto.buyIn } : null;
}

export function activeRoomCount(): number {
  return rooms.size;
}

/** Stanze vive ma senza nessuno collegato, in attesa di rientro. */
export function waitingRoomCount(): number {
  let count = 0;
  for (const entry of rooms.values()) {
    if (entry.socketId === null) count += 1;
  }
  return count;
}

/**
 * Chiude tutte le stanze restituendo le fiche.
 *
 * Serve allo spegnimento del processo: un riavvio lascerebbe le
 * sessioni aperte nel database e le fiche fuori dal wallet, senza
 * nessuno a reclamarle.
 */
export async function closeAllRooms(): Promise<void> {
  const players = [...rooms.keys()];
  await Promise.allSettled([...uscite.values(), ...players.map((playerId) => closeRoom(playerId))]);
}

// I bot non ricevono emote e non cambiano strategia.
export function gestiCash(id: string, socket: string) {
  const entry = rooms.get(id);
  if (!entry || entry.socketId !== socket) return;
  return { tavolo: entry.room.roomId, collegati: [socket] };
}

// Percorso senza creazione, iscrizione, addebito o ricalcolo dello stack.
export function rientraCash(id: PlayerId, socketId: string, accessId: string, variant: Variant) {
  const posto = rooms.get(id);
  if (!posto || posto.accessId !== accessId || posto.variant !== variant) return false;
  cancelAbandonTimer(posto);
  riprendi(io, posto, socketId, accessId);
  return true;
}

export function attivoCash(id: PlayerId, socketId: string) {
  return rooms.get(id)?.socketId === socketId;
}
