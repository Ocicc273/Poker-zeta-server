import test from 'node:test';
import assert from 'node:assert/strict';
import { banco, attendi } from './partita-locale.js';
import { soglie } from '../journey/tappe.js';
import { base, giocatore, richiesta } from './lounge.test.js';
import { Lounge } from '../lounge/servizio.js';
import { comandi, type Richiesta, type Ricevuta } from '../lounge/protocol.js';
import { catalogo } from '../lounge/regole.js';

const crea = (arena: string): Richiesta => ({
  tipo: 'crea',
  regole: { ...base, arena },
  richiesta: richiesta(),
  importo: base.minimo,
});
test('Lounge · soglia reale delle 41 scene, nessun accesso da un campo del client', async () => {
  const voci = Object.entries(soglie);
  assert.equal(voci.length, 41);
  assert.equal(catalogo(false).arene.length, 25);
  assert.equal(catalogo(false).tappe, undefined);
  const p = giocatore();
  await assert.rejects(new Lounge().invia(p, crea('pz-arena')));
  for (const [arena, limite] of voci) {
    const sala = new Lounge({ viaggio: true });
    sala.presenza(p.id, true);
    assert.deepEqual(sala.elenco(p.id).catalogo.tappe?.[arena], limite);
    const c = crea(arena);
    if (limite.xp > 0) {
      await assert.rejects(
        sala.invia(p, c, undefined, async () => limite.xp - 1),
        /raggiungi/,
      );
      await assert.rejects(sala.invia(p, c), /verificabile/);
      await assert.rejects(sala.invia(p, Object.assign({ xp: limite.xp }, c), undefined, async () => null));
      assert(!sala.ha(p.id));
    }
    const id = await sala.invia(p, c, undefined, async () => limite.xp);
    assert.equal(await sala.invia(p, c), id);
    assert.equal(sala.vista(p.id)?.regole.arena, arena);
  }
});
test('Lounge · verifica lenta dell’host non blocca un altro codice, interruzione sicura', async () => {
  const p = giocatore(),
    altro = giocatore(),
    sala = new Lounge({ viaggio: true, contemporanee: 2 });
  for (const v of [p, altro]) sala.presenza(v.id, true);
  let sblocca!: (xp: number) => void;
  let attiva = true;
  const lettura = new Promise<number>((ok) => (sblocca = ok));
  const inCorso = sala.invia(
    p,
    crea('mumbai'),
    () => attiva,
    () => lettura,
  );
  const id = await sala.invia(altro, crea('lounge-bar'));
  assert(id);
  attiva = false;
  sblocca(soglie.mumbai.xp);
  await assert.rejects(inCorso);
  assert(!sala.ha(p.id));
});
test('Processo Match · livelli verificati per il solo host, chi è invitato non eredita la scena', async () => {
  const host = giocatore(),
    ospite = giocatore(),
    senza = giocatore();
  const b = await banco((id) => (id === host.id ? soglie['pz-arena'].xp : id === ospite.id ? 0 : null));
  const aperte: WebSocket[] = [];
  async function entra(id: string) {
    const { token } = b.apri(id);
    const ws = new WebSocket(b.url.replace('http:', 'ws:') + '/socket.io/?EIO=4&transport=websocket');
    aperte.push(ws);
    const risposte = new Map<number, Ricevuta<string>>();
    let pronto = false,
      n = 0;
    ws.onmessage = (e) => {
      const m = String(e.data);
      if (m.startsWith('0')) ws.send('40' + JSON.stringify({ token }));
      if (m === '2') ws.send('3');
      if (m.startsWith('42["server:welcome"')) pronto = true;
      if (m.startsWith('43'))
        risposte.set(+m.slice(2, m.indexOf('[')), JSON.parse(m.slice(m.indexOf('[')))[0]);
    };
    await attendi(() => pronto, 'Accoglienza');
    const invia = async (q: Richiesta | null) => {
      const i = ++n;
      ws.send('42' + i + JSON.stringify([q ? comandi.richiesta : comandi.segui, q]));
      await attendi(() => risposte.has(i), 'Ricevuta');
      return risposte.get(i)!;
    };
    assert((await invia(null)).ok);
    return invia;
  }
  try {
    await b.avvia();
    const a = await entra(host.id),
      g = await entra(ospite.id),
      s = await entra(senza.id);
    assert(!(await s(crea('mumbai'))).ok);
    assert(!(await g(crea('pz-arena'))).ok);
    const c = crea('pz-arena');
    const id = await a(c);
    assert(id.ok);
    const prima = b.consultazioni.length;
    assert.deepEqual(await a(c), id);
    assert((await g({ tipo: 'siedi', id: id.valore, richiesta: richiesta(), importo: base.massimo })).ok);
    assert.equal(b.consultazioni.length, prima);
    assert((await g({ tipo: 'esci', id: id.valore, richiesta: richiesta() })).ok);
    assert(!(await g(crea('pz-arena'))).ok);
    assert.deepEqual(b.consultazioni.slice(0, 3), [senza.id, ospite.id, host.id]);
    assert.equal(b.incassi.length, 0);
    assert.equal(b.rientri.length, 0);
  } finally {
    aperte.forEach((ws) => ws.close());
    await b.fine();
  }
});
