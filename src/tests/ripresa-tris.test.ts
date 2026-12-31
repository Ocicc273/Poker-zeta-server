import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Socket } from 'socket.io';
import { trisProva } from '../tris-prova.js';
import { leggiTris } from '../archivio-tris.js';
import type { TableView } from '../game/protocol.js';

type Ricevuto = {
  round: string;
  revisione: number;
  attesa: number;
  quota: number;
  view: TableView;
  esito?: string;
};
test('Twister a tre · arresto in ruota, sul flop e fra le mani, poi premi una sola volta', async (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 1_777_000_000_000 });
  const dir = mkdtempSync(join(tmpdir(), 'tripla-'));
  const path = join(dir, 'plaza.sqlite');
  let servizio = trisProva(path);
  const a = new DatabaseSync(path);
  t.after(() => {
    servizio.ferma();
    a.close();
    rmSync(dir, { recursive: true, force: true });
  });
  const iscritti = ['Anna', 'Gio', 'Ali'];
  function entra() {
    return iscritti.map((nome) => {
      const s = new EventEmitter();
      let q: Ricevuto;
      s.on('tw:stato', (m: Ricevuto) => {
        q = structuredClone(m);
      });
      servizio.collega(s as unknown as Socket, nome, nome, {
        modo: 'coda',
        ingresso: 2000,
        banco: 9,
      });
      return {
        stato: () => q,
        azione: (tipo: string, j = q.revisione) =>
          s.emit('tw:azione', { tipo, round: q.round, revisione: j }),
      };
    });
  }
  let tavolo = entra();
  const pre = tavolo[0]!.stato();
  function riavvia() {
    const prima = tavolo.map((p) => p.stato());
    servizio.ferma();
    servizio = trisProva(path);
    servizio.riprendi();
    tavolo = entra();
    for (const [i, p] of tavolo.entries()) {
      const q = p.stato();
      assert.equal(q.round, pre.round);
      assert.equal(q.quota, pre.quota);
      assert.deepEqual(q.view.players, prima[i]!.view.players);
      assert.deepEqual(q.view.log, prima[i]!.view.log);
      assert.deepEqual(q.view.communityCards, prima[i]!.view.communityCards);
      assert.ok(!JSON.stringify(q).includes('"deck"'));
    }
  }
  const attivo = () => tavolo.find((p) => p.stato().view.isYourTurn)!;
  const fai = (...tipi: string[]) => {
    const f = attivo();
    const q = f.stato();
    const a = tipi.find((v) => q.view.availableActions.some((a) => a.type === v));
    assert.ok(a);
    f.azione(a);
    assert.ok(f.stato().revisione > q.revisione);
  };
  t.mock.timers.tick(1120);
  riavvia();
  const prima = tavolo[0]!.stato();
  assert.equal(prima.attesa, pre.attesa - 1120);
  t.mock.timers.tick(prima.attesa);
  for (let i = 0; i < 3; i++) fai('call', 'check');
  assert.equal(attivo().stato().view.communityCards.length, 3);
  const flop = attivo().stato();
  const testo = String(a.prepare('SELECT contenuto FROM ripresa_tris_prova').get()!.contenuto);
  const corrotto = JSON.parse(testo);
  corrotto.gioco.mano.players[1].stack++;
  assert.throws(() => leggiTris(pre.round, JSON.stringify(corrotto)));
  const scambio = JSON.parse(testo);
  scambio.gioco.mano.players[0].holeCards = scambio.gioco.mano.players[1].holeCards;
  assert.throws(() => leggiTris(pre.round, JSON.stringify(scambio)));
  t.mock.timers.tick(1001);
  riavvia();
  assert.equal(attivo().stato().view.turnMillisLeft, flop.view.turnMillisLeft! - 1001);
  attivo().azione('check', flop.revisione);
  assert.equal(attivo().stato().revisione, flop.revisione + 1);
  for (let i = 0; i < 9; i++) fai('check');
  assert.ok(tavolo[0]!.stato().view.isHandComplete);
  t.mock.timers.tick(2750);
  riavvia();
  t.mock.timers.tick(1750);
  assert.notEqual(tavolo[0]!.stato().view.handId, flop.view.handId);
  for (let i = 0; i < 120 && !tavolo[0]!.stato().esito; i++) {
    if (attivo()) fai('all-in', 'call', 'check');
    else t.mock.timers.tick(4501);
    await Promise.resolve();
  }
  assert.ok(tavolo.every((p) => p.stato().esito));
  const conteggi = () =>
    a
      .prepare(
        'SELECT count(*) n,sum(fiches) totale,count(distinct posto) posti FROM premi_tris_prova',
      )
      .get()!;
  const verifica = () => {
    assert.equal(a.prepare('SELECT 1 FROM ripresa_tris_prova').get(), undefined);
    assert.deepEqual({ ...conteggi() }, { n: 3, totale: 2000 * pre.quota, posti: 3 });
  };
  verifica();
  servizio.ferma();
  servizio = trisProva(path);
  servizio.riprendi();
  verifica();
});
