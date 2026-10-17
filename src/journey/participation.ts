/** Fatti di partecipazione, separati dai risultati e dalle fiches. Non assegna XP. */
export interface ParticipationEvent {
  eventId: string;
  userId: string;
  handId: string;
  mode: "holdem" | "omaha" | "twister" | "tournaments";
  startedAt: string;
  endedAt: string;
  manualActions: number;
}
export class ParticipationTracker {
  private manualActions = 0;
  private cutoff: number | undefined;
  private finished = false;
  constructor(
    private readonly facts: {
      userId: string;
      handId: string;
      mode: ParticipationEvent["mode"];
      startedAt: number;
    },
  ) {
    if (!Number.isSafeInteger(facts.startedAt))
      throw new Error("Orologio mano non valido");
  }
  /** Chiamare SOLO dopo che il motore ha accettato un'azione esplicita. */
  acceptedManualAction() {
    if (!this.finished && this.cutoff === undefined) this.manualActions++;
  }
  /** Il timeout interrompe l'intervallo; attesa di decisioni mai inviate non conteggiata. */
  timeout(turnStartedAt: number) {
    if (!this.finished)
      this.cutoff = Math.min(
        this.cutoff ?? Infinity,
        Math.max(this.facts.startedAt, turnStartedAt),
      );
  }
  finish(endedAt: number): ParticipationEvent | null {
    if (this.finished) return null;
    this.finished = true;
    const end = Math.min(endedAt, this.cutoff ?? Infinity);
    if (
      !this.manualActions ||
      end <= this.facts.startedAt ||
      !Number.isSafeInteger(end)
    )
      return null;
    const f = this.facts;
    return {
      eventId: `social-v1:${f.handId}:${f.userId}`,
      userId: f.userId,
      handId: f.handId,
      mode: f.mode,
      startedAt: new Date(f.startedAt).toISOString(),
      endedAt: new Date(end).toISOString(),
      manualActions: this.manualActions,
    };
  }
}
