import { randomUUID } from 'node:crypto';
import test from 'node:test';
import assert from 'node:assert/strict';
import { banco, attendi } from './partita-locale.js';
import { ClientEvent as C, ServerEvent as S, type TableView } from '../game/protocol.js';
import { MIN_BUY_IN } from '../game/table-config.js';
import { TWISTER_BUY_INS } from '../game/twister-room.js';
import { comandi as L } from '../lounge/protocol.js';
import { base } from './lounge.test.js';

test('Processo Match · rientro senza addebiti, perdita del dispositivo, Twister e riavvio', async () => {
  const b = await banco();
  const collegati: WebSocket[] = [];
  async function entra(token: string) {
    const ws = new WebSocket(b.url.replace('http:', 'ws:') + '/socket.io/?EIO=4&transport=websocket');
    collegati.push(ws);
    const notifiche: { event: string; dato: unknown }[] = [];
    const risposte = new Map<number, unknown>();
    let i = 0,
      negato = false;
    ws.onmessage = (e) => {
      const msg = String(e.data);
      if (msg.startsWith('0')) ws.send('40' + JSON.stringify({ token }));
      if (msg === '2') ws.send('3');
      if (msg.startsWith('44')) negato = true;
      if (msg.startsWith('42')) {
        const [event, dato] = JSON.parse(msg.slice(2));
        notifiche.push({ event, dato });
      }
      if (msg.startsWith('43')) {
        const ix = msg.indexOf('[');
        risposte.set(Number(msg.slice(2, ix)), JSON.parse(msg.slice(ix))[0]);
      }
    };
    const conta = (tipo: string) => notifiche.filter((n) => n.event === tipo).length;
    async function ricevi<T>(tipo: string) {
      await attendi(() => conta(tipo) > 0, 'Evento mancante ' + tipo);
      return notifiche.splice(
        notifiche.findIndex((n) => n.event === tipo),
        1,
      )[0].dato as T;
    }
    await attendi(() => negato || conta(S.Welcome) > 0, 'Attesa autenticazione');
    return {
      negato,
      ws,
      ricevi,
      conta,
      invia(tipo: string, dati?: object) {
        ws.send('42' + JSON.stringify([tipo, dati]));
      },
      async chiedi<T = string>(tipo: string, dati: object | null) {
        const n = ++i;
        ws.send('42' + n + JSON.stringify([tipo, dati]));
        await attendi(() => risposte.has(n), 'Risposta mancante ' + tipo);
        return risposte.get(n) as T;
      },
    };
  }
  try {
    await b.avvia();
    const sara = b.apri(),
      teo = b.apri(),
      gino = b.apri();
    assert((await entra('invalido')).negato);
    const a = await entra(sara.token),
      altro = await entra(teo.token);
    assert.equal((await a.ricevi<{ userId: string }>(S.Welcome)).userId, sara.id);
    const acquisto = { variant: 'omaha', accessId: randomUUID() };
    for (const [evt, dati] of [
      [C.JoinTable, { buyIn: 0 }],
      [C.JoinTable, { buyIn: MIN_BUY_IN, variant: 'sbagliata' }],
      [C.JoinTwister, { buyIn: TWISTER_BUY_INS[0] + 1 }],
      [C.JoinTable, { buyIn: MIN_BUY_IN, accessId: 1 }],
    ] as const) {
      a.invia(evt, dati);
      await a.ricevi(S.Error);
      await a.ricevi(S.TableClosed);
    }
    assert.equal(b.incassi.length, 0);
    assert.equal(await a.chiedi(C.ResumeSeat, acquisto), 'gone');
    const secondo = await entra(b.apri(sara.id).token);
    b.rallenta();
    a.invia(C.JoinTable, { ...acquisto, buyIn: MIN_BUY_IN });
    await attendi(() => b.incassi.length === 1, 'Ingresso');
    a.ws.close();
    assert.equal(await secondo.chiedi(C.ResumeSeat, acquisto), 'wait');
    b.libera();
    await attendi(() => a.ws.readyState === 3, 'Rete');
    let esito = 'wait';
    const fino = Date.now() + 3000;
    while (esito === 'wait' && Date.now() < fino) esito = await secondo.chiedi(C.ResumeSeat, acquisto);
    assert.equal(esito, 'ok');
    const posto = await secondo.ricevi<TableView>(S.TableState);
    assert.equal(posto.yourPlayerId, sara.id);
    assert.equal(posto.players.find((p) => p.playerId === sara.id)?.holeCards?.length, 4);
    assert(posto.players.filter((p) => p.isBot).every((p) => !p.holeCards));
    assert.equal(await altro.chiedi(C.ResumeSeat, acquisto), 'gone');
    const terzo = await entra(sara.token);
    for (const r of [
      { ...acquisto, variant: 'holdem' },
      { ...acquisto, accessId: randomUUID() },
      { ...acquisto, buyIn: MIN_BUY_IN },
    ]) {
      assert.equal(await terzo.chiedi(C.ResumeSeat, r), 'gone');
    }
    assert.equal(terzo.conta(S.TableState), 0);
    assert.equal(await terzo.chiedi(C.ResumeSeat, acquisto), 'ok');
    assert.equal((await terzo.ricevi<TableView>(S.TableState)).handId, posto.handId);
    await secondo.ricevi(S.SeatMoved);
    for (const e of [C.LeaveTable, C.Action, C.NextHand]) {
      secondo.invia(e, { type: 'fold' });
      assert.match((await secondo.ricevi<{ message: string }>(S.Error)).message, /altro collegamento/);
    }
    secondo.ws.close();
    assert.equal(await terzo.chiedi(C.ResumeSeat, acquisto), 'ok');
    const crea = { tipo: 'crea', regole: base, importo: base.minimo };
    const lounge = async (s: typeof altro) => {
      assert((await s.chiedi<{ ok: boolean }>(L.segui, null)).ok);
      return (await s.chiedi<{ ok: boolean }>(L.richiesta, { ...crea, richiesta: randomUUID() })).ok;
    };
    assert.equal(await lounge(terzo), false);
    assert.equal(await lounge(altro), true);
    altro.invia(C.JoinTable, { buyIn: MIN_BUY_IN });
    await altro.ricevi(S.Error);
    const t = await entra(gino.token),
      r = { variant: 'twister', accessId: randomUUID() };
    t.invia(C.JoinTwister, { buyIn: TWISTER_BUY_INS[0], accessId: r.accessId });
    const tv = await t.ricevi<TableView>(S.TableState);
    assert(tv.twisterMultiplier);
    const t2 = await entra(gino.token);
    assert.equal(await t2.chiedi(C.ResumeSeat, r), 'ok');
    const tv2 = await t2.ricevi<TableView>(S.TableState);
    assert.equal(tv.twisterMultiplier, tv2.twisterMultiplier);
    assert.equal(tv2.twisterBuyIn, TWISTER_BUY_INS[0]);
    assert.equal(tv.handId, tv2.handId);
    await t.ricevi(S.SeatMoved);
    t.invia(C.Action, { type: 'fold' });
    assert.match((await t.ricevi<{ message: string }>(S.Error)).message, /altro collegamento/);
    assert.deepEqual(
      b.incassi.map((x) => [x.userId, x.buyIn]),
      [
        [sara.id, MIN_BUY_IN],
        [gino.id, TWISTER_BUY_INS[0]],
      ],
    );
    await b.ferma();
    assert.deepEqual(b.rientri.map((x) => x.sessionId).sort(), b.incassi.map((x) => x.sessionId).sort());
    await b.avvia();
    assert.equal(await (await entra(sara.token)).chiedi(C.ResumeSeat, acquisto), 'gone');
    assert.equal(await (await entra(gino.token)).chiedi(C.ResumeSeat, r), 'gone');
    assert.equal(b.incassi.length, 2);
    // Spegnimento mentre il primo addebito è ancora in transito.
    const ultimo = await entra(b.apri().token);
    assert.equal((await fetch(b.url + '/readyz')).status, 200);
    b.rallenta();
    ultimo.invia(C.JoinTable, { accessId: randomUUID(), variant: 'holdem', buyIn: MIN_BUY_IN });
    await attendi(() => b.incassi.length === 3, 'Ultimo ingresso');
    const arresto = b.ferma();
    try {
      let status = 200;
      const limite = Date.now() + 1500;
      do {
        status = (await fetch(b.url + '/readyz')).status;
      } while (status === 200 && Date.now() < limite);
      assert.equal(status, 503);
    } finally {
      b.libera();
      await arresto;
    }
    assert.deepEqual(b.rientri.map((x) => x.sessionId).sort(), b.incassi.map((x) => x.sessionId).sort());
    assert.equal(
      b.rientri.find((x) => x.sessionId === b.incassi[1].sessionId)?.finalStack,
      TWISTER_BUY_INS[0],
    );
  } finally {
    for (const ws of collegati) ws.close();
    await b.fine();
  }
});
