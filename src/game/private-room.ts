import { runOutForcedAllIn } from '../engine/hand-state.js';
import { showdownView } from './showdown-view.js';
/**
 * Poker Zeta — Stanza privata fra amici
 *
 * Affianca Room senza sostituirla. Room regge un umano e due bot ed
 * è il tavolo che oggi funziona: non va toccato. Qui gli umani sono
 * da due a sei e di bot non ce n'è nessuno.
 *
 * ECONOMIA SEPARATA — la scelta che governa tutto il file.
 * Le fiche di un tavolo privato NON vengono dal wallet e non ci
 * tornano: le carica chi ospita, quanto vuole. Il motivo non è
 * comodità ma sicurezza: fiche che entrano ed escono dal wallet in
 * una stanza chiusa fra amici sarebbero un canale di trasferimento
 * di valore — mi siedo, ti passo tutto foldando, tu esci col mio.
 * Qui quel canale non esiste. La ricompensa vera è l'XP.
 *
 * Il rake esiste ma è un regolatore di ritmo deciso da chi ospita,
 * da 0 a 6 per cento: le fiche trattenute spariscono, non vanno a
 * nessuno. Il conto serve solo a sapere quando ricaricare.
 *
 * Le tre differenze tecniche rispetto a Room:
 * 1. La vista si costruisce PER OGNI giocatore: ognuno vede solo le
 *    proprie carte.
 * 2. Il conto alla rovescia vale per chiunque debba agire.
 * 3. Chi arriva a mano iniziata aspetta la successiva.
 */

import {
  applyAction,
  currentPotTotal,
  getAvailableActions,
  isHandComplete,
  startHand,
  ActionType,
  PlayerStatus,
  type ActionType as ActionTypeT,
  type HandState,
  type PlayerId,
  type Street,
  type TableConfig,
} from '../engine/index.js';

import { deriveTableConfig, MAX_SEATS_PRIVATE } from './table-config.js';
import { chargeRake, rakeableTotal } from './rake.js';

import type { ActionLogEntry, PlayerView, TableView } from './protocol.js';

/** Tempo concesso per agire se il tavolo non ne sceglie uno. */
const TURN_MS = 25_000;

/**
 * Pausa fra una mano e l'altra.
 *
 * Nei tavoli contro bot la mano successiva la chiede il giocatore.
 * Qui non si può: aspettare che tutti e sei premano un pulsante
 * significa che chi si distrae blocca il tavolo. Parte da sola, e
 * la pausa serve a leggere il risultato.
 */
const NEXT_HAND_MS = 6_000;

/** Sotto questo numero la mano non parte. */
const MIN_PLAYERS = 2;

/** Tetto alla percentuale trattenuta, imposto dal server. */
const MAX_RAKE_PERCENT = 6;

interface Seduto {
  playerId: PlayerId;
  name: string;
  seat: number;
  stack: number;
}

export interface PrivateRoomOptions {
  /** Solo Club: bui in unità intere da 0,01 chip e coda dei timer. */
  clubBlinds?: TableConfig['blinds'];
  dispatch?: (operation: () => void) => void;
  /** Secondi per agire, riserva personale e mani dopo cui torna piena. */
  tempi?: { turno: number; riserva: number; ripristino: number };
  /**
   * Bui incrementali. Il livello discende dalle mani concluse e si
   * applica all'inizio della mano successiva; l'ultimo è il limite.
   */
  progressione?: { livelli: readonly { smallBlind: number; bigBlind: number }[]; inizio: number; ogni: number };
  /** Mani già concluse, per riprendere livello e riserva dopo un riavvio. */
  mani?: number;
  /** Il codice del tavolo fa da identificativo. */
  code: string;
  /** Chi ha creato il tavolo: decide ricariche e impostazioni. */
  hostId: PlayerId;
  /** Serve solo a ricavare i bui dal livello scelto. */
  buyIn: number;
  maxSeats?: number;
  /** Percentuale trattenuta da ogni piatto, da 0 a 6. */
  rakePercent?: number;
  /** Fiche iniziali mostrate nella lobby e usate per le ricariche. */
  startingStack?: number;
  /** Se true, la prima mano aspetta il comando dell'host. */
  manualStart?: boolean;
  /** Invia la vista a un singolo giocatore. */
  sendState: (playerId: PlayerId, view: TableView) => void;
  /** Comunica un errore a un singolo giocatore. */
  sendError: (playerId: PlayerId, message: string, code?: string) => void;
  /** Avvisa che il tavolo si è svuotato e va chiuso. */
  onEmpty?: () => void;
  /** Esito di una mano, per far avanzare le missioni. */
  onHandComplete?: (playerId: PlayerId, esito: { won: boolean; mano: number }) => void;
}

export class PrivateRoom {
  readonly code: string;

  private readonly hostId: PlayerId;
  private config: TableConfig;
  private readonly maxSeats: number;
  private readonly rakePercent: number;
  private readonly startingStack: number;
  private readonly manualStart: boolean;
  private readonly seduti = new Map<PlayerId, Seduto>();
  private readonly connected = new Set<PlayerId>();

  private readonly sendState: PrivateRoomOptions['sendState'];
  private readonly sendError: PrivateRoomOptions['sendError'];
  private readonly onEmpty?: () => void;
  private readonly onHandComplete?: PrivateRoomOptions['onHandComplete'];
  /** Chi ha deciso in questa mano e chi ha lasciato decidere al tempo. */
  private readonly agito = new Set<PlayerId>();
  private readonly scaduti = new Set<PlayerId>();

  private state: HandState | null = null;
  private log: ActionLogEntry[] = [];
  private logId = 0;
  private folded = new Set<PlayerId>();
  private dealerSeat = 0;

  private turnTimer: ReturnType<typeof setTimeout> | null = null;
  private turnDeadline: number | null = null;
  private turnOwner: PlayerId | null = null;
  private nextHandTimer: ReturnType<typeof setTimeout> | null = null;
  private nextHandDeadline: number | null = null;
  private heldTurn: { mossa: number; owner: PlayerId | null; deadline: number | null; riserva: boolean } | null = null;
  private heldNextDeadline: number | null = null;

  private closed = false;
  private rakeCollected = 0;
  private startRequested = false;
  // Parte dall'orologio: dopo un riavvio i client riconoscono come nuove le viste del tavolo ripreso.
  private revision = Date.now();
  private checkpointHeld = false;
  private readonly dispatch?: (operation: () => void) => void;
  private readonly chipScale: number;

  private readonly turnMs: number;
  private readonly riservaMs: number;
  private readonly ripristino: number;
  private readonly progressione?: PrivateRoomOptions['progressione'];
  private mani: number;
  /** Cambia a ogni azione accettata: due turni di fila dello stesso giocatore restano due turni. */
  private mossa = 0;
  private turnMossa = -1;
  private inRiserva = false;
  private readonly riserve = new Map<PlayerId, number>();
  /** Chi ha chiesto di uscire a mano aperta: non fa aspettare gli altri. */
  private readonly uscenti = new Set<PlayerId>();

  constructor(options: PrivateRoomOptions) {
    this.code = options.code;
    this.hostId = options.hostId;
    this.maxSeats = Math.min(
      options.maxSeats ?? MAX_SEATS_PRIVATE,
      MAX_SEATS_PRIVATE,
    );
    // Il tetto sta nel server e non nell'interfaccia: un client
    // modificato non deve poter prosciugare il tavolo.
    this.rakePercent = Math.min(
      MAX_RAKE_PERCENT,
      Math.max(0, options.rakePercent ?? 0),
    );
    this.startingStack = Math.max(0, Math.floor(options.startingStack ?? 0));
    this.manualStart = options.manualStart === true;
    this.startRequested = !this.manualStart;
    this.config = deriveTableConfig(options.buyIn, this.maxSeats).config;
    if (options.clubBlinds) this.config.blinds = { ...options.clubBlinds };
    this.dispatch = options.dispatch;
    this.chipScale = options.clubBlinds ? 100 : 1;
    this.turnMs = options.tempi ? options.tempi.turno * 1000 : TURN_MS;
    this.riservaMs = (options.tempi?.riserva ?? 0) * 1000;
    this.ripristino = options.tempi?.ripristino ?? 0;
    this.progressione = options.progressione;
    this.mani = options.mani ?? 0;
    this.config = { ...this.config, blinds: this.buiAttuali() };

    this.sendState = options.sendState;
    this.sendError = options.sendError;
    this.onEmpty = options.onEmpty;
    this.onHandComplete = options.onHandComplete;
  }

  /* ── Posti ─────────────────────────────────────────────── */

  private postoLibero(): number | null {
    const occupati = new Set([...this.seduti.values()].map((s) => s.seat));
    for (let i = 0; i < this.maxSeats; i++) {
      if (!occupati.has(i)) return i;
    }
    return null;
  }

  /**
   * Fa sedere un giocatore.
   *
   * Lo stack lo decide chi ospita: non c'è niente da addebitare.
   * Se una mano è in corso NON entra nella mano: giocherà dalla
   * successiva, come al tavolo vero.
   */
  siediti(playerId: PlayerId, name: string, stack: number): boolean {
    if (this.closed) return false;

    if (this.seduti.has(playerId)) {
      // Rientro dopo una disconnessione: il posto è ancora suo.
      // Chi era assente ha saltato la distribuzione: il ritorno può
      // essere proprio quello che mancava per la mano successiva.
      this.connected.add(playerId);
      this.broadcast();
      this.forseAvviaMano();
      return true;
    }

    const seat = this.postoLibero();
    if (seat === null) return false;

    this.seduti.set(playerId, {
      playerId,
      name,
      seat,
      stack: Math.max(0, Math.floor(stack)),
    });
    this.connected.add(playerId);
    this.revision += 1;
    this.broadcast();
    this.forseAvviaMano();
    return true;
  }

  /** Segna il socket del giocatore come caduto senza liberare il posto. */
  disconnetti(playerId: PlayerId): void {
    if (!this.seduti.has(playerId)) return;
    this.connected.delete(playerId);
    this.revision += 1;
    this.broadcast();
  }

  /** Avvia la prima mano: può farlo solo chi ospita. */
  avviaDaHost(playerId: PlayerId): boolean {
    if (playerId !== this.hostId) return false;
    if (this.closed) return false;
    if (this.state !== null && !isHandComplete(this.state)) return false;
    this.startRequested = true;
    this.broadcast();
    this.forseAvviaMano();
    return true;
  }

  /**
   * Uscita prenotata: il posto si libera a fine mano. Ai turni che
   * restano risponde subito il server, con check o fold.
   */
  prenotaUscita(playerId: PlayerId, esce = true): void {
    if (!this.seduti.has(playerId) || this.uscenti.has(playerId) === esce) return;
    if (esce) this.uscenti.add(playerId);
    else this.uscenti.delete(playerId);
    if (this.turnOwner === playerId) this.clearTurnTimer();
    this.revision += 1;
    this.broadcast();
  }

  /** Alza un giocatore dal tavolo. */
  alzati(playerId: PlayerId): boolean {
    if (!this.seduti.has(playerId)) return false;

    if (this.state && !isHandComplete(this.state)) {
      this.sendError(
        playerId,
        'Aspetta la fine della mano prima di lasciare il tavolo privato.',
        'MANO_IN_CORSO',
      );
      return false;
    }

    this.seduti.delete(playerId);
    this.connected.delete(playerId);
    this.uscenti.delete(playerId);
    this.riserve.delete(playerId);
    this.revision += 1;

    if (this.seduti.size === 0) {
      this.close();
      this.onEmpty?.();
      return true;
    }

    this.broadcast();
    return true;
  }

  /**
   * Ricarica le fiche di un giocatore. Solo chi ospita può farlo.
   *
   * Non si applica a mano in corso: cambiare lo stack mentre le
   * puntate sono vive confonderebbe il motore.
   */
  ricarica(richiedente: PlayerId, playerId: PlayerId, stack: number): boolean {
    if (richiedente !== this.hostId) return false;

    const seduto = this.seduti.get(playerId);
    if (!seduto || stack <= 0) return false;

    const state = this.state;
    if (state && !isHandComplete(state)) return false;

    seduto.stack = Math.floor(stack);
    this.broadcast();
    this.forseAvviaMano();
    return true;
  }

  /* ── Interrogazioni ────────────────────────────────────── */

  giocatoriSeduti(): number {
    return this.seduti.size;
  }

  giocatoriConnessi(): number {
    return this.connected.size;
  }

  playerIds(): PlayerId[] {
    return [...this.seduti.keys()];
  }

  haPosto(): boolean {
    return this.postoLibero() !== null;
  }

  eSeduto(playerId: PlayerId): boolean {
    return this.seduti.has(playerId);
  }

  rakeTotal(): number {
    return this.rakeCollected;
  }

  /** Blocca timer e trasmissioni fino al salvataggio contabile. */
  holdCheckpoint(): void {
    if (!this.checkpointHeld) {
      this.heldTurn = { mossa: this.turnMossa, owner: this.turnOwner, deadline: this.turnDeadline, riserva: this.inRiserva };
      this.heldNextDeadline = this.nextHandDeadline;
    }
    this.checkpointHeld = true;
    this.clearTurnTimer();
    this.clearNextHandTimer();
  }

  resumeCheckpoint(): void {
    this.checkpointHeld = false;
    this.broadcast();
    this.forseAvviaMano();
    this.heldTurn = null;
    this.heldNextDeadline = null;
  }

  handInProgress(): boolean {
    return this.state !== null && !isHandComplete(this.state);
  }
  checkpointPending(): boolean { return this.checkpointHeld; }
  maniConcluse(): number { return this.mani; }
  eCollegato(playerId: PlayerId): boolean { return this.connected.has(playerId); }
  inLobby(): boolean { return this.state === null && !this.startRequested; }

  /* ── Bui ───────────────────────────────────────────────── */

  private livello(): number {
    const p = this.progressione;
    if (!p) return -1;
    return Math.min(p.livelli.length - 1, p.inizio + (p.ogni > 0 ? Math.floor(this.mani / p.ogni) : 0));
  }

  /** Bui della prossima mano da distribuire. */
  private buiAttuali(): TableConfig['blinds'] {
    const l = this.progressione?.livelli[this.livello()];
    return l ? { ...this.config.blinds, smallBlind: l.smallBlind, bigBlind: l.bigBlind } : this.config.blinds;
  }

  /**
   * Il prossimo cambio, oppure null se i bui sono fissi o al limite.
   * `tra` conta le mani ancora da distribuire ai bui attuali: zero
   * significa dalla prossima.
   */
  private prossimiBui(): { smallBlind: number; bigBlind: number; tra: number } | null {
    const p = this.progressione;
    if (!p || p.ogni <= 0) return null;
    const ora = this.livello();
    const attuale = p.livelli[ora]!;
    if (!this.handInProgress() && attuale.bigBlind !== this.config.blinds.bigBlind)
      return { smallBlind: attuale.smallBlind, bigBlind: attuale.bigBlind, tra: 0 };
    const dopo = p.livelli[ora + 1];
    if (!dopo) return null;
    return { smallBlind: dopo.smallBlind, bigBlind: dopo.bigBlind,
      tra: p.ogni - (this.mani % p.ogni) - (this.handInProgress() ? 1 : 0) };
  }

  bui() { return { attuali: this.state ? this.config.blinds : this.buiAttuali(), prossimi: this.prossimiBui() }; }
  riepilogo(): { playerId: PlayerId; name: string; collegato: boolean }[] {
    return [...this.seduti.values()].sort((a, b) => a.seat - b.seat)
      .map(s => ({ playerId: s.playerId, name: s.name, collegato: this.connected.has(s.playerId) }));
  }

  /** Riserva rimasta a un giocatore, compresa quella che sta usando. */
  private riservaDi(playerId: PlayerId): number {
    if (this.uscenti.has(playerId)) return 0;
    if (this.inRiserva && this.turnOwner === playerId && this.turnDeadline !== null)
      return Math.max(0, this.turnDeadline - Date.now());
    return this.riserve.get(playerId) ?? this.riservaMs;
  }

  /** A mano aperta le puntate tornano al proprietario se il processo cade. */
  accountingStacks(): { playerId: PlayerId; stack: number }[] {
    return [...this.seduti.values()].map(s => {
      const p = this.handInProgress() ? this.state?.players.find(p => p.playerId === s.playerId) : undefined;
      return { playerId: s.playerId, stack: p ? p.stack + p.committedTotal : s.stack };
    });
  }

  liveStacks(): { userId: PlayerId; currentUnits: number }[] {
    return [...this.seduti.values()].map(s => {
      const p = this.handInProgress() ? this.state?.players.find(p => p.playerId === s.playerId) : undefined;
      return { userId: s.playerId, currentUnits: p?.stack ?? s.stack };
    });
  }

  addAuthorizedChips(playerId: PlayerId, amount: number): boolean {
    const seat = this.seduti.get(playerId);
    if (!seat || this.handInProgress() || !Number.isSafeInteger(amount) || amount <= 0) return false;
    seat.stack += amount;
    this.revision += 1;
    this.broadcast();
    this.forseAvviaMano();
    return true;
  }

  close(): void {
    this.closed = true;
    this.clearTurnTimer();
    this.clearNextHandTimer();
  }

  /* ── Mani ──────────────────────────────────────────────── */

  private clearNextHandTimer(): void {
    if (this.nextHandTimer !== null) {
      clearTimeout(this.nextHandTimer);
      this.nextHandTimer = null;
    }
    this.nextHandDeadline = null;
  }

  /**
   * Avvia la mano successiva se ci sono le condizioni.
   *
   * Ci si arriva da tre strade — arriva un giocatore, ne esce uno,
   * la mano finisce — e senza queste guardie se ne aprirebbero due
   * insieme.
   */
  private forseAvviaMano(): void {
    if (this.checkpointHeld) return;
    if (this.closed) return;
    if (!this.startRequested) return;
    if (this.state !== null && !isHandComplete(this.state)) return;
    if (this.nextHandTimer !== null) return;

    if (this.pronti().length < MIN_PLAYERS) return;

    const attesa = this.heldNextDeadline === null ? (this.state === null ? 1_500 : NEXT_HAND_MS) :
      Math.max(0, this.heldNextDeadline - Date.now());
    this.nextHandDeadline = Date.now() + attesa;

    this.nextHandTimer = setTimeout(() => {
      this.nextHandTimer = null;
      this.nextHandDeadline = null;
      if (this.dispatch) this.dispatch(() => this.avviaMano());
      else this.avviaMano();
    }, attesa);
  }

  /** Chi ha fiches ed è collegato. Un assente conserva posto e stack e salta la mano. */
  private pronti(): Seduto[] {
    return [...this.seduti.values()].filter((s) =>
      s.stack > 0 && this.connected.has(s.playerId) && !this.uscenti.has(s.playerId));
  }

  private avviaMano(): void {
    if (this.closed) return;

    const partecipanti = this.pronti()
      .map((s) => ({ playerId: s.playerId, seat: s.seat, stack: s.stack }))
      .sort((a, b) => a.seat - b.seat);

    if (partecipanti.length < MIN_PLAYERS) {
      this.broadcast();
      return;
    }

    // Il bottone deve stare su un posto occupato da chi gioca
    // questa mano, altrimenti startHand solleva.
    const occupati = partecipanti.map((p) => p.seat);
    let guard = 0;
    while (!occupati.includes(this.dealerSeat) && guard < this.maxSeats) {
      this.dealerSeat = (this.dealerSeat + 1) % this.maxSeats;
      guard += 1;
    }

    // Il nuovo livello e la riserva piena valgono da questa mano, mai a metà.
    this.config = { ...this.config, blinds: this.buiAttuali() };
    if (this.ripristino > 0 && this.mani % this.ripristino === 0) this.riserve.clear();

    try {
      this.state = startHand(
        `${this.code}-${Date.now()}`,
        this.config,
        partecipanti,
        this.dealerSeat,
      );
      this.log = [];
      this.logId = 0;
      this.folded = new Set();
      this.mossa += 1;
      this.revision += 1;
    } catch (error) {
      this.diffondiErrore(
        `Impossibile avviare la mano: ${(error as Error).message}`,
      );
      return;
    }

    const avvio = runOutForcedAllIn(this.state);
    if (avvio === this.state) this.broadcast();
    // I bui possono esaurire l'ultimo stack in gioco: nessuna azione da attendere.
    else this.registra(avvio);
  }

  /* ── Azioni ────────────────────────────────────────────── */

  azione(playerId: PlayerId, type: ActionTypeT, amount?: number): void {
    if (this.closed) return;

    const state = this.state;
    if (!state) {
      this.sendError(playerId, 'Nessuna mano in corso.', 'NESSUNA_MANO');
      return;
    }
    if (isHandComplete(state)) {
      this.sendError(playerId, 'La mano è conclusa.', 'NESSUNA_MANO');
      return;
    }
    // Il turno lo decide il server: che il client abbia mostrato o
    // meno i pulsanti non conta.
    if (state.toActPlayerId !== playerId) {
      this.sendError(playerId, 'Non è il tuo turno.', 'NON_IL_TUO_TURNO');
      return;
    }

    this.agito.add(playerId);
    this.applicaEDiffondi(playerId, type, amount);
  }

  private applicaEDiffondi(
    playerId: PlayerId,
    type: ActionTypeT,
    amount?: number,
  ): void {
    const current = this.state;
    if (!current) return;

    let next: HandState;
    try {
      next = applyAction(current, { type, playerId, amount });
    } catch (error) {
      // Azione rifiutata: lo stato resta quello di prima e il conto
      // alla rovescia continua, perché il turno non è consumato.
      this.sendError(playerId, (error as Error).message, 'AZIONE_RIFIUTATA');
      this.broadcast();
      return;
    }

    this.appendLog(playerId, type, amount, current.street);

    if (type === ActionType.Fold) {
      this.folded.add(playerId);
    }

    this.registra(next);
  }

  private registra(next: HandState): void {
    // Il rake si trattiene PRIMA che gli stack finiscano nei posti.
    if (isHandComplete(next)) {
      next = this.trattieniRake(next);
    }

    this.state = next;
    this.mossa += 1;
    this.revision += 1;

    if (isHandComplete(next)) {
      this.mani += 1;
      for (const p of next.players) {
        const seduto = this.seduti.get(p.playerId);
        if (seduto) seduto.stack = p.stack;
      }

      this.dealerSeat = (this.dealerSeat + 1) % this.maxSeats;
      this.clearTurnTimer();
      this.registraMissioni(next);
      this.forseAvviaMano();
    }

    this.broadcast();
  }

  /* ── Missioni ──────────────────────────────────────────── */

  private registraMissioni(next: HandState): void {
    // Una mano lasciata scadere per intero non è giocata.
    const assenti = new Set([...this.scaduti].filter((id) => !this.agito.has(id)));
    this.agito.clear();
    this.scaduti.clear();
    if (!this.onHandComplete) return;

    for (const p of next.players) {
      if (!this.seduti.has(p.playerId) || assenti.has(p.playerId)) continue;

      const vinta = next.payouts.find((x) => x.playerId === p.playerId);
      try {
        this.onHandComplete(p.playerId, {
          won: vinta !== undefined && vinta.amount > 0,
          mano: this.mani,
        });
      } catch (error) {
        // Le missioni non devono poter far cadere una mano.
        console.error(`Missioni fallite nel tavolo ${this.code}:`, error);
      }
    }
  }

  /* ── Rake ──────────────────────────────────────────────── */

  /**
   * Trattiene la percentuale decisa da chi ospita.
   *
   * Due regole tenute dai tavoli veri, senza le quali un tavolo al
   * sei per cento si prosciuga in una serata: niente rake se la
   * mano finisce prima del flop, e niente rake su un piatto non
   * conteso. Si rastrella solo la parte CONTESA: quello che nessuno
   * ha pareggiato torna a chi l'ha messo e non è mai stato in gioco.
   */
  private trattieniRake(next: HandState): HandState {
    if (this.rakePercent <= 0) return next;

    const amounts = next.players.map((p) => p.committedTotal);
    const conteso = rakeableTotal(amounts);
    const contestato = amounts.filter((a) => a > 0).length >= 2;
    const vistoFlop = next.communityCards.length >= 3;

    if (!contestato || !vistoFlop || conteso <= 0) return next;

    const rake = Math.floor((conteso * this.rakePercent) / 100);
    if (rake <= 0) return next;

    const { charges, taken } = chargeRake(
      next.payouts.map((p) => ({ playerId: p.playerId, amount: p.amount })),
      rake,
    );

    if (taken <= 0) return next;

    const charged = new Map(charges.map((c) => [c.playerId, c.amount]));

    const players = next.players.map((p) => {
      const fee = charged.get(p.playerId) ?? 0;
      return fee > 0 ? { ...p, stack: p.stack - fee } : p;
    });

    const payouts = next.payouts.map((p) => {
      const fee = charged.get(p.playerId) ?? 0;
      return fee > 0 ? { ...p, amount: p.amount - fee } : p;
    });

    this.rakeCollected += taken;

    return { ...next, players, payouts };
  }

  /* ── Conto alla rovescia ───────────────────────────────── */

  private clearTurnTimer(): void {
    if (this.turnTimer !== null) {
      clearTimeout(this.turnTimer);
      this.turnTimer = null;
    }
    // Della riserva si consuma solo il tempo davvero passato.
    if (this.inRiserva && this.turnOwner !== null)
      this.riserve.set(this.turnOwner, this.riservaDi(this.turnOwner));
    this.inRiserva = false;
    this.turnDeadline = null;
    this.turnOwner = null;
    this.turnMossa = -1;
  }

  /**
   * Allinea il conto alla rovescia a chi deve agire.
   *
   * Diversamente da Room, qui il turno passa di giocatore in
   * giocatore: quando cambia, il conto riparte. Se restasse fermo,
   * il secondo erediterebbe il tempo consumato dal primo. Riparte
   * anche se tocca di nuovo alla stessa persona, come al buio che
   * chiude il giro e apre quello dopo in testa a testa.
   */
  private aggiornaTurnTimer(): void {
    const state = this.state;
    const chi = state && !isHandComplete(state) ? state.toActPlayerId : null;

    if (chi === null) {
      this.clearTurnTimer();
      return;
    }

    if (this.turnTimer !== null && this.turnOwner === chi && this.turnMossa === this.mossa) return;

    this.clearTurnTimer();
    const fermo = this.heldTurn;
    const ripreso = fermo !== null && fermo.owner === chi && fermo.mossa === this.mossa && fermo.deadline !== null;
    this.turnOwner = chi;
    this.turnMossa = this.mossa;
    this.inRiserva = ripreso && fermo.riserva;
    this.turnDeadline = this.uscenti.has(chi) ? Date.now() + 400
      : ripreso ? fermo.deadline! : Date.now() + this.turnMs;
    this.attendiTurno(chi);
  }

  private attendiTurno(chi: PlayerId): void {
    this.turnTimer = setTimeout(() => {
      this.turnTimer = null;
      // Finito il tempo d'azione comincia la riserva, se ne resta.
      // Nessuna scrittura contabile: cambiano solo gli orologi.
      if (!this.closed && !this.inRiserva && this.riservaDi(chi) > 0) {
        this.turnDeadline = Date.now() + this.riservaDi(chi);
        this.inRiserva = true;
        this.attendiTurno(chi);
        this.revision += 1;
        this.broadcast();
        return;
      }
      if (this.dispatch) this.dispatch(() => this.scadutoIlTurno(chi));
      else this.scadutoIlTurno(chi);
    }, Math.max(0, this.turnDeadline! - Date.now()));
  }

  /**
   * Tempo scaduto: agisce il server.
   *
   * Check se non costa nulla, altrimenti fold. Un timeout non deve
   * mai impegnare fiche che il giocatore non ha scelto di mettere.
   */
  private scadutoIlTurno(atteso: PlayerId): void {
    if (this.closed) return;

    try {
      const state = this.state;
      if (!state || isHandComplete(state)) return;
      // Nel frattempo il turno può essere passato ad altri.
      if (state.toActPlayerId !== atteso) return;

      const available = getAvailableActions(state);
      if (available.length === 0) return;

      const ha = (t: ActionTypeT): boolean =>
        available.some((a) => a.type === t);

      const type = ha(ActionType.Check)
        ? ActionType.Check
        : ha(ActionType.Fold)
          ? ActionType.Fold
          : available[0]!.type;

      this.clearTurnTimer();
      this.sendError(atteso, 'Tempo scaduto.', 'TEMPO_SCADUTO');
      this.scaduti.add(atteso);
      this.applicaEDiffondi(atteso, type);
    } catch (error) {
      console.error(`Timeout fallito nel tavolo ${this.code}:`, error);
    }
  }

  /* ── Registro ──────────────────────────────────────────── */

  private appendLog(
    playerId: PlayerId,
    type: ActionTypeT,
    amount: number | undefined,
    street: Street,
  ): void {
    this.logId += 1;
    this.log.push({
      id: this.logId,
      playerId,
      text: this.descrivi(playerId, type, amount),
      street,
      type,
      ...(amount === undefined ? {} : { amount }),
    });
  }

  private descrivi(
    playerId: PlayerId,
    type: ActionTypeT,
    amount: number | undefined,
  ): string {
    const name = this.seduti.get(playerId)?.name ?? playerId;
    const cifra = amount === undefined ? '' : (amount / this.chipScale).toLocaleString('it-IT');

    switch (type) {
      case ActionType.Fold:
        return `${name} passa`;
      case ActionType.Check:
        return `${name} bussa`;
      case ActionType.Call:
        return `${name} chiama`;
      case ActionType.Bet:
        return `${name} punta ${cifra}`;
      case ActionType.Raise:
        return `${name} rilancia a ${cifra}`;
      case ActionType.AllIn:
        return `${name} va all-in`;
      default:
        return `${name} agisce`;
    }
  }

  /* ── Trasmissione ──────────────────────────────────────── */

  /** Rimanda lo stato a un giocatore che si riattacca. */
  inviaA(playerId: PlayerId): void {
    if (this.closed || !this.seduti.has(playerId)) return;
    try {
      this.sendState(playerId, this.buildView(playerId));
    } catch (error) {
      console.error(`Proiezione fallita per ${playerId}:`, error);
    }
  }

  /**
   * Manda a ciascuno la SUA vista.
   *
   * È la differenza sostanziale con Room: sei viste diverse, perché
   * ognuno vede solo le proprie carte. Costruirne una sola e
   * mandarla a tutti significherebbe consegnare le carte altrui.
   */
  private broadcast(): void {
    if (this.checkpointHeld) return;
    if (this.closed) return;

    this.aggiornaTurnTimer();

    for (const playerId of this.seduti.keys()) {
      this.inviaA(playerId);
    }
  }

  private diffondiErrore(message: string): void {
    for (const playerId of this.seduti.keys()) {
      this.sendError(playerId, message);
    }
  }

  private buildView(viewerId: PlayerId): TableView {
    const state = this.state;
    const complete = state !== null && isHandComplete(state);
    const result = showdownView(state);
    const revealedIds = new Set(result.showdown.map(p => p.playerId));

    const players: PlayerView[] = [...this.seduti.values()]
      .sort((a, b) => a.seat - b.seat)
      .map((seduto) => {
        const inMano = state?.players.find(
          (p) => p.playerId === seduto.playerId,
        );
        const isSelf = seduto.playerId === viewerId;
        const holeCards = inMano?.holeCards ?? [];

        // Qui avviene la censura: le carte esistono nello stato del
        // server ma entrano nel messaggio solo se sono di chi
        // guarda, o a mano conclusa per chi non ha passato.
        const visible = isSelf || revealedIds.has(seduto.playerId);

        return {
          playerId: seduto.playerId,
          name: seduto.name,
          seat: seduto.seat,
          stack: complete ? seduto.stack : inMano?.stack ?? seduto.stack,
          committedThisStreet: inMano?.committedThisStreet ?? 0,
          status: inMano?.status ?? PlayerStatus.SittingOut,
          isDealer: seduto.seat === (state?.dealerSeat ?? this.dealerSeat),
          // Nei tavoli privati sono tutte persone.
          isBot: false,
          holeCards: visible ? holeCards : null,
          holeCardCount: holeCards.length,
        };
      });

    const tocca =
      state !== null && !complete && state.toActPlayerId === viewerId;
    const mioStack = this.seduti.get(viewerId)?.stack ?? 0;

    return {
      ...result,
      handId: state?.handId ?? null,
      street: state?.street ?? null,
      communityCards: state?.communityCards ?? [],
      pot: state ? currentPotTotal(state) : 0,
      currentBet: state?.currentBet ?? 0,
      toActPlayerId: state?.toActPlayerId ?? null,
      yourPlayerId: viewerId,
      players,
      availableActions: tocca && state ? getAvailableActions(state) : [],
      isYourTurn: tocca,
      // Il tempo è di CHI STA AGENDO, chiunque sia: al tavolo si
      // vede l'orologio dell'avversario, ed è quello che rende viva
      // l'attesa.
      turnMillisLeft:
        this.turnDeadline !== null
          ? Math.max(0, this.turnDeadline - Date.now())
          : null,
      isHandComplete: complete,
      // Qui la mano successiva parte da sola: nessun pulsante.
      canStartNextHand: false,
      // Nel privato non esiste il fondo di ripartenza: chi finisce
      // le fiche aspetta che chi ospita lo ricarichi.
      isBusted: false,
      payouts: complete ? (state?.payouts ?? []) : [],
      // Prima della prima mano valgono quelli del livello iniziale.
      blinds: state ? this.config.blinds : this.buiAttuali(),
      log: this.log,
      // Il conto del rake lo vede solo chi ospita: agli altri non
      // serve, e mostrarlo darebbe l'idea sbagliata che qualcuno ci
      // stia guadagnando.
      privateRakeTotal: viewerId === this.hostId ? this.rakeCollected : null,
      tableId: this.code,
      format: 'private',
      privateTable: {
        code: this.code,
        hostId: this.hostId,
        maxSeats: this.maxSeats,
        startingStack: this.startingStack,
        phase: this.state === null && !this.startRequested ? 'lobby' : 'playing',
        connectedPlayerIds: [...this.connected],
        revision: this.revision,
        ...(this.progressione ? {
          hands: this.mani,
          leaving: [...this.uscenti],
          turnSeconds: this.turnMs / 1000,
          rakePercent: this.rakePercent,
          raise: { every: this.progressione.ogni, next: this.prossimiBui(),
            last: this.progressione.livelli.at(-1)! },
          reserve: this.riservaMs > 0 ? { seconds: this.riservaMs / 1000, every: this.ripristino,
            active: this.inRiserva,
            left: Object.fromEntries([...this.seduti.keys()].map(id => [id, Math.ceil(this.riservaDi(id) / 1000)])) } : null,
        } : {}),
      },
      // Silenzia l'avviso: mioStack serve solo a documentare che
      // qui non si va mai "busted".
      ...(mioStack < 0 ? {} : {}),
    };
  }
}

