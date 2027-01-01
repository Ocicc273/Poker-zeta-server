import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { Server } from 'socket.io';
import { CanaleLounge } from '../lounge/socket.js';
import { Lounge } from '../lounge/servizio.js';
import { comandi as c, type Quadro, type Ricevuta, type MioPosto } from '../lounge/protocol.js';
import { base } from './lounge.test.js';
import { catalogo } from '../lounge/regole.js';

test('Lounge · più gruppi Socket.IO, privacy, emote, sostituzione del socket e fold', async () => {
  const http = createServer(),
    server = new Server(http);
  const canale = new CanaleLounge(new Lounge({ contemporanee: 3 }));
  const aperti: WebSocket[] = [];
  const attendi = async (ok: () => boolean) => {
    const fine = Date.now() + 3500;
    while (!ok()) {
      if (Date.now() > fine) throw Error('Evento mancante');
      await new Promise((r) => setTimeout(r, 10));
    }
  };
  await canale.avvia();
  server.on('connection', (s) => canale.collega(s, { id: s.handshake.auth.uid, nome: 'Luca' }));
  try {
    await new Promise<void>((r) => http.listen(0, '127.0.0.1', r));
    const a = http.address();
    assert(a && typeof a !== 'string');
    const uri = 'ws://127.0.0.1:' + a.port + '/socket.io/?EIO=4&transport=websocket';
    async function connetti(uid: string, soloElenco = false) {
      const ws = new WebSocket(uri);
      let bacheca = '';
      const posti: (MioPosto | null)[] = [];
      const ingressi: unknown[] = [],
        gare: unknown[] = [];
      aperti.push(ws);
      let i = 0,
        aperto = false,
        vista: Quadro | null = null,
        gesto = '';
      const risposte = new Map<number, (r: Ricevuta<unknown>) => void>();
      ws.onmessage = (e) => {
        const msg = String(e.data);
        if (msg.startsWith('0')) ws.send('40' + JSON.stringify({ uid }));
        if (msg.startsWith('40')) aperto = true;
        if (msg === '2') ws.send('3');
        if (msg.startsWith('42')) {
          const [k, v] = JSON.parse(msg.slice(2));
          if (k === c.elenco) bacheca = JSON.stringify(v.tavoli);
          if (k === c.partita) vista = v;
          if (k === c.posto) posti.push(v);
          if (k === c.accesso) ingressi.push(v);
          if (k === c.gare) gare.push(v);
          if (k === c.emote) gesto = v.gesto;
        }
        if (msg.startsWith('43')) {
          const ix = msg.indexOf('['),
            n = Number(msg.slice(2, ix));
          risposte.get(n)?.(JSON.parse(msg.slice(ix))[0]);
          risposte.delete(n);
        }
      };
      await attendi(() => aperto);
      const invia = (e: string, dati: unknown) =>
        new Promise<Ricevuta<unknown>>((ok, no) => {
          const id = ++i,
            t = setTimeout(() => no(Error('Nessuna conferma')), 3000);
          risposte.set(id, (r) => {
            clearTimeout(t);
            ok(r);
          });
          ws.send('42' + id + JSON.stringify([e, dati]));
        });
      const fai = (d: object) => invia(c.richiesta, { richiesta: randomUUID(), ...d });
      assert((await invia(soloElenco ? c.bacheca : c.segui, null)).ok);
      return {
        ws,
        invia,
        fai,
        ingressi,
        posti,
        gare,
        bacheca: () => bacheca,
        v: (): Quadro => vista!,
        gesto: () => gesto,
      };
    }
    const solo = await connetti(randomUUID()),
      ospite = randomUUID(),
      altro = randomUUID(),
      autorizzato = await connetti(ospite),
      giaSeduto = await connetti(altro),
      passanteSenzaPermesso = await connetti(randomUUID());
    assert(
      (
        await solo.fai({
          tipo: 'crea',
          regole: { ...base, numero: 4, privata: true, soloInvitati: true },
          importo: 3400,
        })
      ).ok,
    );
    const riservato = solo.v().id,
      chiave = { codice: solo.v().codice };
    const riferimento = randomUUID();
    assert((await solo.fai({ tipo: 'autorizza', id: riservato, per: ospite, richiesta: riferimento })).ok);
    const attuale = solo.v();
    const sonda = { revisione: attuale.revisione, operazione: riferimento };
    assert(Number.isSafeInteger(sonda.revisione));
    assert.deepEqual(await solo.invia(c.riscontro, sonda), {
      ok: true,
      valore: { ricevuta: riservato, aggiornato: false },
    });
    assert.equal(solo.v(), attuale, 'Un riscontro ordinario non rinvia le carte');
    assert.deepEqual(await solo.invia(c.riscontro, { revisione: null }), {
      ok: true,
      valore: { ricevuta: null, aggiornato: true },
    });
    assert.notEqual(solo.v(), attuale);
    assert.deepEqual(solo.v(), attuale);
    // Nessun modo di enumerare operazioni degli altri o di consultare un tavolo privato.
    assert.deepEqual(
      await passanteSenzaPermesso.invia(c.riscontro, { revisione: null, operazione: riferimento }),
      {
        ok: true,
        valore: { ricevuta: null, aggiornato: false },
      },
    );
    for (const q of [
      null,
      { revisione: -1 },
      { revisione: null, id: riservato },
      { revisione: 0, operazione: 'non valida' },
      { revisione: 0, autore: ospite },
    ])
      assert(!(await passanteSenzaPermesso.invia(c.riscontro, q)).ok);
    assert(!(await passanteSenzaPermesso.invia(c.dettaglio, chiave)).ok);
    const s = await autorizzato.invia(c.dettaglio, chiave);
    assert(s.ok);
    assert((await solo.fai({ tipo: 'autorizza', id: riservato, per: altro })).ok);
    assert((await giaSeduto.fai({ tipo: 'siedi', id: riservato, ...chiave, importo: 4050 })).ok);
    await attendi(() => autorizzato.ingressi.length === 1);
    assert.deepEqual(autorizzato.ingressi[0], {
      id: riservato,
      s: { ...(s.valore as object), presenti: 2, stato: 'attesa' },
    });
    assert((await solo.fai({ tipo: 'revoca', id: riservato, riferimento })).ok);
    await attendi(() => autorizzato.ingressi.length === 2);
    assert.deepEqual(autorizzato.ingressi[1], { id: riservato, s: null });
    assert.deepEqual(passanteSenzaPermesso.ingressi, []);
    assert.deepEqual(giaSeduto.ingressi, []);
    assert((await giaSeduto.fai({ tipo: 'esci', id: riservato })).ok);
    assert((await solo.fai({ tipo: 'esci', id: riservato })).ok);
    const direttore = await connetti(randomUUID()),
      visitatore = await connetti(randomUUID());
    assert(!(await visitatore.invia(c.circuito, { utente: ospite })).ok);
    assert.deepEqual(await visitatore.invia(c.circuito, true), {
      ok: true,
      valore: { gare: [], personali: [] },
    });
    const t = catalogo(false).torneo;
    const torneo = {
      ...base,
      numero: 2,
      modo: 'torneo',
      minimo: t.stack,
      massimo: t.stack,
      ante: 0,
      banca: false,
      rientro: false,
      secondi: t.secondi,
    };
    assert((await direttore.fai({ tipo: 'crea', regole: torneo, importo: t.stack })).ok);
    await attendi(() => visitatore.gare.length === 1);
    assert(!(await direttore.invia(c.circuito, true)).ok);
    assert.deepEqual(passanteSenzaPermesso.gare, []);
    const idEvento = direttore.v().id;
    const evento = JSON.stringify(visitatore.gare[0]);
    assert(evento.includes(idEvento));
    assert(!evento.includes(direttore.v().codice!));
    assert((await visitatore.invia(c.circuito, false)).ok);
    assert((await direttore.fai({ tipo: 'esci', id: idEvento })).ok);
    assert.deepEqual(await visitatore.invia(c.circuito, true), {
      ok: true,
      valore: { gare: [], personali: [] },
    });
    assert.equal(visitatore.gare.length, 1);
    const uid = randomUUID(),
      x = await connetti(uid),
      y = await connetti(randomUUID()),
      z = await connetti(randomUUID());
    assert((await x.fai({ tipo: 'crea', regole: base, importo: 2900 })).ok);
    const id = x.v().id;
    const passante = await connetti(uid, true);
    assert.equal(passante.v(), null);
    assert((await y.fai({ tipo: 'siedi', id, importo: 4500 })).ok);
    for (const persona of [x, y]) assert((await persona.fai({ tipo: 'pronto', id })).ok);
    assert((await z.invia(c.guarda, id)).ok);
    assert((await x.fai({ tipo: 'inizia', id })).ok);
    await attendi(() => !!z.v()?.mano);
    assert(z.v().mano!.players.every((p) => p.holeCards === null));
    assert(!z.v().codice);
    await attendi(() => passante.bacheca().includes('"stato":"partita"'));
    assert.equal(passante.v(), null);
    assert(!passante.bacheca().includes(x.v().codice!));
    const idHost = randomUUID();
    const privata = await connetti(idHost),
      altra = await connetti(randomUUID()),
      osservaAltra = await connetti(randomUUID());
    assert(
      (
        await privata.fai({
          tipo: 'crea',
          regole: { ...base, nome: 'Riservato', privata: true },
          importo: 3300,
        })
      ).ok,
    );
    const amici = await connetti(idHost, true);
    const estraneo = await connetti(randomUUID(), true);
    assert(!(await estraneo.invia(c.promemoria, { io: idHost })).ok);
    assert((await estraneo.invia(c.promemoria, null)).ok);
    assert.deepEqual(estraneo.posti, [null]);
    assert((await amici.invia(c.promemoria, null)).ok);
    const { numero, arena, modo, variante, posti } = base;
    assert.deepEqual(amici.posti, [
      {
        numero,
        nome: 'Riservato',
        arena,
        privata: true,
        modo,
        variante,
        posti,
        stato: 'preparazione',
        presenti: 1,
        ospito: true,
        collegato: true,
        inUscita: false,
      },
    ]);
    assert.equal(amici.v(), null);
    assert(!amici.bacheca().includes('Riservato'));
    assert(!(await amici.invia(c.segui, { schermo: 'x', trasferisci: true })).ok);
    assert(!(await amici.invia(c.segui, { schermo: randomUUID(), trasferisci: false, uid })).ok);
    assert.deepEqual(await amici.invia(c.segui, { schermo: randomUUID(), trasferisci: false }), {
      ok: true,
      valore: 'conferma',
    });
    assert.equal(amici.v(), null);
    assert(!(await amici.fai({ tipo: 'esci', id: privata.v().id })).ok);
    assert((await altra.fai({ tipo: 'crea', regole: { ...base, nome: 'Pubblico B' }, importo: 3300 })).ok);
    assert((await osservaAltra.invia(c.guarda, altra.v().id)).ok);
    assert.equal(osservaAltra.v().id, altra.v().id);
    assert(!(await osservaAltra.invia(c.guarda, privata.v().id)).ok);
    assert(!passante.bacheca().includes('Riservato'));
    assert(!passante.bacheca().includes(privata.v().id));
    assert(!passante.bacheca().includes(privata.v().codice!));
    assert((await altra.invia(c.emote, 'Risata')).ok);
    await attendi(() => osservaAltra.gesto() === 'Risata');
    assert.equal((await z.invia(c.emote, 'Risata')).ok, false);
    assert((await x.invia(c.emote, 'Saluto')).ok);
    assert.equal((await x.invia(c.emote, 'Inchino')).ok, false);
    await attendi(() => y.gesto() === 'Saluto');
    assert.equal(z.gesto(), 'Saluto');
    assert.equal(privata.gesto(), '');
    assert.equal(altra.gesto(), 'Risata');
    assert.equal(osservaAltra.gesto(), 'Risata');
    assert((await privata.fai({ tipo: 'esci', id: privata.v().id })).ok);
    await attendi(() => amici.posti.length === 2);
    assert.equal(amici.posti[1], null);
    assert.deepEqual(estraneo.posti, [null]);
    const h = x.v().mano!;
    const b = await connetti(uid, true);
    const schermo = randomUUID();
    assert.deepEqual(await b.invia(c.segui, { schermo, trasferisci: false }), {
      ok: true,
      valore: 'conferma',
    });
    assert.equal(b.v(), null);
    assert((await b.invia(c.segui, { schermo, trasferisci: true })).ok);
    assert(!(await x.invia(c.segui, null)).ok);
    assert((await passante.invia(c.promemoria, null)).ok);
    assert.equal(passante.posti[0]?.stato, 'partita');
    assert.equal(passante.posti[0]?.collegato, true);
    assert.equal(passante.v(), null);
    assert.deepEqual(b.v().mano!.players[0]!.holeCards, h.players[0]!.holeCards);
    const comando = {
      tipo: 'azione',
      id,
      azione: 'fold',
      mano: h.handId,
      versione: x.v().versione,
      richiesta: randomUUID(),
    };
    assert.equal((await x.fai(comando)).ok, false);
    x.ws.close();
    assert((await b.fai(comando)).ok);
    assert((await b.fai(comando)).ok);
    assert.equal(b.v().mano!.isHandComplete, true);
    assert.equal(b.v().posti[0]!.connesso, true);
    assert.equal(b.v().posti[0]!.stack, 2840);
    const stesso = await connetti(uid, true);
    assert((await stesso.invia(c.segui, { schermo, trasferisci: false })).ok);
    assert.equal(stesso.v().posti[0]!.stack, 2840);
    assert.equal(stesso.v().mano!.handId, h.handId);
    b.ws.close();
    stesso.ws.close();
    await attendi(() => y.v()?.posti[0]?.connesso === false);
    await attendi(() => passante.posti.at(-1)?.collegato === false);
    const r = await connetti(uid);
    assert.equal(r.v().posti[0]!.stack, 2840);
  } finally {
    aperti.forEach((ws) => ws.close());
    await canale.ferma();
    await new Promise<void>((r) => server.close(() => r()));
  }
});
