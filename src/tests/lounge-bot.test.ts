import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { base, richiesta, giocatore } from './lounge.test.js';
import { regole, catalogo } from '../lounge/regole.js';
import { Lounge, memoria } from '../lounge/servizio.js';
import { allenamento } from '../lounge/allenamento.js';
import type { Regole, Richiesta } from '../lounge/protocol.js';
import { ActionType } from '../engine/index.js';
import { BOT_THINK_MS } from '../game/bot-config.js';
import { avversariLocali } from '../config/avversari.js';

const privata: Regole = { ...base, numero: 4, privata: true, bot: 2 };

test('Bot · niente saldi, partite pubbliche o gare. L’host conserva almeno un posto', () => {
  assert.equal(avversariLocali({ PZ_LOUNGE_7: 'practice' }), false);
  assert.throws(() => avversariLocali({ PZ_LOUNGE_7: 'economia-test', PZ_LOUNGE_BOT_7: 'practice' }));
  assert.throws(() => avversariLocali({ PZ_LOUNGE_7: 'practice', PZ_LOUNGE_BOT_7: '1' }));
  assert.equal(avversariLocali({ PZ_LOUNGE_7: 'practice', PZ_LOUNGE_BOT_7: 'practice' }), true);
  assert.throws(() => new Lounge({ archivio: { ...memoria(), monete: true }, automatici: true }));
  assert.equal(catalogo(false).massimoBot, undefined);
  assert.equal(catalogo(true, false, true).massimoBot, undefined);
  assert.throws(() => regole(privata, false));
  assert.throws(() => regole(privata, true, false, true));
  for (const patch of [
    { bot: 0 },
    { bot: '2' },
    { bot: 2.5 },
    { bot: 6 },
    { posti: 2 },
    { numero: 1 },
    { privata: false },
    { modo: 'sng' },
    { modo: 'torneo' },
    { valuta: 'z_coins' },
  ]) {
    assert.throws(() => regole({ ...privata, ...patch } as Regole, false, false, true));
  }
});
for (const variante of ['omaha', 'holdem'] as const)
  test('Bot · ' + variante + ' e persistenza delle carte, nessuna nuova mano senza persone', async () => {
    let t = 1000;
    const dir = await mkdtemp(join(tmpdir(), 'lounge-bot-'));
    const ora = () => t;
    const apri = (automatici: boolean) =>
      new Lounge({ automatici, ora, archivio: allenamento(join(dir, 'tavoli.sqlite'), ora) });
    let sala = apri(true);
    try {
      await sala.avvia();
      const host = giocatore(),
        bot = variante === 'omaha' ? 5 : 1;
      const persone = sala.elenco(host.id).catalogo.massimoBot;
      assert.equal(persone, 5);
      sala.presenza(host.id, true);
      const invia = (q: object) => sala.invia(host, { richiesta: richiesta(), ...q } as Richiesta);
      const vista = () => sala.vista(host.id)!;
      const id = await invia({ tipo: 'crea', importo: 3550, regole: { ...privata, bot, variante } });
      const posti = vista().posti;
      assert.equal(posti.length, bot + 1);
      assert.deepEqual([...sala.promemoria(id).keys()], [host.id]);
      assert(posti.every((p) => p.stack === 3550));
      const b = posti[1]!;
      assert(b.bot && b.connesso && b.pronto && !b.riserva);
      assert.throws(() => sala.vista(b.id));
      assert.throws(() => sala.presenza(b.id, true));
      await assert.rejects(sala.invia(b, { tipo: 'esci', id, richiesta: richiesta() }));
      await invia({ tipo: 'pronto', id });
      await invia({ tipo: 'inizia', id });
      const mano = vista().mano!;
      assert.equal(mano.players.filter((p) => p.isBot).length, bot);
      assert(
        mano.players.every((p) =>
          p.isBot ? p.holeCards === null : p.holeCards?.length === (variante === 'omaha' ? 4 : 2),
        ),
      );
      if (mano.isYourTurn)
        await invia({
          tipo: 'azione',
          id,
          mano: mano.handId,
          versione: vista().versione,
          azione: ActionType.Call,
        });
      const primo = vista().mano!;
      assert(!primo.isYourTurn && !primo.isHandComplete);
      assert.equal(primo.turnMillisLeft, BOT_THINK_MS);
      await sala.ferma();
      t += 4000;
      sala = apri(false);
      await sala.avvia();
      assert.equal(sala.elenco(host.id).catalogo.massimoBot, undefined);
      assert.deepEqual(vista().mano, primo);
      t += BOT_THINK_MS - 1;
      await sala.aggiorna();
      assert.equal(vista().mano!.log.length, primo.log.length);
      t++;
      await sala.aggiorna();
      assert.equal(vista().mano!.log.length, primo.log.length + 1);
      for (let i = 0; i < 60 && !vista().mano!.isHandComplete; i++) {
        const m = vista().mano!;
        t += m.turnMillisLeft!;
        await sala.aggiorna();
      }
      assert(vista().mano!.isHandComplete);
      assert.equal(
        vista().posti.reduce((sum, p) => sum + p.stack, 0),
        3550 * (bot + 1),
      );
      t += 7000;
      await sala.aggiorna();
      assert.equal(vista().mano!.handId, mano.handId);
      assert.equal(vista().partenza, undefined);
      t += 121000;
      await sala.aggiorna();
      assert(!sala.ha(host.id) && !sala.ha(b.id));
      assert.equal(sala.vista(host.id), null);
    } finally {
      await sala.ferma();
      await rm(dir, { recursive: true, force: true });
    }
  });
test('Bot · partite parallele, l’host passa soltanto a una persona e chiude con l’ultima', async () => {
  const sala = new Lounge({ contemporanee: 2, automatici: true });
  await sala.avvia();
  const a = giocatore(),
    b = giocatore(),
    c = giocatore();
  for (const p of [a, b, c]) sala.presenza(p.id, true);
  const crea = (p: typeof a) =>
    sala.invia(p, { tipo: 'crea', richiesta: richiesta(), regole: privata, importo: 3850 });
  const [id, altro] = await Promise.all([crea(a), crea(c)]);
  const bot = sala.vista(a.id)!.posti[1]!.id;
  assert.notEqual(sala.vista(c.id)!.posti[1]!.id, bot);
  await sala.invia(b, {
    tipo: 'siedi',
    id,
    codice: sala.vista(a.id)!.codice,
    richiesta: richiesta(),
    importo: 4700,
  });
  await sala.invia(a, { tipo: 'esci', id, richiesta: richiesta() });
  assert.equal(sala.vista(b.id)!.host, b.id);
  assert.equal(sala.vista(b.id)!.posti.find((p) => p.id === b.id)!.stack, 4700);
  await sala.invia(b, { tipo: 'esci', id, richiesta: richiesta() });
  assert(!sala.ha(bot));
  assert.equal(sala.vista(c.id)!.id, altro);
  await sala.ferma();
});
