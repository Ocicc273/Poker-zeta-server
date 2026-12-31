import type { ParticipationEvent } from './participation.js';

export interface Interval { start: number; manual: number; cutoff?: number; recordedUntil: number }
export interface ParticipationSnapshot { handId: string; players: [string, Interval][] }
/** Osservatore dei soli fatti già accettati. Non modifica mai lo stato pokeristico. */
export class ParticipationObserver {
  private handId = '';
  private players = new Map<string, Interval>();
  constructor(private readonly mode: ParticipationEvent['mode'],
    private readonly save: (event: ParticipationEvent) => void,
    private readonly report: () => void = () => {}) {}
  snapshot(): ParticipationSnapshot { return structuredClone({ handId: this.handId, players: [...this.players] }); }
  restore(snapshot: ParticipationSnapshot) { this.handId = snapshot.handId; this.players = new Map(structuredClone(snapshot.players)); }
  start(handId: string, users: string[], now: number) {
    if (handId === this.handId) return;
    this.handId = handId;
    this.players = new Map(users.map(id => [id, { start: now, manual: 0, recordedUntil: now }]));
  }
  accepted(user: string, now: number) {
    const p = this.players.get(user);
    if (!p) return;
    // Dopo un timeout la ripresa inizia dall'azione effettiva: nessun premio al tempo AFK.
    if (p.cutoff !== undefined) {
      this.write(user, p.cutoff);
      p.start = now; p.recordedUntil = now; p.cutoff = undefined;
    }
    p.manual++;
    this.write(user, now);
  }
  timeout(user: string, turnStarted: number) {
    const p = this.players.get(user);
    if (!p) return;
    p.cutoff = Math.min(p.cutoff ?? Infinity, Math.max(p.start, turnStarted));
    this.write(user, p.cutoff);
  }
  finish(now: number) {
    for (const user of this.players.keys()) this.leave(user, now);
  }
  leave(user: string, now: number) {
    const p = this.players.get(user);
    if (p) { this.write(user, now); p.cutoff = Math.min(p.cutoff ?? now, now); }
  }
  private write(user: string, now: number) {
    const p = this.players.get(user)!;
    const end = Math.min(now, p.cutoff ?? Infinity);
    if (!p.manual || end <= p.recordedUntil || end <= p.start) return;
    // Identificatore deterministico; intervalli cumulativi si uniscono nel database.
    const event: ParticipationEvent = { userId: user, handId: this.handId, mode: this.mode,
      eventId: `social-v1:${this.handId}:${user}:${p.start}:${end}`,
      startedAt: new Date(p.start).toISOString(), endedAt: new Date(end).toISOString(), manualActions: p.manual };
    try { this.save(event); p.recordedUntil = end; }
    catch { try { this.report(); } catch { /* Il gioco continua, nessun dato fittizio. */ } }
  }
}
