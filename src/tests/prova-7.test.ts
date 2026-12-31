import test from 'node:test';
import assert from 'node:assert/strict';
import { banco, attendi } from './partita-locale.js';

test('Prova 7 · due presenze, pass monouso, casa, arcade e Lounge senza movimenti', async () => {
  const origin = 'https://prova.pz.invalid';
  const b = await banco(() => 0, {
    percorso: '',
    etichetta: '',
    soloAllenamento: origin,
    integrata: true,
    automatici: true,
  });
  const a = b.apri(),
    l = b.apri(undefined, 'Luca');
  const gruppo = 'b'.repeat(64),
    piazza = { area: 'plaza', gruppo, vicini: true };
  const socket: WebSocket[] = [];
  async function permesso(token: string, spazio: string, dati: unknown, status = 200, da = origin) {
    const res = await fetch(b.url + '/permesso/' + spazio, {
      method: 'POST',
      headers: { authorization: 'Bearer ' + token, origin: da, 'content-type': 'application/json' },
      body: JSON.stringify(dati),
    });
    assert.equal(res.status, status, spazio + ' · ' + res.status);
    if (status !== 200) return '';
    assert.equal(res.headers.get('access-control-allow-origin'), origin);
    return ((await res.json()) as { ticket: string }).ticket;
  }
  function entra(pass: string, area = '') {
    const lounge = area === 'tavolo';
    const url =
      b.url.replace('http:', 'ws:') +
      (lounge ? '/allenamento-7' : '') +
      '/socket.io/?EIO=4&transport=websocket';
    const Nodo = WebSocket as typeof WebSocket & {
      new (url: string, opt: { headers: { origin: string } }): WebSocket;
    };
    const ws = new Nodo(url, { headers: { origin } });
    socket.push(ws);
    const eventi: string[] = [];
    const prefisso = area && !lounge ? '/' + area + ',' : '';
    ws.onmessage = (e) => {
      const s = String(e.data);
      if (s.startsWith('0'))
        ws.send('40' + prefisso + JSON.stringify(lounge ? { token: pass } : { ticket: pass }));
      if (s === '2') ws.send('3');
      eventi.push(s);
    };
    return (nome: string) => attendi(() => eventi.some((s) => s.includes(nome)), 'Evento mancante ' + nome);
  }
  try {
    await b.avvia();
    const res = await fetch(b.url + '/readyz', { headers: { origin } });
    assert.equal(res.headers.get('access-control-allow-origin'), origin);
    assert.deepEqual(await res.json(), { servizio: 'plaza-lounge-7', valuta: 'fiches', pronto: true });
    await permesso(a.token, 'plaza', piazza, 403, origin + '.esempio');
    await permesso(a.token, 'plaza', { ...piazza, area: 'residence' }, 403);
    const t = await permesso(a.token, 'plaza', piazza);
    const ingresso = entra(t);
    await ingresso('"varco":0');
    await entra(t)('44{');
    await entra(await permesso(l.token, 'plaza', piazza))('"varco":1');
    await ingresso('Luca');
    await entra(await permesso(a.token, 'casa', {}), 'residenza')('interno');
    await entra(await permesso(a.token, 'arcade', 0), 'arcade')('40/arcade,');
    await entra(a.token, 'tavolo')('server:lounge-capabilities');
    b.scadi(a.token);
    // Un bearer scaduto avvia il rinnovo. Un’origine o un’area vietata resta 403.
    await permesso(a.token, 'casa', {}, 401);
    assert.equal(b.incassi.length + b.rientri.length, 0);
    assert(
      b.chiamate.every(
        (x) => !x.privilegiata && (x.metodo === 'GET' || x.path === '/rest/v1/rpc/i_miei_amici'),
      ),
    );
  } finally {
    socket.forEach((s) => s.close());
    await b.fine();
  }
});
