/** Un solo ingresso per profilo, anche da socket differenti. */
export class SeatGate {
  private pending = new Set<string>();
  private stop?: Promise<void>;
  private sblocco?: () => void;

  inCorso(userId: string) {
    return this.pending.has(userId);
  }

  // Durante SIGTERM il rimborso deve includere anche l'ultimo ingresso
  // accettato prima del segnale, magari ancora in attesa del wallet.
  ferma() {
    this.stop ??= new Promise<void>((ok) => {
      if (!this.pending.size) ok();
      else this.sblocco = ok;
    });
    return this.stop;
  }

  async run<T>(userId: string, job: () => T | Promise<T>): Promise<T> {
    if (this.stop) throw new Error('Il server si sta riavviando.');
    if (this.pending.has(userId)) throw new Error('Ingresso già in corso.');
    this.pending.add(userId);
    try {
      return await job();
    } finally {
      this.pending.delete(userId);
      if (!this.pending.size) this.sblocco?.();
    }
  }
}
