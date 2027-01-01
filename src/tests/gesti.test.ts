import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { randomUUID } from 'node:crypto';
import { canaleGesti, type Segnale } from '../game/gesti.js';
import { MttEngine, newTournament } from '../game/mtt-engine.js';
import { MttService } from '../game/mtt-service.js';
import { SeededRandomSource } from '../engine/cards.js';
import type { MttRecord, MttStore } from '../wallet/mtt.js';

test('Reazioni: mittente autenticato, platea corrente e limite anche dopo la riconnessione', () => {
  let ora = 0;
  let posto = 's1';
  const messaggi: [string, Segnale][] = [];
  const collega = canaleGesti(
    (id, sid) => id === 'a' && sid === posto ? { tavolo: 'PZ', collegati: [posto, 's2', 's2'] } : undefined,
    (sid, msg) => messaggi.push([sid, msg]), () => ora,
  );
  const connetti = (id: string, account: string) => {
    const s = Object.assign(new EventEmitter(), { id });
    collega(s, account);
    return (msg: unknown) => {
      let ok: boolean | undefined;
      s.emit('client:gesti-7', msg, (value: boolean) => { ok = value; });
      return ok;
    };
  };
  const msg = { tavolo: 'PZ', gesto: 'Applauso', giocatore: 'b', testo: 'ignorato' };
  const invia = connetti('s1', 'a');
  assert.equal(invia(null), true);
  ora += 100;
  assert.equal(invia({ ...msg, tavolo: 'ALTRO' }), false);
  ora += 100;
  assert.equal(invia({ ...msg, gesto: 'Non valido' }), false);
  ora += 100;
  assert.equal(connetti('s3', 'c')(msg), false);
  assert.equal(invia(msg), true);
  const evento = { tavolo: 'PZ', gesto: 'Applauso', giocatore: 'a' };
  assert.deepEqual(messaggi, [['s1', evento], ['s2', evento]]);
  posto = 'nuovo';
  const rientro = connetti(posto, 'a');
  ora += 3750;
  assert.equal(rientro(msg), false);
  ora += 250;
  assert.equal(invia(msg), false);
  assert.equal(rientro(msg), true);
  assert.deepEqual(messaggi.slice(2), [['nuovo', evento], ['s2', evento]]);
});

test('MTT: niente gesti tra due tavoli distinti, spettatori o sessioni scollegate', async () => {
  const id = randomUUID();
  const torneo = new MttEngine(newTournament(id, { name: 'Finale', capacity: 18, minimum: 2,
    scheduledAt: 30000, levelMs: 60000, startingStack: 1500, bigBlinds: [20, 40] }, 0));
  for (let i=0; i<12; i++) torneo.join('p'+i, 'Player '+i, 0);
  torneo.tick(30000, new SeededRandomSource(90));
  const record: MttRecord = { id, snapshot: torneo.state, owner: null, epoch: 1, revision: 1 };
  const store = (async (a: string, p: Record<string, any> = {}) => {
    if (a === 'list') return [structuredClone(record)];
    if (a === 'access') return { admin: true };
    if (a === 'acquire') record.owner = p.owner;
    else if (a === 'commit') { record.snapshot = structuredClone(p.snapshot); record.revision++; }
    else if (a === 'release') record.owner = null;
    else throw Error(a);
    return structuredClone(record);
  }) as MttStore;
  const service = new MttService(store, () => 30010);
  try {
    await service.refresh();
    for (const p of [...torneo.state.players.map(p => p.id), 'admin']) await service.watch('s'+p, p, id, () => {});
    const [a,b] = torneo.state.tables;
    assert.ok(a && b);
    const [x,y] = a.seats;
    assert.ok(x && y);
    assert.equal(service.gesti(x, 's'+x), undefined); // lease non ancora acquisito
    await service.tick();
    const gruppo = service.gesti(x, 's'+x);
    assert.equal(gruppo?.tavolo, service.state(x,id).selected?.table?.tableId);
    assert.deepEqual(gruppo?.collegati.sort(), a.seats.map(p=>'s'+p).sort());
    assert.equal(service.gesti(x, 's'+y), undefined);
    assert.equal(service.gesti('admin', 'sadmin'), undefined);
    service.disconnect('s'+y);
    assert.equal(service.gesti(x, 's'+x)?.collegati.includes('s'+y), false);
    assert.equal(service.gesti(y, 's'+y), undefined);
  } finally { await service.shutdown(); }
});
