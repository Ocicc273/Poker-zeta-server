import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { salaOspiti } from '../ospiti-prova.js';
import { originePrincipale, originiAnteprima, soloAnteprime } from '../config/origini.js';

const estranee = [
  'https://pokerzeta.lovable.app',
  'https://altro.lovableproject.com',
  originePrincipale + '.esempio.it',
  originePrincipale.replace('https:', 'http:'),
  '*',
  '',
];

test('Origini · elenco chiuso delle anteprime, nessun jolly o progetto estraneo', () => {
  assert.equal(soloAnteprime(originiAnteprima), true);
  assert.equal(soloAnteprime([originePrincipale]), true);
  assert.equal(soloAnteprime([]), false);
  for (const o of estranee) assert.equal(soloAnteprime([originePrincipale, o]), false, o);
});

async function sala(anteprime?: readonly string[]) {
  const s = salaOspiti(undefined, anteprime);
  const http = createServer((q, r) => void s.rispondi(q, r));
  http.on('upgrade', (q, k, h) => s.canale.emit('upgrade', q, k, h));
  http.listen(0, '127.0.0.1');
  await once(http, 'listening');
  const a = http.address();
  assert(a && typeof a !== 'string');
  const host = `127.0.0.1:${a.port}`;
  return {
    entra: (origin: string) =>
      fetch(`http://${host}/visita/entra`, {
        method: 'POST',
        headers: { origin, 'content-type': 'application/json' },
        body: 'null',
      }),
    collega: (origin: string) =>
      new Promise<boolean>((ok) => {
        const Client = WebSocket as typeof WebSocket & {
          new (url: string, opt: { headers: { origin: string } }): WebSocket;
        };
        const ws = new Client(`ws://${host}/visita/socket.io/?EIO=4&transport=websocket`, {
          headers: { origin },
        });
        ws.onmessage = () => { ok(true); ws.close(); };
        ws.onerror = () => ok(false);
      }),
    async fine() {
      await s.ferma();
      http.closeAllConnections();
      http.close();
    },
  };
}

test('Visita · ogni anteprima ammessa entra via HTTP e WebSocket, le altre restano fuori', async () => {
  const s = await sala(originiAnteprima);
  try {
    for (const o of originiAnteprima) {
      const r = await s.entra(o);
      assert.equal(r.status, 200, o);
      assert.equal(r.headers.get('access-control-allow-origin'), o);
      assert.equal(await s.collega(o), true, o);
    }
    for (const o of estranee.filter(Boolean)) {
      const r = await s.entra(o);
      assert.equal(r.status, 403, o);
      assert.equal(r.headers.get('access-control-allow-origin'), null);
      assert.equal(await s.collega(o), false, o);
    }
  } finally {
    await s.fine();
  }
});

test('Visita · senza configurazione resta ammessa la sola anteprima principale', async () => {
  const s = await sala();
  try {
    assert.equal((await s.entra(originePrincipale)).status, 200);
    assert.equal((await s.entra(originiAnteprima[1])).status, 403);
  } finally {
    await s.fine();
  }
});
