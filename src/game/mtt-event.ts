import type { MttConfig } from './mtt-protocol.js';

/** Metadati persistenti. Nessun accredito viene attivato da questa configurazione. */
export function validateEvent(config: MttConfig): void {
  const e = config.event;
  if (e === undefined) return;
  if (!e || !/^[a-z0-9-]{3,80}$/.test(e.slug) || e.arena !== 'taranto' ||
    e.timezone !== 'Europe/Rome' || e.mode !== 'nlhe' || typeof e.featured !== 'boolean' ||
    !e.prize || e.prize.currency !== 'Z_COIN' || typeof e.prize.automatic !== 'boolean' ||
    !Number.isSafeInteger(e.prize.total) || e.prize.total < 1 || e.prize.total > 1_000_000_000) {
    throw new Error('Metadati evento non validi. Verifica la configurazione premi.');
  }
  const d = e.prize.distribution;
  if (e.prize.automatic && d === null) throw new Error('Confermare la distribuzione prima degli accrediti.');
  if (d !== null && (!Array.isArray(d) || d.length < 1 || d.length > config.capacity ||
    d.some((p, i) => !p || p.place !== i + 1 || !Number.isSafeInteger(p.amount) || p.amount < 1) ||
    d.reduce((sum, p) => sum + p.amount, 0) !== e.prize.total)) {
    throw new Error('La distribuzione deve coprire esattamente il montepremi.');
  }
}
