import test from 'node:test';
import assert from 'node:assert/strict';
import { cardsFromString, type Card } from '../engine/cards.js';
import { compareHands, evaluateHand } from '../engine/hand-rank.js';
import {
  applyAction, getAvailableActions, isHandComplete, runOutForcedAllIn, startHand, type HandState,
} from '../engine/hand-state.js';
import { buildPots, distributePots } from '../engine/pot.js';
import { ActionType, PlayerStatus, type TableConfig } from '../engine/table-types.js';

// Generatore riproducibile: ogni errore indica il seme che lo causa.
const casuale = (seme: number) => () => {
  seme = (seme + 0x6d2b79f5) | 0;
  let t = Math.imul(seme ^ (seme >>> 15), 1 | seme);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const config = (variant: 'holdem' | 'omaha', ante = 0): TableConfig => ({
  maxSeats: 8,
  variant,
  structure: variant === 'omaha' ? 'pot-limit' : 'no-limit',
  blinds: { smallBlind: 5, bigBlind: 10, ante },
});
const coppie = <T>(v: readonly T[], n: number): T[][] =>
  n === 0 ? [[]] : v.flatMap((x, i) => coppie(v.slice(i + 1), n - 1).map((r) => [x, ...r]));
// Oracolo indipendente: prova tutte le cinquine consentite dalla variante.
function migliore(p: readonly Card[], c: readonly Card[], omaha: boolean) {
  const mani = omaha
    ? coppie(p, 2).flatMap((a) => coppie(c, 3).map((b) => [...a, ...b]))
    : coppie([...p, ...c], 5);
  return mani.map(evaluateHand).reduce((a, b) => (compareHands(a, b) >= 0 ? a : b));
}
// Oracolo dei piatti: una fiche alla volta per livello, poi un piatto per ogni gruppo di aventi diritto.
function attesi(h: HandState, omaha: boolean) {
  const vinte = new Map(h.players.map((p) => [p.playerId, 0]));
  const vivi = h.players.filter((p) => p.status !== PlayerStatus.Folded);
  const gruppi = new Map<string, { n: number; ids: string[]; solo: boolean }>();
  let ultimo = '';
  for (let l = 1; l <= Math.max(...h.players.map((p) => p.committedTotal)); l++) {
    const dentro = h.players.filter((p) => p.committedTotal >= l);
    const ids = dentro.filter((p) => vivi.includes(p)).map((p) => p.playerId);
    const k = ids.length ? ids.join() + (dentro.length === 1 ? '!' : '') : ultimo;
    const g = gruppi.get(k) ?? { n: 0, ids, solo: dentro.length === 1 };
    g.n += dentro.length;
    gruppi.set(k, g);
    ultimo = k;
  }
  const ordine = [...h.players].sort(
    (a, b) => ((a.seat - h.dealerSeat + 7) % 8) - ((b.seat - h.dealerSeat + 7) % 8),
  );
  for (const g of gruppi.values()) {
    let primi = g.ids;
    if (vivi.length > 1 && g.ids.length > 1) {
      const mani = new Map(g.ids.map((id) =>
        [id, migliore(h.players.find((p) => p.playerId === id)!.holeCards, h.communityCards, omaha)]));
      primi = g.ids.filter((id) => g.ids.every((x) => compareHands(mani.get(id)!, mani.get(x)!) >= 0));
    }
    const fila = ordine.filter((p) => primi.includes(p.playerId));
    fila.forEach((p, i) =>
      vinte.set(p.playerId, vinte.get(p.playerId)! + Math.floor(g.n / fila.length) + (i < g.n % fila.length ? 1 : 0)));
  }
  return vinte;
}

for (const [variante, mani] of [['holdem', 1500], ['omaha', 350]] as const)
  test(`Motore · ${mani} mani ${variante} riproducibili: fiches conservate, piatti e vincitori verificati a parte`, () => {
    let conclusi = 0, laterali = 0, divisi = 0;
    for (let seme = 1; seme <= mani; seme++) {
      const r = casuale(seme), n = 2 + Math.floor(r() * 7);
      const posti = Array.from({ length: n }, (_, i) => ({
        playerId: 'p' + i, seat: i, stack: 1 + Math.floor(r() ** 3 * 400),
      }));
      const totale = posti.reduce((s, p) => s + p.stack, 0);
      let h = runOutForcedAllIn(startHand('m' + seme, config(variante, seme % 3 ? 0 : 1), posti,
        Math.floor(r() * n), { nextInt: (m) => Math.floor(r() * m) }));
      for (let passo = 0; !isHandComplete(h); passo++) {
        assert(passo < 400, 'mano senza fine, seme ' + seme);
        const azioni = getAvailableActions(h);
        assert(azioni.length > 0 && h.toActPlayerId, 'turno senza azioni, seme ' + seme);
        // Poche uscite, così molte mani arrivano allo showdown con più all-in.
        const scelte = azioni.filter((a) => a.type !== ActionType.Fold || r() < 0.25);
        const a = scelte[Math.floor(r() * scelte.length)] ?? azioni[0]!;
        const amount = a.type === ActionType.Bet || a.type === ActionType.Raise
          ? a.minAmount! + Math.floor(r() * (a.maxAmount! - a.minAmount! + 1)) : undefined;
        const dopo = applyAction(h, { playerId: h.toActPlayerId, type: a.type, amount });
        if (!isHandComplete(dopo))
          assert.equal(dopo.players.reduce((s, p) => s + p.stack + p.committedTotal, 0), totale, 'seme ' + seme);
        h = dopo;
      }
      const fine = h.players.reduce((s, p) => s + p.stack, 0);
      assert.equal(fine, totale, 'fiches create o perse, seme ' + seme);
      assert.equal(h.pots.reduce((s, p) => s + p.amount, 0), h.payouts.reduce((s, p) => s + p.amount, 0));
      const carte = [...h.players.flatMap((p) => p.holeCards), ...h.communityCards];
      assert.equal(new Set(carte.map((c) => c.rank + c.suit)).size, carte.length, 'carta doppia, seme ' + seme);
      for (const [id, importo] of attesi(h, variante === 'omaha'))
        assert.equal(h.payouts.find((p) => p.playerId === id)?.amount ?? 0, importo, `${id}, seme ${seme}`);
      for (let i = 1; i < h.pots.length; i++)
        assert(h.pots[i]!.uncalled || h.pots[i]!.eligiblePlayers.length < h.pots[i - 1]!.eligiblePlayers.length);
      conclusi++;
      if (h.pots.filter((p) => !p.uncalled).length > 1) laterali++;
      if (h.payouts.length > h.pots.length) divisi++;
    }
    assert.equal(conclusi, mani);
    assert(laterali > mani / 10 && divisi > 0, `copertura: ${laterali} con piatti laterali, ${divisi} divisi`);
  });

test('Motore · un all-in corto non riapre il rilancio a chi ha già parlato, due all-in corti sì', () => {
  const via = (stack: number[]) =>
    startHand('corto', config('holdem'), stack.map((s, i) => ({ playerId: 'p' + i, seat: i, stack: s })), 0);
  const tipi = (h: HandState) => getAvailableActions(h).map((a) => a.type);
  // Bottone p0, bui p1 e p2. p3 apre a 100, p0 va all-in a 130, p1 chiama, p2 passa.
  let h = via([130, 1000, 1000, 1000]);
  h = applyAction(h, { playerId: 'p3', type: ActionType.Raise, amount: 100 });
  h = applyAction(h, { playerId: 'p0', type: ActionType.AllIn });
  assert(tipi(h).includes(ActionType.Raise), 'chi non ha ancora parlato può rilanciare');
  h = applyAction(h, { playerId: 'p1', type: ActionType.Call });
  h = applyAction(h, { playerId: 'p2', type: ActionType.Fold });
  assert.equal(h.toActPlayerId, 'p3');
  assert.deepEqual(tipi(h), [ActionType.Fold, ActionType.Call]);
  assert.throws(() => applyAction(h, { playerId: 'p3', type: ActionType.Raise, amount: 400 }));
  assert.throws(() => applyAction(h, { playerId: 'p3', type: ActionType.AllIn }));
  assert.equal(applyAction(h, { playerId: 'p3', type: ActionType.Call }).street, 'flop');
  // Due all-in corti che insieme valgono un rilancio intero.
  h = via([150, 195, 1000, 1000]);
  h = applyAction(h, { playerId: 'p3', type: ActionType.Raise, amount: 100 });
  h = applyAction(h, { playerId: 'p0', type: ActionType.AllIn });
  h = applyAction(h, { playerId: 'p1', type: ActionType.AllIn });
  h = applyAction(h, { playerId: 'p2', type: ActionType.Fold });
  assert(tipi(h).includes(ActionType.Raise));
});

test('Motore · le fiches di chi passa restano nello stesso piatto, una sola fiche dispari', () => {
  const pots = buildPots([
    { playerId: 'a', amount: 20, eligible: true },
    { playerId: 'b', amount: 20, eligible: true },
    { playerId: 'c', amount: 5, eligible: false },
    { playerId: 'd', amount: 10, eligible: false },
  ]);
  assert.deepEqual(pots.map((p) => p.amount), [55]);
  const uguali = cardsFromString('Ah Kh Qh Jh Th');
  const v = distributePots(pots, [{ playerId: 'a', cards: uguali }, { playerId: 'b', cards: uguali }], ['b', 'a']);
  assert.deepEqual(Object.fromEntries(v.map((p) => [p.playerId, p.amount])), { b: 28, a: 27 });
});

test('Motore · chi ha già coperto un buio all-in non deve decidere nulla', () => {
  const h = startHand('buio', config('holdem'), [
    { playerId: 'sb', seat: 0, stack: 500 }, { playerId: 'bb', seat: 1, stack: 3 },
  ], 0);
  const fine = runOutForcedAllIn(h);
  assert(isHandComplete(fine) && fine.communityCards.length === 5);
  assert.equal(fine.players.reduce((s, p) => s + p.stack, 0), 503);
  assert(fine.players.find((p) => p.playerId === 'sb')!.stack >= 497);
});
