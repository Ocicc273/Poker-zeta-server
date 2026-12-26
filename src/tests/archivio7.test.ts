import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { banco, attendi } from './partita-locale.js';
import { configurazione } from '../config/postgres7.js';

test('Archivio 7 · solo server PostgreSQL dedicato', () => {
  assert.throws(() => configurazione('postgres://pz:abc@127.0.0.1/pz7_archivio_prove', false));
  assert.throws(() => configurazione('postgres://pz:abc@127.0.0.1/ufficiale', true));
  assert.throws(() => configurazione('postgres://pz:abc@localhost/pz7_archivio_prove', false));
});
test('Archivio 7 · ripartenza, account separati, pass album, supporto e simulazione', async () => {
  const origin = 'https://prova.pz.invalid';
  const dir = mkdtempSync(join(tmpdir(), 'test7-'));
  const deposito = process.env.TEST_PG7;
  if (deposito && new URL(deposito).hostname !== '127.0.0.1') throw Error('Solo PostgreSQL locale.');
  const b = await banco(() => 0, {
    percorso: '',
    etichetta: '',
    soloAllenamento: origin,
    integrata: true,
    cartella: deposito ? undefined : dir,
    deposito,
    vault: true,
  });
  const a = b.apri(),
    d = b.apri();
  const scope = (id: string) =>
    createHash('sha256')
      .update('pz6.local:' + id)
      .digest('hex');
  async function invia(utente: typeof a, canale: string, azione: unknown, id?: string) {
    const res = await fetch(b.url + '/permesso/' + canale, {
      method: 'POST',
      headers: {
        origin,
        authorization: 'Bearer ' + utente.token,
        'content-type': 'application/json',
      },
      body: JSON.stringify(canale === 'album' ? scope(id ?? utente.id) : null),
    });
    if (id) {
      assert.equal(res.status, 403);
      return;
    }
    assert.equal(res.status, 200);
    const payload = await res.json();
    const Nodo = WebSocket as typeof WebSocket & {
      new (url: string, opt: { headers: { origin: string } }): WebSocket;
    };
    const ws = new Nodo(b.url.replace('http:', 'ws:') + '/socket.io/?EIO=4&transport=websocket', {
      headers: { origin },
    });
    const p = '/' + canale + ',';
    let esito: any;
    ws.onmessage = (e) => {
      const x = String(e.data);
      if (x[0] === '0') ws.send('40' + p + JSON.stringify(payload));
      if (x.startsWith('40' + p)) ws.send('42' + p + '1' + JSON.stringify(['richiesta', azione]));
      if (x.startsWith('43' + p)) esito = JSON.parse(x.slice(x.indexOf('[')))[0];
    };
    try {
      await attendi(() => !!esito, canale);
      assert.equal(esito.ok, true);
      return esito;
    } finally {
      ws.close();
    }
  }
  try {
    await b.avvia();
    const servizi = (await (await fetch(b.url + '/readyz')).json()) as Record<string, boolean>;
    assert.ok(servizi.archivio && servizi.vault);
    async function abito(persona: typeof a, richiesta: unknown, status = 200, reparto = 'guardaroba') {
      const res = await fetch(b.url + '/permesso/' + reparto, {
        method: 'POST',
        headers: {
          origin,
          authorization: 'Bearer ' + persona.token,
          'content-type': 'application/json',
        },
        body: JSON.stringify(richiesta),
      });
      assert.equal(res.status, status);
      return res.ok ? res.json() : null;
    }
    await abito(a, { modello: 'bouncer', versione: 0 }, 403);
    await abito(a, { modello: 'onyx', versione: 0 }, 403);
    assert.deepEqual(await abito(a, { modello: 'ocicc', versione: 0 }), {
      versione: 1,
      modello: 'ocicc',
    });
    assert.deepEqual(await abito(a, { modello: 'zena', versione: 0 }), {
      versione: 1,
      modello: 'ocicc',
      conflitto: true,
    });
    await invia(a, 'album', {}, d.id);
    const album = await invia(a, 'album', { azione: 'collega' });
    const oggi = Math.floor(Date.now() / 86400000);
    const voci = [['visita', oggi, [oggi]]];
    await invia(a, 'album', {
      azione: 'unisci',
      edizione: album.edizione,
      voci,
    });
    const sim = await invia(a, 'vault', {
      tipo: 'apri',
      chiave: randomUUID(),
      versione: 0,
    });
    await invia(a, 'supporto', { azione: 'storico' });
    // Rientro prima della mano, stesso sorteggio e stessa partita.
    const SocketTest = WebSocket as typeof WebSocket & {
      new (url: string, opt: { headers: { origin: string } }): WebSocket;
    };
    async function twister(prima: boolean) {
      const ws = new SocketTest(
        b.url.replace('http:', 'ws:') + '/allenamento-7/socket.io/?EIO=4&transport=websocket',
        { headers: { origin } },
      );
      let esito: any;
      ws.onmessage = (e) => {
        const m = String(e.data);
        if (m.startsWith('0')) ws.send('40' + JSON.stringify({ token: a.token, twister: 2000 }));
        if (m.startsWith('42')) {
          const [k, v] = JSON.parse(m.slice(2));
          if (k === 'tw:stato' && Boolean(v.view.handId) !== prima) esito = v;
        }
      };
      try {
        await attendi(() => !!esito, 'Twister', 7200);
        return esito;
      } finally {
        ws.close();
      }
    }
    const intro = await twister(true),
      gioco = await twister(false);
    assert.equal(intro.view.players.length, 3);
    assert.ok(intro.attesa > 0 && intro.scala.includes(intro.quota));
    assert.equal(gioco.round, intro.round);
    assert.equal(gioco.quota, intro.quota);
    assert.equal(gioco.view.twisterMultiplier, intro.quota);
    const ordine = {
      azione: 'compra',
      id: 'maze',
      prezzo: 10000,
      revisione: 0,
    };
    const shop = (d: unknown) => abito(a, d, 200, 'emporio');
    const saldo = (await shop(null)).saldo;
    const esiti = await Promise.all([shop(ordine), shop(ordine)]);
    assert.equal(esiti.filter((x) => x.errore).length, 1);
    const installati = await shop({
      azione: 'installa',
      posto: 2,
      id: 'maze',
      revisione: 1,
    });
    assert.equal(installati.saldo, saldo - 10000);
    assert.deepEqual(installati.posti, { maze: 2 });
    await b.ferma();
    await b.avvia();
    assert.deepEqual(await shop(null), installati);
    assert.deepEqual((await abito(d, null, 200, 'emporio')).posti, {});
    assert.deepEqual(await abito(a, null), { versione: 1, modello: 'ocicc' });
    assert.deepEqual(await abito(d, null), { versione: 0, modello: null });
    assert.deepEqual((await invia(a, 'album', { azione: 'collega' })).voci, voci);
    assert.deepEqual((await invia(d, 'album', { azione: 'collega' })).voci, []);
    assert.equal((await invia(a, 'vault', { tipo: 'leggi' })).stato.versione, sim.stato.versione);
    assert.equal(b.incassi.length + b.rientri.length, 0);
  } finally {
    await b.fine();
    rmSync(dir, { recursive: true, force: true });
  }
});
