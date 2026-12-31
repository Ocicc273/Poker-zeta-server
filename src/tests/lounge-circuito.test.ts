import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { isBuiltin } from 'node:module';
import { ActionType } from '../engine/index.js';
import { ambiente, base } from './lounge.test.js';
import { catalogo } from '../lounge/regole.js';
import { arrivi, durata, registriVolatili } from '../lounge/circuito.js';
import { Lounge } from '../lounge/servizio.js';
import { allenamento } from '../lounge/allenamento.js';
import type { Regole } from '../lounge/protocol.js';

const t = catalogo(false).torneo;
const regole: Regole = {
  ...base,
  numero: 2,
  modo: 'sng',
  ante: 0,
  posti: 2,
  minimo: t.stack,
  massimo: t.stack,
  banca: false,
  rientro: false,
  secondi: t.secondi,
};

test('Lounge · classifica pubblica a mani concluse, nessun accesso alle partite private', async () => {
  const { sala, persone, invia, gioca, v } = ambiente();
  const altro = persone[4]!.id;
  const privato = await invia(2, {
    tipo: 'crea',
    regole: { ...regole, privata: true, nome: 'Sera riservata', numero: 4 },
    importo: t.stack,
  });
  const codice = v(2).codice!;
  await invia(3, { tipo: 'siedi', id: privato, codice, importo: t.stack });
  for (const i of [2, 3]) await invia(i, { tipo: 'pronto', id: privato });
  assert.deepEqual(sala.circuito(altro), { gare: [], personali: [] });
  const id = await invia(0, { tipo: 'crea', regole, importo: t.stack });
  assert.equal(sala.gare()[0]!.classifica.length, 0);
  await invia(1, { tipo: 'siedi', id, importo: t.stack });
  for (const i of [0, 1]) await invia(i, { tipo: 'pronto', id });
  const prima = sala.circuito(altro);
  const pubblico = JSON.stringify(prima);
  for (const dato of [
    privato,
    'Sera riservata',
    codice,
    v(0).codice!,
    'holeCards',
    'playerId',
    ...persone.map((p) => p.id),
  ])
    assert(!pubblico.includes(dato));
  assert.deepEqual(
    prima.gare[0]!.classifica.map((p) => [p.posizione, p.stack]),
    [
      [1, t.stack],
      [1, t.stack],
    ],
  );
  await gioca(0, ActionType.Fold);
  const dopo = sala.gare()[0]!.classifica;
  assert.equal(dopo[0]!.stack + dopo[1]!.stack, 2 * t.stack);
  assert.deepEqual(
    dopo.map((p) => p.posizione),
    [1, 2],
  );
  assert.equal(dopo[0]!.posto, 1);
  assert.deepEqual(sala.circuito(persone[0]!.id).personali, []);
});

test('Lounge · più eliminati, parità a stack uguale, capienza e scadenza dello storico', () => {
  const posti = [80, 80, 40, 120, 100].map((stack, i) => ({ stack, id: String(i) }));
  const prima = { posti, mano: null };
  const s = {
    id: 'a',
    posti,
    regole,
    eliminati: ['5'],
    mano: {
      handId: 'mano',
      street: 'complete',
      players: posti.map((p) => ({ playerId: p.id, stack: p.stack >= 100 ? 210 : 0 })),
    },
  };
  const righe = arrivi(prima, s, 0);
  assert.deepEqual(
    righe.map((r) => [r.risultato.posizione, r.risultato.pari, r.risultato.partecipanti]),
    [
      [3, true, 6],
      [3, true, 6],
      [5, false, 6],
    ],
  );
  assert.deepEqual(arrivi(s, s, 1), []);
  const m = registriVolatili();
  for (let i = 0; i < 15; i++) m.scrivi(arrivi(prima, { ...s, id: String(i) }, i));
  assert.equal(m.archivio.recenti('0', 15).length, 12);
  assert.equal(m.archivio.recenti('0', 15)[0]!.quando, 14);
  assert.equal(m.archivio.recenti('0', 14 + durata).length, 0);
});

test(
  'Lounge · esito privato dopo all-in, uscita e riavvio, escluso dall’account estraneo',
  { skip: !isBuiltin('node:sqlite') },
  async () => {
    const dir = mkdtempSync(join(tmpdir(), 'pz-circuito-'));
    const file = join(dir, 't.sqlite');
    const db = allenamento(file, () => 0);
    const { sala, persone, invia, v, gioca, passa } = ambiente(db);
    let secondo: Lounge | undefined;
    try {
      await sala.avvia();
      const id = await invia(0, {
        tipo: 'crea',
        regole: { ...regole, privata: true, modo: 'torneo' },
        importo: t.stack,
      });
      await invia(1, { tipo: 'siedi', id, codice: v(0).codice, importo: t.stack });
      for (const i of [0, 1]) await invia(i, { tipo: 'pronto', id });
      await invia(0, { tipo: 'inizia', id });
      for (let i = 0; i < 16 && !v(0).vincitore; i++) {
        const n = v(0).mano!.isYourTurn ? 0 : 1;
        await gioca(n, ActionType.AllIn);
        await gioca(
          1 - n,
          v(1 - n).mano!.availableActions.some((a) => a.type === ActionType.Call)
            ? ActionType.Call
            : ActionType.AllIn,
        );
        if (!v(0).vincitore) await passa(15000);
      }
      const vincitore = v(0).vincitore!;
      assert(vincitore);
      const primo = persone[0]!.id === vincitore ? 0 : 1;
      const primaUscita = v(1 - primo).mano!.players;
      await invia(primo, { tipo: 'esci', id });
      const rimasto = v(1 - primo);
      assert.equal(rimasto.presenti, 1);
      assert.equal(rimasto.posti.length, 1);
      assert.deepEqual(rimasto.mano!.players, primaUscita);
      assert.equal(rimasto.mano!.players.find((p) => p.playerId === vincitore)?.name, persone[primo]!.nome);
      await invia(1 - primo, { tipo: 'esci', id });
      await sala.ferma();
      secondo = new Lounge({ ora: () => 300000, archivio: allenamento(file, () => 300000) });
      await secondo.avvia();
      for (const persona of persone.slice(0, 2)) {
        const archivio = secondo.circuito(persona.id);
        assert.equal(archivio.gare.length, 0);
        assert.equal(archivio.personali.length, 1);
        const esito = archivio.personali[0]!;
        assert.equal(esito.posizione, persona.id === vincitore ? 1 : 2);
        assert.equal(esito.partecipanti, 2);
        assert.deepEqual(Object.keys(esito).sort(), [
          'arena',
          'modo',
          'pari',
          'partecipanti',
          'posizione',
          'quando',
        ]);
      }
      assert.deepEqual(secondo.circuito(persone[3]!.id).personali, []);
    } finally {
      await secondo?.ferma();
      db.chiudi?.();
      rmSync(dir, { recursive: true, force: true });
    }
  },
);
