import test from 'node:test';
import assert from 'node:assert/strict';
import { bacheca, CanaleBacheca, type Fotografia } from '../lounge/pubblica.js';

const vuota: Fotografia = { chiuso: false, cash: null, twister: null, privato: false, altroTorneo: false, eventi: { pronti: true, elenco: [] } };
const riga = (f: Partial<Fotografia>, n: number) => bacheca({ ...vuota, ...f }).find((r) => r.n === n)!;
const stati = (f: Partial<Fotografia>) => bacheca({ ...vuota, ...f }).map((r) => r.stato);

test('Bacheca · nove righe in ordine con condizioni vere', () => {
  const righe = bacheca(vuota);
  assert.deepEqual(righe.map((r) => r.n), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.deepEqual(righe[0], { n: 1, stato: 'libero', posti: 8, livello: 1, sb: 50, bb: 100, min: 2000, max: 10000 });
  assert.deepEqual(righe[4], { n: 5, stato: 'libero', posti: 8, livello: 2, sb: 250, bb: 500, min: 10000, max: 50000 });
  assert.deepEqual([righe[7]!.posti, righe[7]!.min, righe[7]!.max, righe[8]!.min, righe[8]!.max], [3, 2000, 10000, 25000, 100000]);
  assert.equal(righe[1]!.stato, 'vuoto');
  assert.equal(righe[3]!.stato, 'privato');
  assert.equal(righe[5]!.stato, 'vuoto');
});
test('Bacheca · il proprio posto si riprende, gli altri aspettano', () => {
  assert.deepEqual(stati({ cash: { variant: 'holdem', buyIn: 4000 } }),
    ['tuo', 'vuoto', 'occupato', 'privato', 'occupato', 'vuoto', 'occupato', 'occupato', 'occupato']);
  // I bui mostrati sono quelli del tavolo aperto, non della riga.
  const alto = riga({ cash: { variant: 'omaha', buyIn: 1_000_000 } }, 7);
  assert.deepEqual([alto.stato, alto.livello, alto.sb, alto.bb, alto.buyIn], ['tuo', 4, 5000, 10000, 1_000_000]);
  assert.equal(riga({ twister: { buyIn: 50000 } }, 9).stato, 'tuo');
  assert.equal(riga({ twister: { buyIn: 50000 } }, 8).stato, 'occupato');
  assert.equal(riga({ privato: true }, 4).stato, 'tuo');
  assert.equal(riga({ privato: true }, 1).stato, 'occupato');
});
test('Bacheca · i prossimi due eventi, e chi è iscritto non prende altri posti', () => {
  const e = { id: 'a', name: 'Sabato Zeta', status: 'waiting' as const, capacity: 16, count: 16, scheduledAt: 500, startingStack: 3000, registered: false };
  const con = (...elenco: object[]) => ({ eventi: { pronti: true, elenco: elenco as never } });
  assert.deepEqual([riga(con(e), 2).stato, riga(con(e), 2).nome, riga(con(e), 2).presenti, riga(con(e), 2).stack], ['pieno', 'Sabato Zeta', 16, 3000]);
  assert.equal(riga(con(e), 6).stato, 'vuoto');
  const due = con({ ...e, count: 2 }, { ...e, id: 'b', count: 1, scheduledAt: 100 });
  assert.deepEqual([riga(due, 2).id, riga(due, 6).id, riga(due, 2).stato, riga(due, 1).stato], ['b', 'a', 'iscrizioni', 'libero']);
  const mio = con({ ...e, count: 2, scheduledAt: 1 }, { ...e, id: 'b', registered: true, scheduledAt: 900 });
  assert.deepEqual([riga(mio, 2).id, riga(mio, 2).stato, riga(mio, 1).stato], ['b', 'iscritto', 'occupato']);
  assert.equal(riga(con({ ...e, status: 'running' }), 2).stato, 'partita');
  assert.equal(riga(con({ ...e, status: 'running', registered: true }), 2).stato, 'tuo');
  assert.deepEqual([riga(con({ ...e, status: 'finished', registered: true }), 2).stato, riga(con({ ...e, status: 'finished', registered: true }), 1).stato], ['vuoto', 'libero']);
  assert.equal(riga({ eventi: { pronti: false, elenco: [] } }, 6).stato, 'indisponibile');
  assert.equal(riga({ altroTorneo: true }, 1).stato, 'occupato');
});
test('Bacheca · in chiusura nessun nuovo ingresso, il proprio posto resta', () => {
  const f = { chiuso: true, cash: { variant: 'holdem' as const, buyIn: 4000 } };
  assert.deepEqual(stati(f), ['tuo', ...Array(8).fill('indisponibile')]);
});
test('Bacheca · avvisa soltanto chi guarda e solo quando cambia', () => {
  let cash: Fotografia['cash'] = null;
  const arrivi: string[] = [];
  const c = new CanaleBacheca((id) => ({ ...vuota, cash: id === 'a' ? cash : null }));
  c.osserva('s1', 'a', (r) => arrivi.push('a:' + r[0]!.stato));
  c.osserva('s2', 'b', (r) => arrivi.push('b:' + r[0]!.stato));
  c.giro();
  assert.deepEqual(arrivi, []);
  cash = { variant: 'holdem', buyIn: 2000 };
  c.giro(); c.giro();
  assert.deepEqual(arrivi, ['a:tuo']);
  c.lascia('s1'); cash = null; c.giro();
  assert.deepEqual(arrivi, ['a:tuo']);
});
