import { gesti, type Gesto } from '../lounge/protocol.js';

// Canale cosmetico facoltativo. Mai accesso alla mano o alle carte. Le funzioni
// di appartenenza leggono il registro di gioco nel momento della richiesta.
export type Platea = { tavolo: string; collegati: string[] };
export type Segnale = { tavolo: string; giocatore: string; gesto: Gesto };
export function canaleGesti(
  platea: (account: string, socket: string) => Platea | undefined,
  consegna: (destinatario: string, evento: Segnale) => void,
  ora = Date.now,
) {
  const prossimi = new Map<string, number>();
  let pulizia = 0;
  return (s: { id: string; on(event: 'client:gesti-7', listener: (dato: unknown, ack: unknown) => void): unknown }, account: string) => {
    let minimo = -Infinity;
    s.on('client:gesti-7', (richiesta: unknown, rispondi: unknown) => {
      if (typeof rispondi !== 'function') return;
      const t = ora();
      if (t < minimo) return rispondi(false);
      minimo = t + 90;
      if (t >= pulizia) {
        for (const [id, quando] of prossimi) if (quando <= t) prossimi.delete(id);
        pulizia = t + 30_000;
      }
      if (richiesta === null) return rispondi(true);
      if (typeof richiesta !== 'object' || Array.isArray(richiesta)) return rispondi(false);
      const { tavolo, gesto } = richiesta as Partial<Segnale>;
      if (typeof tavolo !== 'string' || tavolo.length > 128 || !gesto || !gesti.includes(gesto)
          || (prossimi.get(account) ?? -Infinity) > t) return rispondi(false);
      const presenti = platea(account, s.id);
      if (!presenti || tavolo !== presenti.tavolo || !presenti.collegati.includes(s.id))
        return rispondi(false);
      prossimi.set(account, t + 4_000);
      const segnale = { tavolo, giocatore: account, gesto };
      for (const id of new Set(presenti.collegati)) consegna(id, segnale);
      rispondi(true);
    });
  };
}
