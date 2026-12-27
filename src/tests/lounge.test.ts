import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { ActionType } from '../engine/index.js';
import { Lounge, type Archivio } from '../lounge/servizio.js';
import { catalogo } from '../lounge/regole.js';
import type { Regole, Richiesta } from '../lounge/protocol.js';

export const base: Regole = {
  numero: 1,
  nome: 'Serata amici',
  modo: 'ring',
  privata: false,
  posti: 6,
  variante: 'holdem',
  valuta: 'fiches',
  livello: 1,
  minimo: 2000,
  massimo: 10000,
  ante: 10,
  secondi: 15,
  banca: true,
  rientro: true,
  arena: 'lounge-bar',
};
export const giocatore = () => ({ id: randomUUID(), nome: 'Sara' });
export const richiesta = () => randomUUID();
export function ambiente(archivio?: Archivio, partecipanti = 6) {
  let ora = 0;
  const sala = new Lounge({ ora: () => ora, archivio });
  const persone = Array.from({ length: partecipanti }, giocatore);
  persone.forEach((p) => sala.presenza(p.id, true));
  const invia = (i: number, q: unknown) =>
    sala.invia(persone[i]!, { richiesta: richiesta(), ...(q as object) } as Richiesta);
  const v = (i: number) => sala.vista(persone[i]!.id)!;
  const gioca = (i: number, azione: ActionType) =>
    invia(i, { tipo: 'azione', id: v(i).id, azione, mano: v(i).mano!.handId, versione: v(i).versione });
  return {
    sala,
    persone,
    invia,
    v,
    gioca,
    passa: async (dt: number) => {
      ora += dt;
      await sala.aggiorna();
    },
  };
}

test("Lounge · ingressi diversi, ante, side pot, time bank, privacy e rimborso dell'eccedenza", async () => {
  const { sala, persone: p, invia, v, gioca } = ambiente();
  const id = await invia(0, { tipo: 'crea', regole: base, importo: 2000 });
  await invia(1, { tipo: 'siedi', id, importo: 3500 });
  await invia(2, { tipo: 'siedi', id, importo: 8000 });
  await assert.rejects(invia(1, { tipo: 'inizia', id }));
  await assert.rejects(invia(0, { tipo: 'inizia', id }));
  for (const i of [0, 1, 2]) await invia(i, { tipo: 'pronto', id });
  await invia(0, { tipo: 'inizia', id });
  const h = v(0).mano!;
  assert.equal(h.pot, 180);
  assert.deepEqual(
    h.players.map((p) => p.committedThisStreet),
    [0, 50, 100],
  );
  assert(h.availableActions.some((a) => a.type === ActionType.Call));
  assert.equal(h.currentBet - h.players[0]!.committedThisStreet, 100);
  assert.equal(h.players.filter((p) => p.holeCards).length, 1);
  const guarda = sala.vista(p[3]!.id, id)!;
  assert.equal(guarda.codice, undefined);
  assert.equal(
    guarda.mano!.players.some((p) => p.holeCards),
    false,
  );
  assert(!JSON.stringify(guarda).includes('deck'));
  await assert.rejects(gioca(1, ActionType.Fold));
  const tempo = { tipo: 'tempo', id, mano: h.handId, versione: v(0).versione };
  await invia(0, tempo);
  assert.equal(v(0).mano!.turnMillisLeft, 45_000);
  await assert.rejects(invia(0, tempo));
  await assert.rejects(invia(0, { ...tempo, versione: v(0).versione }));
  await gioca(0, ActionType.AllIn);
  await gioca(1, ActionType.AllIn);
  await gioca(2, ActionType.Call);
  const fine = v(0).mano!;
  assert(fine.isHandComplete);
  assert.equal(fine.showdown!.length, 3);
  assert.equal(
    fine.payouts.reduce((n, p) => p.amount + n, 0),
    9000,
  );
  assert.equal(
    fine.players.reduce((n, p) => n + p.stack, 0),
    13500,
  );
  assert(fine.players[2]!.stack >= 4500);
  const fuori = fine.players.findIndex((p) => p.stack === 0);
  if (fuori >= 0) {
    await assert.rejects(invia(fuori, { tipo: 'ricarica', id, importo: 10001 }));
    await invia(fuori, { tipo: 'ricarica', id, importo: 3000 });
    assert.equal(v(fuori).posti[fuori]!.stack, 3000);
  }
  await assert.rejects(invia(0, { tipo: 'ricarica', id, importo: 3000, utente: p[2]!.id }));
});

test('Lounge · quattro banchi, codice privato, Omaha PL, uscita differita e riconnessione', async () => {
  const { sala, persone: p, invia, v, gioca, passa } = ambiente();
  const t = catalogo(false).torneo;
  const elenco: Regole[] = [
    base,
    {
      ...base,
      numero: 2,
      modo: 'torneo',
      minimo: t.stack,
      massimo: t.stack,
      ante: 0,
      secondi: t.secondi,
      banca: false,
      rientro: false,
    },
    { ...base, numero: 3, variante: 'omaha' },
    { ...base, numero: 4, privata: true },
  ];
  await Promise.all(elenco.map((regole, i) => invia(i, { tipo: 'crea', regole, importo: regole.minimo })));
  assert.equal(sala.elenco(p[5]!.id).tavoli.filter((x) => x.sala).length, 3);
  const priv = v(3);
  assert.throws(() => sala.vista(p[5]!.id, priv.id));
  assert.throws(() => sala.dettaglio(p[5]!.id, { id: priv.id }));
  assert.equal(sala.dettaglio(p[5]!.id, { codice: priv.codice }).id, priv.id);
  await assert.rejects(invia(5, { tipo: 'siedi', id: priv.id, importo: 2500 }));
  await invia(5, { tipo: 'siedi', id: priv.id, importo: 2500, codice: priv.codice });
  await invia(3, { tipo: 'esci', id: priv.id });
  assert.equal(v(5).host, p[5]!.id);
  const id = v(2).id;
  await invia(4, { tipo: 'siedi', id, importo: 7000 });
  for (const i of [2, 4]) await invia(i, { tipo: 'pronto', id });
  await invia(2, { tipo: 'inizia', id });
  const h = v(2).mano!;
  assert.equal(h.players[0]!.holeCards?.length, 4);
  assert.equal(h.players[1]!.holeCards, null);
  assert.equal(
    h.availableActions.some((a) => a.type === ActionType.AllIn),
    false,
  );
  sala.presenza(p[2]!.id, false);
  await passa(2000);
  sala.presenza(p[2]!.id, true);
  assert.deepEqual(v(2).mano!.players[0]!.holeCards, h.players[0]!.holeCards);
  await invia(2, { tipo: 'esci', id });
  assert(v(2).posti[0]!.uscita);
  await gioca(2, ActionType.Fold);
  assert.equal(v(2), null);
  assert.equal(v(4).posti[0]!.stack, 7060);
  assert.equal(v(4).mano!.showdown!.length, 0);
  sala.presenza(p[4]!.id, false);
  await passa(120_000);
  assert(!sala.ha(p[4]!.id));
});

test('Lounge · solo livelli reali, nessuna conversione, niente opzioni fittizie né doppio posto', async () => {
  const { invia, passa, v } = ambiente();
  for (const patch of [
    { minimo: 500 },
    { valuta: 'z_coins' },
    { rake: 1 },
    { posti: 9 },
    { ante: 501 },
    { numero: 8 }, // Le postazioni 8 e 9 sono riservate al protocollo Twister.
    { numero: 5, variante:"omaha" },
    { numero: 6, modo:"ring" },
    { numero: 7, variante:"holdem" },
    { modo: 'sng' },
    { arena: 'privata' },
    { straddle: true },
    { livello: 2 },
    { secondi: 0 },
  ])
    await assert.rejects(invia(0, { tipo: 'crea', regole: { ...base, ...patch }, importo: 4000 }));
  const q = { richiesta: richiesta(), tipo: 'crea', regole: base, importo: 4000 };
  const id = await invia(0, q);
  assert.equal(await invia(0, q), id);
  await assert.rejects(invia(0, { ...q, importo: 5000 }));
  await assert.rejects(
    invia(0, { tipo: 'crea', regole: { ...base, numero: 3, variante: 'omaha' }, importo: 3000 }),
  );
  await invia(1, { tipo: 'siedi', id, importo: 3000 });
  for (const i of [0, 1]) await invia(i, { tipo: 'pronto', id });
  await invia(0, { tipo: 'inizia', id });
  await passa(15001);
  assert.equal(v(0).mano!.players[0]!.stack, 3940);
  await passa(6000);
  assert.equal(v(0).mano!.players[1]!.isDealer, true);
});

test('Lounge · Sit & Go a posti pieni e torneo con avvio host, stack fisso e bui a tempo', async () => {
  for (const modo of ['sng', 'torneo']) {
    const { invia, v, gioca, passa } = ambiente();
    const t = catalogo(false).torneo;
    const regole = {
      ...base,
      modo,
      numero: 2,
      posti: 2,
      minimo: t.stack,
      massimo: t.stack,
      ante: 0,
      banca: false,
      rientro: false,
      secondi: t.secondi,
    };
    const id = await invia(0, { tipo: 'crea', regole, importo: t.stack });
    await assert.rejects(invia(1, { tipo: 'siedi', id, importo: t.stack + 1 }));
    await invia(1, { tipo: 'siedi', id, importo: t.stack });
    for (const i of [0, 1]) await invia(i, { tipo: 'pronto', id });
    if (modo === 'torneo') await invia(0, { tipo: 'inizia', id });
    assert(v(0).mano);
    await assert.rejects(invia(0, { tipo: 'esci', id }));
    await gioca(0, ActionType.Fold);
    await passa(t.cambio * 1000);
    assert.equal(v(0).bb, t.bui[1]);
  }
});

for (const variante of ['holdem', 'omaha'] as const) {
  test('Lounge · otto posti in ' + variante + ', carte private e nono ingresso rifiutato', async () => {
    const { invia, v } = ambiente(undefined, 9);
    const regole = { ...base, variante, numero: variante === 'holdem' ? 1 : 3, posti: 8 };
    const id = await invia(0, { tipo: 'crea', regole, importo: 2000 });
    for (let i = 1; i < 8; i++) await invia(i, { tipo: 'siedi', id, importo: 2000 + i * 100 });
    await assert.rejects(invia(8, { tipo: 'siedi', id, importo: 2000 }));
    for (let i = 0; i < 8; i++) await invia(i, { tipo: 'pronto', id });
    await invia(0, { tipo: 'inizia', id });
    for (let i = 0; i < 8; i++) {
      const mano = v(i).mano!;
      assert.equal(mano.players.length, 8);
      const visibili = mano.players.filter(p => p.holeCards);
      assert.equal(visibili.length, 1);
      assert.equal(visibili[0]!.holeCards!.length, variante === 'holdem' ? 2 : 4);
    }
  });
}
