import { showdownView } from './showdown-view.js';
import { startHand, applyAction, getAvailableActions, isHandComplete, currentPotTotal,
  ActionType, PlayerStatus, type HandState, type TableConfig } from '../engine/index.js';
import { runOutForcedAllIn } from '../engine/hand-state.js';
import { TOURNAMENT, tournamentBlinds } from './tournament-config.js';
import type { TournamentPlayer, TournamentAction } from './tournament-protocol.js';
import type { TableView } from './protocol.js';
import type { EventoProgresso } from '../journey/progress.js';

// Il timer esterno chiama tick: la stanza è testabile senza rete, database o timer reali.
export class TournamentRoom {
  readonly players: TournamentPlayer[];
  hand: HandState | null = null;
  version = 0;
  deadline: number | null = null;
  nextHandAt: number;
  winner: string | null = null;
  private dealer = 0;
  private handNumber = 0;
  private handStacks = new Map<string, number>();
  private turnKey = '';
  /** Chi ha agito nella mano in corso e chi almeno una volta nel torneo. */
  private agito = new Set<string>();
  private scaduti = new Set<string>();
  readonly presenti = new Set<string>();

  constructor(readonly id: string, players: { id: string; name: string }[], readonly startedAt: number,
    private readonly mano?: (e: EventoProgresso) => void) {
    if (players.length < TOURNAMENT.minPlayers || players.length > TOURNAMENT.maxPlayers || new Set(players.map(p => p.id)).size !== players.length) {
      throw new Error('Numero di iscritti non valido.');
    }
    this.players = players.map((p, seat) => ({ ...p, seat, stack: TOURNAMENT.startingStack, place: null }));
    this.nextHandAt = startedAt;
  }

  tick(now: number): boolean {
    if (this.winner) return false;
    if ((!this.hand || isHandComplete(this.hand)) && now >= this.nextHandAt) {
      const alive = this.players.filter(p => p.stack > 0);
      while (!alive.some(p => p.seat === this.dealer)) this.dealer = (this.dealer + 1) % this.players.length;
      const config: TableConfig = { maxSeats: TOURNAMENT.maxPlayers, variant: 'holdem', structure: 'no-limit', blinds: tournamentBlinds(now - this.startedAt) };
      this.handStacks = new Map(alive.map(p => [p.id, p.stack]));
      this.hand = runOutForcedAllIn(startHand(`${this.id}-${++this.handNumber}`, config,
        alive.map(p => ({ playerId: p.id, seat: p.seat, stack: p.stack })), this.dealer));
      this.afterAction(now);
      return true;
    }
    if (this.hand && !isHandComplete(this.hand) && this.deadline !== null && now >= this.deadline) {
      const actions = getAvailableActions(this.hand);
      this.scaduti.add(this.hand.toActPlayerId!);
      this.muovi(this.hand.toActPlayerId!, { id: this.id, handId: this.hand.handId, version: this.version,
        type: actions.some(a => a.type === ActionType.Check) ? ActionType.Check : ActionType.Fold }, now);
      return true;
    }
    return false;
  }

  act(playerId: string, action: TournamentAction, now: number): void {
    this.muovi(playerId, action, now, true);
  }

  private muovi(playerId: string, action: TournamentAction, now: number, scelta = false): void {
    if (!this.hand || this.winner || isHandComplete(this.hand) || action.id !== this.id ||
      action.handId !== this.hand.handId || action.version !== this.version || this.hand.toActPlayerId !== playerId) {
      throw new Error('Turno non più valido: attendi lo stato aggiornato.');
    }
    this.hand = applyAction(this.hand, { playerId, type: action.type, amount: action.amount });
    if (scelta) { this.agito.add(playerId); this.presenti.add(playerId); }
    this.afterAction(now);
  }

  private afterAction(now: number): void {
    const hand = this.hand!;
    this.version++;
    if (isHandComplete(hand)) {
      for (const { playerId } of hand.players) if (this.agito.has(playerId) || !this.scaduti.has(playerId))
        this.mano?.({ eventId: `${hand.handId}:${playerId}`, userId: playerId, mode: 'tournaments', handsPlayed: 1,
          handsWon: hand.payouts.some(p => p.playerId === playerId && p.amount > 0) ? 1 : 0 });
      this.agito.clear(); this.scaduti.clear();
      const before = this.players.filter(p => p.place === null).length;
      for (const p of hand.players) this.players.find(x => x.id === p.playerId)!.stack = p.stack;
      // Eliminazioni simultanee: stack a inizio mano, poi posto (regola pubblicata in lobby).
      const out = this.players.filter(p => p.place === null && p.stack === 0)
        .sort((a, b) => this.handStacks.get(a.id)! - this.handStacks.get(b.id)! || b.seat - a.seat);
      out.forEach((p, i) => { p.place = before - i; });
      const alive = this.players.filter(p => p.stack > 0);
      if (alive.length === 1) { alive[0]!.place = 1; this.winner = alive[0]!.id; }
      this.deadline = null;
      this.turnKey = '';
      this.nextHandAt = now + TOURNAMENT.betweenHandsMs;
      this.dealer = (this.dealer + 1) % this.players.length;
    } else {
      const key = `${hand.handId}:${hand.street}:${hand.toActPlayerId}`;
      if (key !== this.turnKey) { this.turnKey = key; this.deadline = now + TOURNAMENT.turnMs; }
    }
  }

  view(viewer: string, now: number): TableView | null {
    return tournamentHandView(this.id, this.players, this.hand, this.deadline, viewer, now);
  }
}

/** Proiezione condivisa: nessun mazzo o carta privata di altri giocatori. */
export function tournamentHandView(id: string, players: TournamentPlayer[], hand: HandState | null,
  deadline: number | null, viewer: string, now: number): TableView | null {
    if (!hand || !players.some(p => p.id === viewer)) return null;
    const complete = isHandComplete(hand);
    const result = showdownView(hand);
    const revealedIds = new Set(result.showdown.map(p => p.playerId));
    return {
      ...result,
      tableId: id, format: 'tournament', handId: hand.handId, street: hand.street,
      communityCards: hand.communityCards, pot: currentPotTotal(hand), currentBet: hand.currentBet,
      toActPlayerId: hand.toActPlayerId, yourPlayerId: viewer,
      players: players.map(p => {
        const state = hand.players.find(x => x.playerId === p.id);
        const visible = p.id === viewer || revealedIds.has(p.id);
        return { playerId: p.id, name: p.name, seat: p.seat, stack: state?.stack ?? p.stack,
          committedThisStreet: state?.committedThisStreet ?? 0, status: state?.status ?? PlayerStatus.SittingOut,
          isDealer: p.seat === hand.dealerSeat, isBot: false,
          holeCards: visible ? state?.holeCards ?? [] : null, holeCardCount: state?.holeCards.length ?? 0 };
      }),
      availableActions: !complete && hand.toActPlayerId === viewer ? getAvailableActions(hand) : [],
      isYourTurn: !complete && hand.toActPlayerId === viewer,
      turnMillisLeft: deadline === null ? null : Math.max(0, deadline - now),
      isHandComplete: complete, canStartNextHand: false,
      isBusted: players.find(p => p.id === viewer)!.stack === 0,
      payouts: complete ? hand.payouts : [], blinds: hand.config.blinds, log: [],
    };
}
