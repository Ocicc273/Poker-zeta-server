/**
 * Poker Zeta — Contratto di rete fra client e Match Server
 *
 * Questo file è l'unico punto in cui sono definiti i nomi degli
 * eventi e la forma dei messaggi. Una copia identica vive nel
 * client in src/lib/table-protocol.ts: se le due divergono, il
 * tavolo smette di funzionare in modi difficili da diagnosticare.
 */

import type {
  ActionType,
  AvailableAction,
  Card,
  PlayerId,
  PlayerStatus,
  Street,
} from '../engine/index.js';

/* ── Eventi ──────────────────────────────────────────────── */

export const ClientEvent = {
  ResumeSeat: 'client:resume-seat',
  JoinTable: 'client:join-table',
  JoinTwister: 'client:join-twister',
  Action: 'client:action',
  NextHand: 'client:next-hand',
  LeaveTable: 'client:leave-table',
  ClaimRestartFund: 'client:claim-restart-fund',
  CreatePrivateTable: 'client:create-private-table',
  JoinPrivateTable: 'client:join-private-table',
  StartPrivateTable: 'client:start-private-table',
  LeavePrivateTable: 'client:leave-private-table',
  RechargePlayer: 'client:recharge-player',
} as const;

export const ServerEvent = {
  Welcome: 'server:welcome',
  SeatMoved: 'server:seat-moved',
  TableState: 'server:table-state',
  Error: 'server:error',
  TableClosed: 'server:table-closed',
  RestartFund: 'server:restart-fund',
  PrivateTableCreated: 'server:private-table-created',
} as const;

/* ── Messaggi dal client ─────────────────────────────────── */

export interface JoinTablePayload {
  accessId?: string;
  buyIn: number;
  /**
   * Variante richiesta. Assente equivale a 'holdem': i client
   * vecchi e ogni chiamata esistente continuano a sedersi a un
   * tavolo di Texas Hold'em.
   */
  variant?: 'holdem' | 'omaha';
  /**
   * Arena scelta nel Journey. Il server verifica che sia aperta a chi
   * chiede. Assente nei client vecchi, che usano la tappa attuale.
   */
  arena?: string;
}

export interface JoinTwisterPayload {
  accessId?: string;
  /** Scegliere uno dei livelli ammessi. */
  buyIn: number;
  /** Come nel cash: arena scelta, verificata dal server. */
  arena?: string;
}
export interface ActionPayload {
  requestId?: string;
  type: ActionType;
  amount?: number;
}

/* ── Messaggi dal server ─────────────────────────────────── */

export interface ActionLogEntry {
  id: number;
  playerId: PlayerId;
  text: string;
  street: Street;
  /** Tipo e importo permettono al client di scrivere la riga nella lingua scelta. */
  type?: ActionType;
  amount?: number;
}


export interface ShowdownHandView {
  playerId: PlayerId;
  variant: 'holdem' | 'omaha';
  description: string;
  cards: readonly Card[];
  usedHoleCards: readonly Card[];
  usedCommunityCards: readonly Card[];
}

export interface SettledPotView {
  index: number;
  amount: number;
  uncalled: boolean;
}

export interface PayoutView {
  playerId: PlayerId;
  amount: number;
  fromPots?: readonly number[];
}

/**
 * Come il client vede un giocatore al tavolo.
 *
 * holeCards è null quando le carte non sono visibili a chi riceve
 * questa vista. holeCardCount resta valorizzato perché
 * l'interfaccia deve comunque disegnare il dorso delle carte.
 */
export interface PlayerView {
  /** Solo allestimento di prova, convalidato dal server, uguale per tutta la sessione. */
  tenuta?: { modello: string; dorso: string | null; visiera?: boolean };
  playerId: PlayerId;
  name: string;
  seat: number;
  stack: number;
  committedThisStreet: number;
  status: PlayerStatus;
  isDealer: boolean;
  isBot: boolean;
  holeCards: readonly Card[] | null;
  holeCardCount: number;
}

/**
 * Lo stato del tavolo come viene trasmesso.
 *
 * È una proiezione, non lo stato interno: il motore lavora con una
 * struttura più ricca che resta sul server.
 */
export interface TableView {
  /** Risultato e cinque carte scelte dal Match Server; assenti sui server precedenti. */
  showdown?: readonly ShowdownHandView[];
  winnerIds?: readonly PlayerId[];
  /** Solo piatti finali riconciliati con gli accrediti, mai gli aventi diritto. */
  settledPots?: readonly SettledPotView[];
  handId: string | null;
  street: Street | null;
  communityCards: readonly Card[];
  pot: number;
  currentBet: number;
  toActPlayerId: PlayerId | null;
  yourPlayerId: PlayerId;
  players: readonly PlayerView[];
  availableActions: readonly AvailableAction[];
  isYourTurn: boolean;
  /**
   * Millisecondi rimasti a CHI DEVE AGIRE, chiunque sia. null se
   * nessuno deve agire. Nei tavoli contro bot vale solo per il
   * proprio turno, nei tavoli privati per il turno di chiunque.
   */
  turnMillisLeft: number | null;
  isHandComplete: boolean;
  canStartNextHand: boolean;
  isBusted: boolean;
  payouts: readonly PayoutView[];
  blinds: { smallBlind: number; bigBlind: number; ante: number };
  log: readonly ActionLogEntry[];
  /**
   * Fiche trattenute dal rake in questo tavolo dall'apertura.
   *
   * Presente solo nei tavoli privati e solo per chi ospita: serve
   * a sapere quanto si è consumato il tavolo e decidere quando
   * ricaricare. Altrove è null o assente.
   */
  privateRakeTotal?: number | null;
  /**
   * Quale tavolo è. Oggi se ne gioca uno alla volta, quindi il
   * client può ignorarlo: esiste perché il giorno del multi-table
   * il contratto di rete non vada riscritto.
   */
  tableId?: string;
  /** Che partita è: decide quale schermata il client deve mostrare. */
  format?: 'cash' | 'twister' | 'private'| 'omaha' | 'tournament';
  /** Solo nel Twister: il moltiplicatore estratto dal server. */
  twisterMultiplier?: number | null;
  /** Quota di iscrizione realmente accettata, anche al rientro. */
  twisterBuyIn?: number;
  /** Metadati dei tavoli privati, usati per lobby e reconnect. */
  privateTable?: {
    clubPhase3?: boolean;
    code: string;
    hostId: PlayerId;
    maxSeats: number;
    startingStack: number;
    phase: 'lobby' | 'playing';
    connectedPlayerIds: readonly PlayerId[];
    revision: number;
    /** Regole del tavolo Amici. Assenti nei server precedenti. */
    clubId?: string;
    tableName?: string;
    /** 'poker-lounge' oppure l'arena scelta da chi ospita. Vale solo per questo tavolo. */
    arena?: string;
    hands?: number;
    turnSeconds?: number;
    rakePercent?: number;
    stackRange?: { min: number; max: number };
    raise?: {
      /** Zero: bui fissi. */
      every: number;
      /** Mani ancora da distribuire ai bui attuali: zero, dalla prossima. */
      next: { smallBlind: number; bigBlind: number; tra: number } | null;
      last: { smallBlind: number; bigBlind: number };
    };
    reserve?: {
      seconds: number;
      every: number;
      /** Chi è di turno sta consumando la riserva. */
      active: boolean;
      left: Readonly<Record<PlayerId, number>>;
    } | null;
    /** Uscite prenotate: il posto si libera a fine mano. */
    leaving?: readonly PlayerId[];
  };
}

export interface ServerErrorPayload {
  message: string;
  /** Codice stabile, da tradurre. Assente nei server precedenti. */
  codice?: string;
  /** Valori da inserire nel testo tradotto. */
  parametri?: Record<string, string | number>;
}

export interface TableClosedPayload {
  reason: string;
  /** Codice stabile, da tradurre. Assente nei server precedenti. */
  codice?: string;
}

/**
 * Esito della richiesta del fondo di ripartenza.
 *
 * granted a zero NON è un errore: significa che il giocatore non
 * ne ha diritto adesso, perché l'ha già ricevuto nelle ultime 24
 * ore o perché il saldo è sopra la soglia. Il messaggio serve al
 * client per dirlo senza doverlo dedurre.
 */
export interface RestartFundPayload {
  granted: number;
  message: string;
  codice?: string;
  parametri?: Record<string, string | number>;
}

/* ── Messaggi dei tavoli privati ─────────────────────────── */

export interface CreatePrivateTablePayload {
  smallBlind?: number;
  bigBlind?: number;
  initialStacks?: Record<string, number>;
  clubId?: string;
  tableName?: string;
  gameMode?: 'holdem';
  /** Identifica una richiesta di creazione anche dopo refresh. */
  requestId?: string;
  maxSeats: number;
  /** Da 0 a 6 a passi interi. Fuori scala il server rifiuta. */
  rakePercent: number;
  /** Sala scelta: 'poker-lounge' oppure un'arena sbloccata da chi ospita. */
  arena?: string;
  turnSeconds?: number;
  reserveSeconds?: number;
  reserveEvery?: number;
  /** Mani fra un livello di bui e il successivo. Zero: bui fissi. */
  raiseEvery?: number;
  /** Accrediti ammessi a questo tavolo, fra 20 e 300 fiches. */
  minStack?: number;
  maxStack?: number;
}

export interface JoinPrivateTablePayload {
  code: string;
}

export interface RechargePlayerPayload {
  requestId?: string;
  playerId: PlayerId;
  stack: number;
}

/** Il codice da condividere. Arriva solo a chi ha creato il tavolo. */
export interface PrivateTableCreatedPayload {
  code: string;
}

