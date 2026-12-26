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
      headers: { origin, authorization: 'Bearer ' + utente.token, 'content-type': 'application/json' },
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
    async function abito(persona: typeof a, richiesta: unknown, status = 200) {
      const res = await fetch(b.url + '/permesso/guardaroba', {
        method: 'POST',
        headers: { origin, authorization: 'Bearer ' + persona.token, 'content-type': 'application/json' },
        body: JSON.stringify(richiesta),
      });
      assert.equal(res.status, status);
      return res.ok ? res.json() : null;
    }
    await abito(a, { modello: 'bouncer', versione: 0 }, 403);
    await abito(a, { modello: 'onyx', versione: 0 }, 403);
    assert.deepEqual(await abito(a, { modello: 'ocicc', versione: 0 }), { versione: 1, modello: 'ocicc' });
    assert.deepEqual(await abito(a, { modello: 'zena', versione: 0 }), {
      versione: 1,
      modello: 'ocicc',
      conflitto: true,
    });
    await invia(a, 'album', {}, d.id);
    const album = await invia(a, 'album', { azione: 'collega' });
    const oggi = Math.floor(Date.now() / 86400000);
    const voci = [['visita', oggi, [oggi]]];
    await invia(a, 'album', { azione: 'unisci', edizione: album.edizione, voci });
    const sim = await invia(a, 'vault', { tipo: 'apri', chiave: randomUUID(), versione: 0 });
    await invia(a, 'supporto', { azione: 'storico' });
    await b.ferma();
    await b.avvia();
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
