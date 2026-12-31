import { currentPotTotal, decideBotAction, getAvailableActions, type HandState } from '../engine/index.js';
import { BOTS } from '../game/bot-config.js';
import type { Movimento, Stato } from './partita.js';
import { salaViaggio, verifica } from './regole.js';

// Identità temporanee per singola partita. Mai account, inviti, token o fondi.
export const riservato = (id: string | null | undefined) =>
  typeof id === 'string' && id.startsWith('lz-bot:');
const identifica = (s: Stato, posto: number) => `lz-bot:${s.id}:${posto}`;

// Una prenotazione non occupa il posto fisico finché la CPU ha carte
// o fiches in gioco. Nessuna prenotazione nei tavoli a saldo o nei tornei.
export const inSala = (s: Stato) => s.coda?.length ? [...s.posti, ...s.coda] : s.posti;
export const sostituibili = (s: Stato) =>
  s.regole.bot && s.regole.valuta === 'fiches' && s.regole.modo === 'ring' && (s.regole.privata || s.regole.viaggio)
    ? s.posti.filter(p => p.bot && !s.coda?.some(c => c.posto === p.posto))
    : [];

export function aggiungiBot(s: Stato, importo: number, movimenti: Movimento[]) {
  const viaggio = s.regole.viaggio;
  for (const b of BOTS.slice(0, s.regole.bot ?? 0)) {
    // In viaggio si completa la sala tra due mani, lasciando sempre
    // una sedia libera a chi arriva. Mai due occupanti nello stesso posto.
    if (viaggio && (s.posti.length > salaViaggio.automatici || s.posti.some(p => p.posto === b.seat)))
      continue;
    const id = identifica(s, b.seat);
    const {minimo,massimo}=s.regole;
    const stack=s.regole.modo==="ring"&&massimo>minimo
      ? minimo+Math.round((massimo-minimo)*((b.seat*37+19)%100)/100) : importo;
    s.posti.push({
      id,
      nome: b.name,
      posto: b.seat,
      stack,
      bot: true,
      pronto: true,
      assente: null,
      uscita: false,
      riserva: false,
    });
    movimenti.push({ id, delta: -stack, motivo: 'ingresso' });
  }
}

export function verificaBot(s: Stato) {
  const n = s.regole.bot ?? 0;
  verifica(!riservato(s.host));
  if (n)
    verifica(
      s.regole.valuta === 'fiches' && s.regole.modo === 'ring' && (s.regole.viaggio || (s.regole.privata && s.regole.numero === 4)),
    );
  for (const p of s.posti) {
    if (p.bot === undefined) verifica(!riservato(p.id));
    else {
      const b = BOTS.find((x) => x.seat === p.posto);
      verifica(
        b &&
          p.bot === true &&
          b.seat <= n &&
          p.nome === b.name &&
          p.id === identifica(s, b.seat) &&
          !p.riserva &&
          p.pronto &&
          !p.uscita &&
          p.assente === null,
      );
    }
  }
}

export function decidi(h: HandState) {
  const p = h.players.find((v) => v.playerId === h.toActPlayerId);
  verifica(p && riservato(p.playerId));
  const b = BOTS.find((v) => v.seat === p.seat);
  verifica(b);
  // La strategia riceve solo quello che potrebbe vedere chi occupa il posto.
  return decideBotAction({
    playerId: p.playerId,
    profile: b.profile,
    holeCards: p.holeCards,
    communityCards: h.communityCards,
    street: h.street,
    available: getAvailableActions(h),
    toCall: h.currentBet - p.committedThisStreet,
    potSize: currentPotTotal(h),
    stack: p.stack,
  });
}
