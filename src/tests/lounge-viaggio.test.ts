import test from 'node:test';
import assert from 'node:assert/strict';
import { banco, attendi } from './partita-locale.js';
import { soglie } from '../journey/tappe.js';
import { base, giocatore, richiesta } from './lounge.test.js';
import { Lounge } from '../lounge/servizio.js';
import { comandi, type Richiesta, type Ricevuta } from '../lounge/protocol.js';
import { catalogo } from '../lounge/regole.js';
import type { Diritti } from '../journey/accesso.js';

const con = (xp: number, possedute: string[] = [], titolare = false): Diritti => ({
  xp,
  possedute: new Set(possedute),
  titolare,
  completi: true,
});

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
        sala.invia(p, c, undefined, async () => con(limite.xp - 1)),
        /Raggiungi il livello/,
      );
      await assert.rejects(sala.invia(p, c), /verificabile/);
      await assert.rejects(sala.invia(p, Object.assign({ xp: limite.xp }, c), undefined, async () => null));
      assert(!sala.ha(p.id));
      // Comprata in anticipo o titolare: l'host crea senza avere gli XP.
      for (const d of [con(0, [arena]), con(0, [], true)]) {
        const q = giocatore();
        const altra = new Lounge({ viaggio: true });
        altra.presenza(q.id, true);
        assert(await altra.invia(q, crea(arena), undefined, async () => d));
      }
    }
    const id = await sala.invia(p, c, undefined, async () => con(limite.xp));
    assert.equal(await sala.invia(p, c), id);
    assert.equal(sala.vista(p.id)?.regole.arena, arena);
  }
});
test('Lounge · verifica lenta dell’host non blocca un altro codice, interruzione sicura', async () => {
  const p = giocatore(),
    altro = giocatore(),
    sala = new Lounge({ viaggio: true, contemporanee: 2 });
  for (const v of [p, altro]) sala.presenza(v.id, true);
  let sblocca!: (d: Diritti) => void;
  let attiva = true;
  const lettura = new Promise<Diritti>((ok) => (sblocca = ok));
  const inCorso = sala.invia(
    p,
    crea('mumbai'),
    () => attiva,
    () => lettura,
  );
  const id = await sala.invia(altro, crea('lounge-bar'));
  assert(id);
  attiva = false;
  sblocca(con(soglie.mumbai.xp));
  await assert.rejects(inCorso);
  assert(!sala.ha(p.id));
});
test('Processo Match · livelli verificati per il solo host, chi è invitato non eredita la scena', async () => {
  const host = giocatore(),
    ospite = giocatore(),
    senza = giocatore();
  const b = await banco((id) => (id === host.id ? soglie['pz-arena'].xp : id === ospite.id ? 0 : null));
  const aperte: WebSocket[] = [];
  const codici = new Map<string, string>();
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
      const codice = /"codice":"([A-Z0-9]+)"/.exec(m)?.[1];
      if (codice) codici.set(id, codice);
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
    // Da solo no, con il codice dell'host sì: vale per quel tavolo e non apre la scena.
    const siedi = (codice?: string): Richiesta => ({ tipo: 'siedi', id: id.valore, ...(codice && { codice }), richiesta: richiesta(), importo: base.massimo });
    assert(!(await g(siedi())).ok);
    assert(!(await g(siedi('ZZZZZZ'))).ok);
    assert.equal(b.consultazioni.length, prima);
    await attendi(() => codici.has(host.id), 'Codice dell’host');
    const codice = codici.get(host.id);
    assert((await g(siedi(codice))).ok);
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

test('Processo Match · la lettura del livello scaduta si riprende solo per la stessa identità', async () => {
  const b = await banco((id) => (id === escluso ? null : soglie['pz-arena'].xp));
  const escluso = giocatore().id;
  const aperte: WebSocket[] = [];
  const segnali: string[] = [];
  let accoglienze = 0;
  let chiamate = 0;
  function collega(auth: Record<string, unknown>, ricevi: (m: string) => void) {
    const ws = new WebSocket(b.url.replace('http:', 'ws:') + '/socket.io/?EIO=4&transport=websocket');
    aperte.push(ws);
    ws.onmessage = (e) => {
      const m = String(e.data);
      if (m.startsWith('0')) ws.send('40' + JSON.stringify(auth));
      if (m === '2') ws.send('3');
      if (m.startsWith('42["server:welcome"')) accoglienze++;
      ricevi(m);
    };
    return ws;
  }
  async function prova(caso: 'uguale' | 'diverso' | 'permesso' | 'precedente') {
    const p = b.apri(caso === 'permesso' ? escluso : undefined);
    let pronto = false,
      provato = 0;
    const risposte = new Map<number, Ricevuta<string>>();
    const ws = collega({ token: p.token, ripresaViaggio: caso !== 'precedente' }, (m) => {
      if (m.startsWith('42["server:welcome"')) pronto = true;
      if (m.startsWith('42["lounge:journey-refresh"')) {
        provato++;
        const [, codice] = JSON.parse(m.slice(2));
        segnali.push(codice);
        const nuova = b.apri(caso === 'diverso' ? undefined : p.id);
        collega({ token: nuova.token, rinnovoViaggio: codice }, () => {});
      }
      if (m.startsWith('43'))
        risposte.set(+m.slice(2, m.indexOf('[')), JSON.parse(m.slice(m.indexOf('[')))[0]);
    });
    await attendi(() => pronto, 'Accoglienza');
    async function invia(nome: string, valore: unknown) {
      const n = ++chiamate;
      ws.send('42' + n + JSON.stringify([nome, valore]));
      await attendi(() => risposte.has(n), 'Risposta');
      return risposte.get(n)!;
    }
    assert((await invia(comandi.segui, null)).ok);
    if (caso !== 'permesso') b.scadi(p.token);
    const ordine = crea('pz-arena');
    const esito = await invia(comandi.richiesta, ordine);
    if (caso === 'uguale') {
      assert(esito.ok, 'Il pass iniziale è scaduto, ma il profilo è ancora attivo');
      assert.deepEqual(await invia(comandi.richiesta, ordine), esito);
      // Un nuovo handshake con lo stesso codice non rende la prova un secondo giocatore.
      const copia = collega({ token: b.apri(p.id).token, rinnovoViaggio: segnali.at(-1) }, () => {});
      await attendi(() => copia.readyState === WebSocket.CLOSED, 'Fine della conferma');
      assert.equal(ws.readyState, WebSocket.OPEN);
    } else assert(!esito.ok);
    assert.equal(provato, caso === 'uguale' || caso === 'diverso' ? 1 : 0);
    return p.id;
  }
  try {
    await b.avvia();
    await prova('precedente');
    await prova('permesso');
    await prova('diverso');
    const proprietario = await prova('uguale');
    assert.deepEqual(b.consultazioni, [escluso, proprietario]);
    assert.equal(new Set(segnali).size, 2);
    assert.equal(accoglienze, 4);
    assert.equal(b.incassi.length + b.rientri.length, 0);
  } finally {
    aperte.forEach((w) => w.close());
    await b.fine();
  }
});

test('Lounge · ogni banco L1 appartiene alla sede scelta, nessuna consultazione XP o tappa aggiuntiva', async () => {
  const sala = new Lounge({ viaggio: true });
  const c = sala.elenco('host').catalogo;
  assert(c.banchi && c.tappe);
  assert.equal(c.arene.length, 41);
  assert.equal(Object.keys(c.tappe).length, 41);
  assert.equal(catalogo(false).banchi, undefined);
  assert.equal(catalogo(true, true).banchi, undefined);
  const tavoli = new Set<string>();
  for (const numero of [1, 2, 3, 4, 5, 6, 7] as const) {
    const p = giocatore(),
      ospite = giocatore();
    for (const io of [p, ospite]) sala.presenza(io.id, true);
    const r = { ...base, numero, arena: c.banchi[numero]!, privata: numero === 4 };
    if (numero === 3 || numero===7) r.variante = 'omaha';
    if (numero === 2 || numero===6)
      Object.assign(r, {
        modo: 'sng',
        ante: 0,
        banca: false,
        rientro: false,
        secondi: c.torneo.secondi,
        minimo: c.torneo.stack,
        massimo: c.torneo.stack,
      });
    const crea = { tipo: 'crea' as const, regole: r, importo: r.minimo, richiesta: richiesta() };
    const spenta = new Lounge();
    spenta.presenza(p.id, true);
    await assert.rejects(spenta.invia(p, crea));
    await assert.rejects(sala.invia(p, { ...crea, regole: { ...r, arena: c.banchi[numero === 1 ? 2 : 1]! } }));
    const id = await sala.invia(p, crea, undefined, async () => {
      throw Error('Nessuna lettura XP per L1');
    });
    tavoli.add(id);
    await sala.invia(ospite, {
      tipo: 'siedi',
      id,
      codice: sala.vista(p.id)!.codice,
      richiesta: richiesta(),
      importo: r.massimo,
    });
    assert.equal(sala.vista(ospite.id)!.regole.arena, 'poker-lounge-' + numero);
  }
  assert.equal(tavoli.size, 7);
  await sala.ferma();
});
