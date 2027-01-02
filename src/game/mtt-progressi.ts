import { isHandComplete } from '../engine/index.js';
import type { EventoProgresso } from '../journey/progress.js';
import { loadHand, type MttSnapshot } from './mtt-engine.js';

/**
 * Cosa si è concluso fra due checkpoint salvati dello stesso torneo.
 *
 * Mani e piazzamenti portano un identificatore ricavato dal torneo:
 * rileggere gli stessi checkpoint dopo un riavvio produce gli stessi
 * eventi, che il database riconosce.
 */
export function eventiTorneo(prima: MttSnapshot, dopo: MttSnapshot): EventoProgresso[] {
  const eventi: EventoProgresso[] = [];
  const mode = 'tournaments' as const;
  if (dopo.roundSettled && dopo.round > 0 && (!prima.roundSettled || prima.round !== dopo.round))
    for (const t of dopo.tables) {
      if (!t.hand || !isHandComplete(loadHand(t.hand))) continue;
      for (const { playerId } of t.hand.players) {
        // Una mano lasciata scadere per intero non è giocata.
        if (t.scaduti?.includes(playerId) && !t.agito?.includes(playerId)) continue;
        const vinta = t.hand.payouts.some(p => p.playerId === playerId && p.amount > 0);
        eventi.push({ eventId: `${t.hand.handId}:${playerId}`, userId: playerId, mode, handsPlayed: 1, handsWon: vinta ? 1 : 0 });
      }
    }
  if (dopo.status === 'finished' && prima.status !== 'finished') eventi.push(...eventiPodio(dopo.id, dopo.players));
  return eventi;
}

/** I primi tre posti, mai l'ultimo e mai chi non si è presentato. */
export function eventiPodio(id: string, giocatori: readonly { id: string; place: number | null; presente?: boolean }[]): EventoProgresso[] {
  return giocatori.flatMap(p => p.presente && p.place !== null && p.place <= 3 && p.place < giocatori.length
    ? [{ eventId: `${id}:posto:${p.id}`, userId: p.id, mode: 'tournaments' as const, tournamentPlace: p.place }] : []);
}
