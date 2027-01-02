import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { tappaDi } from '../journey/accesso.js';
import { eventiPodio, eventiTorneo } from '../game/mtt-progressi.js';
import { MttEngine, newTournament } from '../game/mtt-engine.js';
import { TournamentRoom } from '../game/tournament-room.js';
import { PrivateRoom } from '../game/private-room.js';
import { Room } from '../game/room.js';
import { TwisterRoom } from '../game/twister-room.js';
import { SeededRandomSource } from '../engine/cards.js';
import { ActionType } from '../engine/index.js';
import type { EventoProgresso } from '../journey/progress.js';
import type { TableView } from '../game/protocol.js';

const config = { name: 'Torneo di prova', capacity: 18, minimum: 2, startingStack: 1500,
  scheduledAt: 30000, levelMs: 60000, bigBlinds: [20, 40, 80, 160, 320, 640, 1280, 2560, 5120, 10240] };
const unici = (e: EventoProgresso[]) => assert.equal(new Set(e.map(x => x.eventId)).size, e.length, 'Identificatore ripetuto');

test('Progressi: la sala della mano è una tappa del viaggio o niente', () => {
  assert.equal(tappaDi('lounge-bar'), 'lounge-bar');
  for (const x of ['poker-lounge', 'constructor', 'inventata', '', null, undefined, 3, {}]) assert.equal(tappaDi(x), undefined);
});

/** Gioca un torneo intero. `assente` lascia scadere ogni turno. */
function torneo(n: number, assente?: string) {
  const e = new MttEngine(newTournament(randomUUID(), config, 0)), rng = new SeededRandomSource(99);
  for (let i = 0; i < n; i++) e.join(`p${i}`, `Player ${i}`, 0);
  const eventi: EventoProgresso[] = [];
  let now = 30000, prima = structuredClone(e.state), mani = 0;
  const salva = () => {
    const nuovi = eventiTorneo(prima, e.state);
    // Rileggere gli stessi due checkpoint dà gli stessi identificatori.
    assert.deepEqual(eventiTorneo(prima, JSON.parse(JSON.stringify(e.state))), nuovi);
    assert.deepEqual(eventiTorneo(e.state, e.state), []);
    if (e.state.roundSettled && !prima.roundSettled) mani += e.state.tables.reduce((a, t) => a + t.hand!.players.length, 0);
    eventi.push(...nuovi);
    prima = structuredClone(e.state);
  };
  e.tick(now, rng); salva();
  for (let i = 0; i < 4000 && e.state.status === 'running'; i++) {
    const t = e.state.tables.find(x => x.deadline !== null);
    if (!t) { now += 4000; e.tick(now, rng); } else if (t.hand!.toActPlayerId === assente) { now = t.deadline!; e.tick(now, rng); }
    else e.action(t.hand!.toActPlayerId!, { kind: 'action', requestId: randomUUID(), tournamentId: e.state.id, tableId: t.id,
      handId: t.hand!.handId, version: t.version, type: ActionType.AllIn }, now);
    salva();
  }
  assert.equal(e.state.status, 'finished');
  return { e, eventi, mani };
}

test('Progressi: torneo, una riga per mano e giocatore e tre posti premiati', () => {
  const { e, eventi, mani } = torneo(12);
  unici(eventi);
  const giocate = eventi.filter(x => x.handsPlayed), podio = eventi.filter(x => x.tournamentPlace);
  assert.equal(giocate.length, mani);
  assert.ok(giocate.every(x => x.mode === 'tournaments' && (x.handsWon === 0 || x.handsWon === 1)));
  assert.ok(giocate.some(x => x.handsWon === 1));
  assert.ok(podio.some(x => x.tournamentPlace === 1) && podio.every(x => x.tournamentPlace! <= 3));
  for (const p of podio) assert.equal(e.state.players.find(x => x.id === p.userId)!.place, p.tournamentPlace);
});

test('Progressi: chi non si presenta al torneo non matura mani né posti', () => {
  const { eventi } = torneo(3, 'p1');
  assert.ok(eventi.some(x => x.userId !== 'p1'));
  assert.ok(!eventi.some(x => x.userId === 'p1' && x.tournamentPlace));
});

test('Progressi: l’ultimo posto non paga mai', () => {
  const g = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, place: i + 1, presente: true }));
  assert.deepEqual(eventiPodio('t', g(2)).map(e => e.tournamentPlace), [1]);
  assert.deepEqual(eventiPodio('t', g(3)).map(e => e.tournamentPlace), [1, 2]);
  assert.deepEqual(eventiPodio('t', g(8)).map(e => e.tournamentPlace), [1, 2, 3]);
  assert.deepEqual(eventiPodio('t', [{ id: 'a', place: null, presente: true }, { id: 'b', place: 1 }, { id: 'c', place: 2, presente: true }]).map(e => e.userId), ['c']);
});

test('Progressi: torneo con iscrizione, mani agite e assenze', () => {
  const eventi: EventoProgresso[] = [];
  const r = new TournamentRoom('t1', [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }], 0, e => eventi.push(e));
  r.tick(0);
  for (let g = 0; g < 10 && !eventi.length; g++)
    r.act(r.hand!.toActPlayerId!, { id: 't1', handId: r.hand!.handId, version: r.version, type: ActionType.Fold }, 0);
  assert.equal(eventi.length, 2); unici(eventi);
  assert.equal(eventi.reduce((a, e) => a + e.handsWon!, 0), 1);
  // Seconda mano: il primo di turno lascia scadere il tempo e non matura niente.
  let now = r.nextHandAt; r.tick(now);
  const assente = r.hand!.toActPlayerId!;
  for (let g = 0; g < 20 && !r.hand!.payouts.length; g++) {
    if (r.hand!.toActPlayerId === assente) { now = r.deadline!; r.tick(now); }
    else r.act(r.hand!.toActPlayerId!, { id: 't1', handId: r.hand!.handId, version: r.version, type: ActionType.Check }, now);
  }
  assert.deepEqual(eventi.slice(2).map(e => e.userId), [assente === 'a' ? 'b' : 'a']);
});

test('Progressi: tavolo di Amici, mano numerata e assenti esclusi', async t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  let vista!: TableView;
  const esiti: [string, number][] = [];
  const room = new PrivateRoom({ code: 'PROVA', hostId: 'a', buyIn: 1000, manualStart: true, mani: 41,
    clubBlinds: { smallBlind: 50, bigBlind: 100, ante: 0 }, sendState: (_i, v) => { vista = v; }, sendError: () => {},
    onHandComplete: (id, { mano }) => { esiti.push([id, mano]); } });
  try {
    for (const id of ['a', 'b', 'c']) room.siediti(id, id, 10000);
    room.avviaDaHost('a'); t.mock.timers.tick(2000);
    const assente = vista.toActPlayerId!;
    for (let g = 0; g < 200 && !esiti.length; g++) {
      if (vista.toActPlayerId === assente) { t.mock.timers.tick(5000); continue; }
      const chi = vista.toActPlayerId!; room.inviaA(chi);
      room.azione(chi, vista.availableActions!.some(a => a.type === ActionType.Check) ? ActionType.Check : ActionType.Call);
    }
    assert.equal(esiti.length, 2);
    assert.ok(esiti.every(([id, mano]) => id !== assente && mano === 42));
  } finally { room.close(); }
});

test('Progressi: tavolo ordinario, la mano lasciata scadere non conta', async t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  const gioca = (presente: boolean) => {
    let vista!: TableView; const esiti: boolean[] = []; let scaduti = 0;
    const room = new Room({ roomId: 'cash', humanPlayerId: 'io', humanName: 'Io', buyIn: 1000, botStacks: [1000, 1000, 1000, 1000],
      sendState: v => { vista = v; }, sendError: m => { if (m === 'Tempo scaduto.') scaduti++; },
      onHandComplete: ({ won }) => { esiti.push(won); } });
    room.start();
    for (let g = 0; g < 3000 && !esiti.length && scaduti < 3; g++) {
      if (presente && vista.toActPlayerId === 'io') room.handleHumanAction(ActionType.Fold);
      t.mock.timers.tick(500);
    }
    room.close();
    return { esiti, scaduti };
  };
  assert.equal(gioca(true).esiti.length, 1);
  const assente = gioca(false);
  assert.ok(assente.scaduti >= 1 && assente.esiti.every(v => v));
});

test('Progressi: Twister, una segnalazione per mano giocata e nessuna per le assenze', async t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  const gioca = (presente: boolean) => {
    let vista!: TableView, finita = false; const esiti: boolean[] = []; let scaduti = 0;
    const room = new TwisterRoom({ roomId: 'tw', humanPlayerId: 'io', humanName: 'Io', buyIn: 1000, multiplier: 2,
      sendState: v => { vista = v; }, sendError: m => { if (m === 'Tempo scaduto.') scaduti++; }, onFinish: () => { finita = true; },
      onHandComplete: ({ won }) => { esiti.push(won); } });
    room.start();
    for (let g = 0; g < 4000 && !finita && esiti.length < 3 && scaduti < 6; g++) {
      if (presente && vista.toActPlayerId === 'io') room.handleHumanAction(ActionType.Fold);
      t.mock.timers.tick(500);
    }
    room.close();
    return { esiti, scaduti };
  };
  assert.ok(gioca(true).esiti.length >= 1);
  const assente = gioca(false);
  assert.ok(assente.scaduti >= 1);
  // Le uniche mani segnalate sono quelle vinte senza mai dover decidere.
  assert.ok(assente.esiti.every(v => v));
});
