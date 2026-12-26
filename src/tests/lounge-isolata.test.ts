import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { soglie } from '../journey/tappe.js';
import { allenamentoSeparato } from '../config/allenamento.js';
import { banco, attendi } from './partita-locale.js';
import { base, richiesta } from './lounge.test.js';
import { comandi, type Quadro, type Ricevuta } from '../lounge/protocol.js';

const sito = 'https://prova.pz.invalid';
test('Solo Lounge · configurazione separata e origini esatte', () => {
  const env = {
    PZ_LOUNGE_7: 'practice',
    PZ_LOUNGE_ORIGINI: sito,
    PZ_LOUNGE_DB: join(tmpdir(), 'stanza.sqlite'),
    PZ_LOUNGE_VOLUME: 'sala-prova',
    PZ_LOUNGE_RIPRESA: '1',
    SUPABASE_URL: 'https://dati.pz.invalid',
    SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_esempio',
  };
  const c = allenamentoSeparato(env);
  assert.deepEqual(c.origini, [sito]);
  assert(c.ripresa);
  for (const origin of [
    '',
    sito + '/',
    sito + '/invito',
    'https://*.pz.invalid',
    'http://prova.pz.invalid',
    'null',
    '*',
    'https://utente@prova.pz.invalid',
    sito + ',',
    'http://localhost:9000',
  ])
    assert.throws(() => allenamentoSeparato({ ...env, PZ_LOUNGE_ORIGINI: origin }));
  for (const k of [
    'MATCH_SERVER_SECRET',
    'PZ_LOUNGE_TEST_SECRET',
    'PZ_LOUNGE_TEST_URL',
    'SUPABASE_SERVICE_ROLE_KEY',
    'SUPABASE_SECRET_KEY',
  ])
    assert.throws(() => allenamentoSeparato({ ...env, [k]: 'inatteso' }));
  for (const [k, v] of [
    ['SUPABASE_PUBLISHABLE_KEY', 'sb_secret_non-valida'],
    ['PZ_LOUNGE_7', 'economia-test'],
    ['PZ_LOUNGE_VOLUME', ''],
    ['PZ_LOUNGE_RIPRESA', ''],
    ['PZ_LOUNGE_DB', 'volume.sqlite'],
    ['SUPABASE_URL', 'http://esterno.invalid'],
  ])
    assert.throws(() => allenamentoSeparato({ ...env, [k]: v }));
});

test('Solo Lounge · origine browser, due posti, riavvio e sole letture con livello verificato', async () => {
  const root = await mkdtemp(join(tmpdir(), 'pz-sala-'));
  const b = await banco(() => soglie['gold-coast'].xp, {
    percorso: join(root, 'partite.sqlite'),
    etichetta: 'sala-7',
    soloAllenamento: sito,
  });
  const posto = b.apri(),
    ospite = b.apri(undefined, null);
  const collegati: WebSocket[] = [];
  const url = b.url.replace('http:', 'ws:') + '/allenamento-7/socket.io/?EIO=4&transport=websocket';
  function collega(token: string, origin?: string) {
    // Node accetta le intestazioni del browser come seconda opzione.
    // La firma web della libreria DOM distingue solo i sottoprotocolli.
    const WebSocketNodo = WebSocket as typeof WebSocket & {
      new (url: string, opzioni: { headers: Record<string, string> }): WebSocket;
    };
    const ws = new WebSocketNodo(url, { headers: origin ? { origin } : {} });
    collegati.push(ws);
    let pronto = false,
      rifiuto = false,
      ultimo: Quadro | null | undefined;
    const ricevute = new Map<number, Ricevuta<string>>();
    let n = 0;
    ws.onerror = () => {
      rifiuto = true;
    };
    ws.onmessage = (e) => {
      const m = String(e.data);
      if (m.startsWith('0')) ws.send('40' + JSON.stringify({ token }));
      if (m === '2') ws.send('3');
      if (m.startsWith('44')) rifiuto = true;
      if (m.startsWith('42')) {
        const [evento, v] = JSON.parse(m.slice(2));
        if (evento === 'server:lounge-capabilities') pronto = v.attiva && v.allenamento;
        if (evento === comandi.partita) ultimo = v;
      }
      if (m.startsWith('43'))
        ricevute.set(+m.slice(2, m.indexOf('[')), JSON.parse(m.slice(m.indexOf('[')))[0]);
    };
    return {
      async ricevi(nuovo = false) {
        await attendi(() => pronto || rifiuto, 'Connessione browser');
        assert.equal(pronto, nuovo);
        assert.equal(rifiuto, !nuovo);
      },
      async invia(k: string, x: unknown) {
        const i = ++n;
        ws.send('42' + i + JSON.stringify([k, x]));
        await attendi(() => ricevute.has(i), 'Ricevuta per ' + k);
        return ricevute.get(i)!;
      },
      ultima: () => ultimo,
    };
  }
  try {
    await b.avvia();
    assert.equal((await fetch(b.url + '/readyz/lounge')).status, 200);
    assert.equal((await fetch(b.url + '/bot-status')).status, 404);
    for (const origine of [undefined, sito + '.estraneo.invalid', 'null']) {
      await collega(posto.token, origine).ricevi();
    }
    assert.equal(b.chiamate.length, 0);
    await collega('inesistente', sito).ricevi();
    const a = collega(posto.token, sito),
      d = collega(ospite.token, sito);
    await Promise.all(
      [a, d].map(async (v) => {
        await v.ricevi(true);
        assert((await v.invia(comandi.segui, null)).ok);
      }),
    );
    const regole = { ...base, arena: 'gold-coast' };
    assert(
      !(
        await a.invia(comandi.richiesta, {
          tipo: 'crea',
          richiesta: richiesta(),
          regole: { ...regole, valuta: 'z_coins' },
          importo: base.minimo,
        })
      ).ok,
    );
    const id = await a.invia(comandi.richiesta, {
      tipo: 'crea',
      richiesta: richiesta(),
      regole,
      importo: base.minimo,
    });
    assert(id.ok, id.ok ? '' : id.errore);
    assert(
      (
        await d.invia(comandi.richiesta, {
          tipo: 'siedi',
          id: id.valore,
          richiesta: richiesta(),
          importo: base.massimo,
        })
      ).ok,
    );
    await attendi(() => a.ultima()?.posti.length === 2, 'I due giocatori');
    assert.deepEqual(
      a.ultima()!.posti.map((p) => p.nome),
      ['Sara', 'Giocatore'],
    );
    const posti = a.ultima()!.posti.map((p) => [p.id, p.stack]);
    assert.deepEqual(posti, [
      [posto.id, base.minimo],
      [ospite.id, base.massimo],
    ]);
    await b.ferma();
    await b.avvia();
    const r = collega(posto.token, sito);
    await r.ricevi(true);
    assert((await r.invia(comandi.segui, null)).ok);
    await attendi(() => r.ultima()?.posti.length === 2, 'Ripresa');
    assert.equal(r.ultima()?.id, id.valore);
    assert.deepEqual(
      r.ultima()!.posti.map((p) => [p.id, p.stack]),
      posti,
    );
    assert(
      b.chiamate.every(
        (c) =>
          !c.privilegiata &&
          c.metodo === 'GET' &&
          ['/auth/v1/user', '/rest/v1/profiles', '/rest/v1/wallets'].includes(c.path),
      ),
    );
    assert.deepEqual(b.consultazioni, [posto.id]);
    assert.equal(b.incassi.length + b.rientri.length, 0);
  } finally {
    for (const s of collegati) s.close();
    await b.fine();
    await rm(root, { recursive: true, force: true });
  }
});
