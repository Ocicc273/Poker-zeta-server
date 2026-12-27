// Solo per il processo di collaudo a tre utenti. Il formato del mazzo è
// quello privato della Lounge. Mai includere questa struttura in TableView.
import { isHandComplete, type Card } from './engine/index.js';
import { saveHand, loadHand, type SavedHand } from './game/mtt-engine.js';
import type { TableView } from './game/protocol.js';
import { TWISTER_INIZIO, TWISTER_BUY_INS, type RipresaTwister } from './game/twister-room.js';
import { MULTIPLIER_TABLE } from './game/twister-multipliers.js';

type Partecipante = {
  id: string;
  nome: string;
  tenuta?: TableView['players'][number]['tenuta'];
};
export type DatiTris = {
  round: string;
  codice: string;
  banco?: 8 | 9;
  privata: boolean;
  ingresso: number;
  quota: number;
  fine: number;
  revisione: number;
  posti: Partecipante[];
};
type Interna = DatiTris & {
  versione: 1;
  gioco: Omit<RipresaTwister, 'mano'> & { mano: SavedHand | null };
};
export function preparaTris(d: DatiTris, q: RipresaTwister): string {
  // Costruzione esplicita per non mantenere socket, viste o token nemmeno
  // se il chiamante aggiungesse campi all'oggetto del partecipante.
  const dati: Interna = {
    versione: 1,
    round: d.round,
    codice: d.codice,
    banco: d.banco,
    privata: d.privata,
    ingresso: d.ingresso,
    quota: d.quota,
    fine: d.fine,
    revisione: d.revisione,
    posti: d.posti.map(({ id, nome, tenuta }) => ({ id, nome, tenuta })),
    gioco: { ...q, mano: q.mano && saveHand(q.mano) },
  };
  return JSON.stringify(dati);
}
function esigi(v: unknown): asserts v {
  if (!v) throw Error('Ripresa Twister non coerente');
}
const naturale = (n: number) => Number.isSafeInteger(n) && n >= 0;
const uguale = (a: Card, b?: Card) =>
  a.value === b?.value && a.rank === b.rank && a.suit === b.suit;
export function leggiTris(round: string, raw: string): { sala: DatiTris; gioco: RipresaTwister } {
  const { versione, gioco: q, ...s } = JSON.parse(raw) as Interna;
  esigi(
    versione === 1 &&
      s.round === round &&
      typeof s.privata === 'boolean' &&
      /^[a-fA-F0-9]{10}$/.test(s.codice) &&
      (!('banco' in s) || s.banco === 8 || s.banco === 9) &&
      TWISTER_BUY_INS.includes(s.ingresso) &&
      MULTIPLIER_TABLE.some((r) => r.multiplier === s.quota) &&
      naturale(s.fine) &&
      naturale(s.revisione) &&
      s.revisione > 0 &&
      s.posti.length === 3 &&
      s.posti.every(
        (p) => typeof p.nome === 'string' && typeof p.id === 'string' && p.id.length > 0,
      ),
  );
  const persone = new Set(s.posti.map((p) => p.id));
  esigi(
    persone.size === 3 &&
      naturale(q.concluse) &&
      naturale(q.livello) &&
      naturale(q.bottone) &&
      q.bottone < 3 &&
      q.eliminati.length < 3 &&
      new Set(q.eliminati).size === q.eliminati.length &&
      q.eliminati.every((id) => persone.has(id)) &&
      q.azioni.every((azione, i) => azione.id === i + 1 && persone.has(azione.playerId)),
  );
  const h = q.mano === null ? null : loadHand(q.mano);
  if (!h) {
    esigi(
      !q.concluse &&
        !q.eliminati.length &&
        !q.bottone &&
        !q.livello &&
        q.prossima === null &&
        q.scadenza === null &&
        !q.azioni.length,
    );
  } else {
    const n = h.players.length;
    const finita = isHandComplete(h);
    const indice = h.players.findIndex((p) => p.seat === h.dealerSeat);
    esigi((n === 2 || n === 3) && indice >= 0 && new Set(h.players.map((p) => p.seat)).size === n);
    const primo = n === 2 ? indice : (indice + 1) % n;
    const tavola = h.communityCards.length;
    const mazzo = q.mano!.deck;
    esigi(
      h.handId === round + '-' + (q.concluse + Number(!finita)) &&
        [0, 3, 4, 5].includes(tavola) &&
        mazzo.position === n * 2 + tavola + Math.max(0, tavola - 2),
    );
    esigi(
      h.players.every(
        (p, i) =>
          s.posti[p.seat]?.id === p.playerId &&
          naturale(p.stack) &&
          naturale(p.committedTotal) &&
          p.holeCards.length === 2 &&
          p.holeCards.every((c, j) => uguale(c, mazzo.cards[j * n + ((i - primo + n) % n)])),
      ),
    );
    esigi(h.communityCards.every((c, i) => uguale(c, mazzo.cards[2 * n + [1, 2, 3, 5, 7][i]!])));
    esigi(
      h.players.reduce((v, p) => v + p.stack + (finita ? 0 : p.committedTotal), 0) ===
        TWISTER_INIZIO.stack * 3,
    );
    esigi(
      finita
        ? q.scadenza === null && (q.eliminati.length === 2 || Number.isSafeInteger(q.prossima))
        : q.prossima === null &&
            Number.isSafeInteger(q.scadenza) &&
            h.players.some((p) => p.playerId === h.toActPlayerId),
    );
  }
  return { sala: s, gioco: { ...q, mano: h } };
}
