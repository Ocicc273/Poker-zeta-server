import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { base, richiesta, giocatore } from './lounge.test.js';
import { regole } from '../lounge/regole.js';
import { Lounge } from '../lounge/servizio.js';
import { allenamento } from '../lounge/allenamento.js';
import { soglie } from '../journey/tappe.js';
import { ActionType } from '../engine/index.js';
import { durataPosto } from '../lounge/partita.js';
import type { Regole, Richiesta } from '../lounge/protocol.js';

const { soloInvitati: _i, ...comuni } = base;
const tappa = (patch: Partial<Regole> = {}): Regole => ({
  ...comuni,
  numero: 5,
  nome: 'Tavolo della tappa',
  privata: false,
  viaggio: true,
  bot: 4,
  posti: 8,
  variante: 'holdem',
  modo: 'ring',
  valuta: 'fiches',
  livello: 1,
  minimo: 2000,
  massimo: 10000,
  ante: 0,
  secondi: 20,
  banca: true,
  rientro: true,
  arena: 'macao',
  ...patch,
});
async function banco() {
  const dir = await mkdtemp(join(tmpdir(), 'tappa-'));
  let t = 1_000_000;
  const crea = () =>
    new Lounge({ automatici: true, contemporanee: 8, ora: () => t, archivio: allenamento(join(dir, 't.sqlite'), () => t) });
  const b = {
    sala: crea(),
    ora: () => t,
    async passa(ms: number) {
      t += ms;
      await b.sala.aggiorna();
    },
    async riavvia() {
      await b.sala.ferma();
      b.sala = crea();
      await b.sala.avvia();
    },
    invia: (io: { id: string; nome: string }, q: object) =>
      b.sala.invia(io, { richiesta: richiesta(), ...q } as Richiesta),
    async fine() {
      await b.sala.ferma();
      await rm(dir, { recursive: true, force: true });
    },
    // Gioca finché la condizione è vera. Le persone passano o bussano.
    async finche(persone: { id: string; nome: string }[], fermo: () => boolean) {
      for (let i = 0; i < 600; i++) {
        if (fermo()) return;
        let mosso = false;
        for (const p of persone) {
          const q = b.sala.vista(p.id);
          if (!q?.mano?.isYourTurn) continue;
          const bussa = q.mano.availableActions.some((a) => a.type === ActionType.Check);
          await b.invia(p, {
            tipo: 'azione',
            id: q.id,
            mano: q.mano.handId,
            versione: q.versione,
            azione: bussa ? ActionType.Check : ActionType.Fold,
          });
          mosso = true;
        }
        if (!mosso) await b.passa(1000);
      }
      assert.fail('La mano non arriva alla condizione attesa.');
    },
  };
  await b.sala.avvia();
  return b;
}

test('Tappa · regole fisse del server, tutte le tappe ammesse, nessun saldo', () => {
  const ok = (r: Regole) => regole(r, false, false, true);
  for (const arena of Object.keys(soglie)) assert.equal(ok(tappa({ arena })).arena, arena);
  assert(ok(tappa({ variante: 'omaha', numero: 7 })));
  assert.throws(() => regole(tappa(), true, false, true));
  for (const patch of [
    { nome: 'Nome libero' }, { arena: 'inventata' }, { arena: 'constructor' }, { privata: true }, { posti: 7 }, { bot: 5 }, { bot: 1 },
    { numero: 1 }, { variante: 'omaha' }, { minimo: 3000 }, { massimo: 9000 }, { rientro: false },
    { modo: 'sng' }, { valuta: 'z_coins' }, { secondi: 10 }, { ante: 10 },
  ])
    assert.throws(() => ok(tappa(patch as Partial<Regole>)), JSON.stringify(patch));
});

test('Tappa · due persone insieme condividono la sala, stack diversi, mano automatica e carte protette', async () => {
  const b = await banco();
  try {
    const [a, c, altrove] = [giocatore(), giocatore(), giocatore()];
    for (const p of [a, c, altrove]) b.sala.presenza(p.id, true);
    const [x, y, z] = await Promise.all([
      b.invia(a, { tipo: 'crea', regole: tappa(), importo: 2000 }),
      b.invia(c, { tipo: 'crea', regole: tappa(), importo: 10000 }),
      b.invia(altrove, { tipo: 'crea', regole: tappa({ arena: 'taranto' }), importo: 5000 }),
    ]);
    assert.equal(x, y);
    assert.notEqual(x, z);
    await assert.rejects(b.invia(giocatore(), { tipo: 'crea', regole: tappa(), importo: 1999 }));
    await assert.rejects(b.invia(a, { tipo: 'crea', regole: tappa(), importo: 2000 }));
    const elenco = b.sala.elenco('');
    assert(elenco.tavoli.every((t) => !t.sala && !t.riservata), 'la Lounge resta distinta');
    const macao = elenco.viaggio!.find((s) => s.regole.arena === 'macao')!;
    assert.deepEqual([macao.presenti, macao.persone], [6, 2]);
    assert.equal(b.sala.vista(a.id)!.mano, null);
    await b.passa(3600);
    const v = b.sala.vista(a.id)!;
    assert(v.mano && v.mano.players.length === 6);
    assert.deepEqual(v.posti.filter((p) => !p.bot).map((p) => p.stack), [2000, 10000]);
    for (const p of v.mano.players) assert.equal(!!p.holeCards, p.playerId === a.id);
    const spettatore = b.sala.vista(giocatore().id, x)!;
    assert(spettatore.mano!.players.every((p) => p.holeCards === null) && !spettatore.codice);
  } finally {
    await b.fine();
  }
});

test('Tappa · chi chiede ancora sei posti riceve una sala a otto', () => {
  assert.equal(regole(tappa({ posti: 6 }), false, false, true).posti, 8);
});

test('Tappa piena · la persona prenota la sedia dell’IA, entra a mano conclusa; al nono si apre un’altra sala', async () => {
  const b = await banco();
  try {
    const p = Array.from({ length: 9 }, giocatore);
    for (const v of p) b.sala.presenza(v.id, true);
    const id = await b.invia(p[0]!, { tipo: 'crea', regole: tappa(), importo: 4000 });
    await b.invia(p[1]!, { tipo: 'crea', regole: tappa(), importo: 4000 });
    await b.passa(3600);
    const mano = b.sala.vista(p[0]!.id)!.mano!.handId;
    for (const v of p.slice(2, 8))
      assert.equal(await b.invia(v, { tipo: 'crea', regole: tappa(), importo: 6000 }), id);
    // Le prime due persone trovano una sedia libera, le altre quattro prenotano quella di un'IA.
    assert(!b.sala.vista(p[2]!.id)!.subentro && !b.sala.vista(p[3]!.id)!.subentro);
    const attesa = b.sala.vista(p[7]!.id)!;
    assert(attesa.subentro && attesa.mano!.handId === mano, 'mano in corso intatta');
    assert(attesa.mano!.players.every((x) => !x.holeCards));
    const nono = await b.invia(p[8]!, { tipo: 'crea', regole: tappa(), importo: 6000 });
    assert.notEqual(nono, id);
    await b.finche(p.slice(0, 2), () => b.sala.vista(p[7]!.id)!.posti.some((x) => x.id === p[7]!.id));
    const q = b.sala.vista(p[2]!.id)!;
    assert.deepEqual([q.persone, q.posti.filter((x) => x.bot).length, q.presenti], [8, 0, 8]);
    // Cinque persone lasciano. L'IA torna tra due mani, con una sedia libera.
    for (const v of p.slice(3, 8)) await b.invia(v, { tipo: 'esci', id });
    await b.finche(p.slice(0, 3), () => {
      const s = b.sala.vista(p[0]!.id)!;
      return s.posti.some((x) => x.bot) && !!s.mano && !s.mano.isHandComplete;
    });
    assert.equal(b.sala.vista(p[0]!.id)!.posti.length, 5);
  } finally {
    await b.fine();
  }
});

test('Tappa · perdita di rete, riavvio, rientro e chiusura senza persone', async () => {
  const b = await banco();
  try {
    const [a, c] = [giocatore(), giocatore()];
    for (const p of [a, c]) b.sala.presenza(p.id, true);
    const op = richiesta();
    const q = { tipo: 'crea', regole: tappa({ variante: 'omaha', numero: 7 }), importo: 3000, richiesta: op };
    const id = await b.invia(a, q);
    assert.equal(await b.invia(a, q), id, 'la stessa richiesta non apre un secondo posto');
    await b.invia(c, { ...q, richiesta: richiesta() });
    await b.passa(3600);
    const prima = b.sala.vista(a.id)!;
    assert.equal(prima.mano!.players.find((p) => p.playerId === a.id)!.holeCards!.length, 4);
    b.sala.presenza(c.id, false);
    await b.riavvia();
    b.sala.presenza(a.id, true);
    const dopo = b.sala.vista(a.id)!;
    assert.equal(dopo.mano!.handId, prima.mano!.handId);
    assert.deepEqual(dopo.mano!.players.map((p) => p.stack), prima.mano!.players.map((p) => p.stack));
    b.sala.presenza(c.id, true);
    assert.equal(b.sala.vista(c.id)!.id, id);
    b.sala.presenza(c.id, false);
    for (let i = 0; i < durataPosto / 5000 + 30; i++) {
      await b.finche([a], () => !b.sala.vista(a.id)!.mano?.isYourTurn);
      await b.passa(5000);
    }
    assert(!b.sala.vista(a.id)!.posti.some((p) => p.id === c.id), 'posto liberato dopo il rientro mancato');
    await b.invia(a, { tipo: 'esci', id });
    await b.finche([a], () => !b.sala.ha(a.id));
    assert.deepEqual(b.sala.elenco('').viaggio, []);
  } finally {
    await b.fine();
  }
});
