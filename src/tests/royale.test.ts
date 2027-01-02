/**
 * Zeta Royale con il portafoglio. Il database è una copia in memoria delle
 * regole SQL; con PZ_ROYALE_PG si usano invece le funzioni vere su un
 * PostgreSQL locale e usa e getta. In entrambi i casi vale una sola legge:
 * dotazione + movimenti = saldo, e nessuna fiche nasce o sparisce.
 */
import test, { after, mock } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { setTimeout as pausa } from 'node:timers/promises';
import pg from 'pg';
import { zetaRoyale } from '../royale/servizio.js';
import { ErroreRoyale, type PonteRoyale } from '../wallet/royale.js';
import type { Scheda } from '../royale/banco.generato.mjs';

const origine = 'https://pokerzeta.lovable.app';
const dotazione = 100_000;
/** Durata di un'offerta rapida e sosta minima fra due giri, dalle regole del client. */
const DURATA = 600_000, RESPIRO = 2_250;
type Mossa = Parameters<PonteRoyale['movimento']>[0];
type Registro = { ponte(istanza: string): PonteRoyale; nuovo(): Promise<string>; saldo(u: string): Promise<number>; quadra(u: string): Promise<void>; aperti(u: string): Promise<number>; fine(): Promise<void> };
const no = (m: string) => new ErroreRoyale(m, true);

function inMemoria(): Registro {
  type G = { utente: string; voce: string; gioco: string; istanza: string; esposto: number; puntato: number; reso: number; stato: Scheda['stato']; dati?: unknown };
  type M = { voce?: string; addebito: number; accredito: number; saldo: number; annullato?: boolean; istante: number };
  const saldi = new Map<string, number>(), giri = new Map<string, G>(), mov = new Map<string, M>();
  const pause = new Map<string, number>(), archivio = new Map<string, unknown>();
  const di = (u: string) => saldi.get(u) ?? assert.fail('Wallet inesistente');
  return {
    async nuovo() { const u = randomUUID(); saldi.set(u, dotazione); return u; },
    saldo: async (u) => di(u),
    aperti: async (u) => [...giri.values()].filter((g) => g.utente === u && g.stato === 'aperto').reduce((n, g) => n + g.esposto, 0),
    async quadra(u) {
      let n = dotazione;
      for (const [k, m] of mov) if (k.startsWith(u) && !m.annullato) n += m.accredito - m.addebito;
      assert.equal(di(u), n);
    },
    fine: async () => {},
    ponte: (istanza) => ({
      async movimento(m: Mossa) {
        const s = di(m.utente), k = m.utente + m.chiave, gk = m.utente + m.voce;
        const r = mov.get(k);
        if (r) {
          if (r.annullato || r.voce !== m.voce || r.addebito !== m.addebito || r.accredito !== m.accredito) throw no('Chiave già utilizzata');
          return { saldo: s, esito: 'ripetuto' };
        }
        let g = giri.get(gk);
        if (!g) {
          if (!m.addebito) return { saldo: s, esito: 'ignorato' };
          g = { utente: m.utente, voce: m.voce, gioco: m.gioco, istanza, esposto: 0, puntato: 0, reso: 0, stato: 'aperto' };
        } else if (g.stato !== 'aperto') {
          if (m.addebito) throw no('Giro già chiuso');
          return { saldo: s, esito: 'ignorato' };
        } else if (g.gioco !== m.gioco) throw no('Gioco non corrispondente');
        if (m.addebito > s) throw no('Saldo insufficiente');
        const resta = m.esposto ?? g.esposto + m.addebito - m.accredito;
        if (resta < 0 || resta > g.esposto + m.addebito) throw no('Posta residua non valida');
        if (m.rimborso && m.accredito > g.esposto) throw no('Rimborso oltre la posta');
        const saldo = s - m.addebito + m.accredito;
        saldi.set(m.utente, saldo);
        mov.set(k, { voce: m.voce, addebito: m.addebito, accredito: m.accredito, saldo, istante: Date.now() });
        Object.assign(g, { esposto: resta, puntato: g.puntato + m.addebito, reso: g.reso + m.accredito, stato: resta ? 'aperto' : 'chiuso' });
        if (m.dati !== undefined) g.dati = structuredClone(m.dati);
        giri.set(gk, g);
        return { saldo, esito: 'ok' };
      },
      async annulla(u, chiave) {
        const s = di(u), r = mov.get(u + chiave);
        if (!r) { mov.set(u + chiave, { addebito: 0, accredito: 0, saldo: s, annullato: true, istante: Date.now() }); return { saldo: s, esito: 'mai-arrivata' }; }
        if (r.annullato || !r.addebito) return { saldo: s, esito: 'ripetuto' };
        const g = giri.get(u + r.voce)!;
        if (g.stato !== 'aperto' || g.esposto < r.addebito) return { saldo: s, esito: 'ignorato' };
        r.annullato = true;
        g.esposto -= r.addebito;
        if (!g.esposto) g.stato = 'rimborsato';
        saldi.set(u, s + r.addebito);
        return { saldo: s + r.addebito, esito: 'ok' };
      },
      async giocatore(u) {
        return { saldo: di(u), pausa: pause.get(u) ?? 0, schede: [...giri.values()].filter((g) => g.utente === u && g.dati).map((g) => structuredClone({
          voce: g.voce, gioco: g.gioco, stato: g.stato, dati: g.dati,
          movimenti: [...mov].filter(([k, m]) => k.startsWith(u) && m.voce === g.voce && !m.annullato && m.addebito + m.accredito > 0).map(([, m]) => m),
        })) };
      },
      async ripresa(mia) {
        let n = 0;
        for (const g of giri.values()) if (g.stato === 'aperto' && !g.dati && (g.istanza === istanza) === mia) {
          saldi.set(g.utente, di(g.utente) + g.esposto);
          mov.set(g.utente + 'ripresa/' + g.voce, { voce: g.voce, addebito: 0, accredito: g.esposto, saldo: di(g.utente), istante: Date.now() });
          g.esposto = 0; g.stato = 'rimborsato'; n++;
        }
        return n;
      },
      schedeAperte: async () => [...giri.values()].filter((g) => g.stato === 'aperto' && g.dati).map((g) => structuredClone({ utente: g.utente, voce: g.voce, gioco: g.gioco, dati: g.dati })),
      estratto: async (u) => [...mov].filter(([k, m]) => k.startsWith(u) && m.addebito + m.accredito > 0).map(([, m]) => m),
      pausa: async (u, fino) => { pause.set(u, Math.max(fino, pause.get(u) ?? 0)); return true; },
      archivio: async () => [...archivio].map(([chiave, dati]) => ({ chiave, dati })),
      salvaArchivio: async (voci) => { for (const v of voci) archivio.set(v.chiave, v.dati); return true; },
    }),
  };
}

function suPostgres(connectionString: string): Registro {
  const pool = new pg.Pool({ connectionString, max: 10 });
  const q = async (s: string, ...a: unknown[]) => {
    try { return (await pool.query(s, a)).rows; }
    catch (e) { throw (e as { code?: string }).code === 'P0001' ? no((e as Error).message) : e; }
  };
  const saldo = async (u: string) => Number((await q('select z_coins n from wallets where user_id=$1', u))[0].n);
  return {
    async nuovo() { const u = randomUUID(); await q('insert into auth.users values($1)', u); await q('insert into wallets(user_id,z_coins) values($1,$2)', u, dotazione); return u; },
    saldo,
    aperti: async (u) => Number((await q("select coalesce(sum(esposto),0) n from giochi_giri where user_id=$1 and stato='aperto'", u))[0].n),
    async quadra(u) {
      const r = (await q('select coalesce(sum(amount),0) n from wallet_transactions where user_id=$1', u))[0];
      assert.equal(await saldo(u), dotazione + Number(r.n));
      const g = (await q('select coalesce(sum(reso-puntato),0) n from giochi_giri where user_id=$1', u))[0];
      assert.equal(Number(g.n), Number(r.n));
    },
    fine: () => pool.end(),
    ponte: (istanza) => ({
      movimento: async (m) => (await q('select giochi_movimento($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) r', m.utente, m.voce, m.chiave, m.gioco, istanza, m.addebito, m.accredito, m.esposto ?? null, m.rimborso ?? false, m.nota ?? null, m.dati === undefined ? null : JSON.stringify(m.dati)))[0].r,
      annulla: async (u, k) => (await q('select giochi_annulla($1,$2) r', u, k))[0].r,
      giocatore: async (u) => (await q('select giochi_giocatore($1) r', u))[0].r,
      ripresa: async (mia) => (await q('select giochi_ripresa($1,$2) r', istanza, mia))[0].r,
      schedeAperte: async () => (await q('select giochi_schede_aperte() r'))[0].r,
      estratto: async (u) => (await q('select giochi_estratto($1) r', u))[0].r,
      pausa: async (u, f) => q('select giochi_pausa($1,to_timestamp($2::double precision/1000))', u, f),
      archivio: async () => q('select chiave,dati from giochi_archivio'),
      salvaArchivio: async (voci) => { for (const v of voci) await q('insert into giochi_archivio(chiave,dati) values($1,$2) on conflict(chiave) do update set dati=excluded.dati', v.chiave, JSON.stringify(v.dati)); },
    }),
  };
}

// Una prova fallita non deve lasciare acceso il suo server.
const accese = new Set<() => Promise<void>>();
after(async () => {
  for (const f of accese) await f();
  await registro.fine();
});
async function sala(reg: Registro, guasta: (p: PonteRoyale) => PonteRoyale = (p) => p, calcio = '') {
  const http = createServer((req, res) => (s.sua(req.url) ? s.richiesta(req, res) : res.end()));
  const s = zetaRoyale({
    http, origini: [origine], segreto: 'segreto-di-prova-lungo-almeno-trentadue', ponte: guasta(reg.ponte(randomUUID())),
    identifica: async (t) => { if (!/^[0-9a-f-]{36}$/.test(t)) throw Error(); return t; },
    personaggio: async () => 'giarack', attesaOrfani: 50, calcio, fontiAttive: !!calcio,
  });
  http.listen(0, '127.0.0.1');
  await once(http, 'listening');
  const porta = (http.address() as { port: number }).port;
  await s.avvia();
  const ferma = async () => { accese.delete(ferma); await s.ferma(); http.closeAllConnections(); http.close(); };
  accese.add(ferma);
  const chiedi = async (rotta: string, token: string, dati: unknown, o = origine) => {
    const r = await fetch(`http://127.0.0.1:${porta}/zeta-royale/${rotta}`, {
      method: 'POST', headers: { origin: o, authorization: 'Bearer ' + token, 'content-type': 'application/json' }, body: JSON.stringify(dati),
    });
    return { stato: r.status, v: (await r.json()) as any };
  };
  return {
    s, porta, chiedi,
    gioca: async (u: string, m: object) => (await chiedi('permesso/gioco', u, m)).v,
    ferma,
  };
}
/** Gara rapida di Virtual Play. L'offerta scade a intervalli fissi, come sul client. */
const corsa = (s: { versione: number }, importo: number) => ({
  tipo: 'corsa', posta: importo, disciplina: 'cavalli', selezione: 1, finoA: (Math.floor(Date.now() / DURATA) + 1) * DURATA,
  versione: s.versione, chiave: randomUUID(),
});
const calma = async (f: () => Promise<boolean> | boolean, ms = 4000) => {
  for (let i = 0; i < ms / 20; i++) { if (await f()) return; await pausa(20); }
  assert.fail('Attesa scaduta');
};

const registro = process.env.PZ_ROYALE_PG ? suPostgres(process.env.PZ_ROYALE_PG) : inMemoria();

test('Royale · soltanto dal sito pubblico, con sessione valida', async () => {
  const x = await sala(registro);
  const u = await registro.nuovo();
  assert.equal((await x.chiedi('permesso/gioco', u, { tipo: 'leggi' }, 'https://altro.lovable.app')).stato, 403);
  assert.equal((await x.chiedi('permesso/gioco', 'falso', { tipo: 'leggi' })).stato, 401);
  assert.equal((await x.chiedi('permesso/altro', u, {})).stato, 404);
  assert.equal((await x.gioca(u, { tipo: 'inventata', posta: 100, chiave: randomUUID(), versione: 0 })).ok, false);
  const r = await x.gioca(u, { tipo: 'leggi' });
  assert.equal(r.stato.punti, dotazione);
  assert.equal(await registro.saldo(u), dotazione);
  await x.ferma();
});

test('Royale · slot: sei cabinet, doppio invio, posta e premio una volta sola', async () => {
  const x = await sala(registro);
  const u = await registro.nuovo();
  let s = (await x.gioca(u, { tipo: 'leggi' })).stato;
  for (const tipo of ['khepri', 'marea', 'orbita', 'jungle', 'lost', 'eclisse']) {
    await pausa(RESPIRO);
    const m = { tipo, posta: 1000, versione: s.versione, chiave: randomUUID(), ...(tipo === 'lost' && { libro: true }) };
    const [a, b] = await Promise.all([x.gioca(u, m), x.gioca(u, m)]);
    assert.ok(a.ok && b.ok, tipo + JSON.stringify([a.motivo, b.motivo]));
    assert.equal(a.stato.versione, s.versione + 1);
    assert.equal(b.stato.versione, a.stato.versione);
    const t = a.stato.turni.at(-1);
    assert.equal(a.stato.punti, s.punti - 1000 + t.premio);
    s = a.stato;
    await calma(async () => (await registro.saldo(u)) === s.punti && !(await registro.aperti(u)));
  }
  assert.equal((await x.gioca(u, { tipo: 'eclisse', posta: 110, versione: s.versione, chiave: randomUUID() })).ok, false);
  await registro.quadra(u);
  await x.ferma();
});

test('Royale · blackjack da soli: posta fuori dal portafoglio a mano aperta, saldo uguale a fine mano', async () => {
  const x = await sala(registro);
  const u = await registro.nuovo();
  let s = (await x.gioca(u, { tipo: 'leggi' })).stato;
  let aperte = 0;
  for (let i = 0; i < 25; i++) {
    await pausa(RESPIRO);
    const m = { tipo: 'blackjack', posta: 1000, versione: s.versione, chiave: randomUUID() };
    const prima = await registro.saldo(u);
    const [a, b] = await Promise.all([x.gioca(u, m), x.gioca(u, m)]);
    assert.ok(a.ok && b.ok, JSON.stringify([a.motivo, b.motivo]));
    s = a.stato;
    const t = s.turni.at(-1);
    if (t.esito === 'in corso' && t.premio === null) {
      aperte++;
      assert.equal(await registro.saldo(u), prima - 1000);
      assert.equal(await registro.aperti(u), 1000);
      assert.equal(x.s.impegnato(u), true);
      const tipo = i % 3 === 0 ? 'raddoppia' : 'resta';
      const r = await x.gioca(u, { tipo, versione: s.versione, chiave: randomUUID() });
      assert.ok(r.ok, r.motivo);
    }
    // Il banco paga alla fine dell'animazione.
    await calma(async () => { s = (await x.gioca(u, { tipo: 'leggi' })).stato; await pausa(150); return !s.bancoFinoA; }, 40_000);
    await calma(async () => (await registro.saldo(u)) === s.punti && !(await registro.aperti(u)));
    if (i > 1 && aperte > 1) break;
  }
  assert.ok(aperte > 0);
  assert.equal(x.s.impegnato(u), false);
  await registro.quadra(u);
  await x.ferma();
});

test('Royale · roulette individuale, saldo insufficiente e saldo cambiato da un altro tavolo', async () => {
  const x = await sala(registro);
  const u = await registro.nuovo();
  let s = (await x.gioca(u, { tipo: 'leggi' })).stato;
  for (let i = 0; i < 6; i++) {
    const r = await x.gioca(u, i % 2 ? corsa(s, 500) : { tipo: 'roulette', posta: 500, scelta: 'rosso', versione: s.versione, chiave: randomUUID() });
    if (!r.ok) assert.fail(JSON.stringify(r));
    s = r.stato;
    await pausa(RESPIRO);
  }
  await calma(async () => (await registro.saldo(u)) === s.punti);
  await registro.quadra(u);
  // Il poker porta via quasi tutto mentre questo banco ricorda il vecchio saldo.
  const altrove = registro.ponte(randomUUID());
  const tutto = await registro.saldo(u);
  await altrove.movimento({ utente: u, voce: randomUUID(), chiave: randomUUID(), gioco: 'roulette', addebito: tutto - 100, accredito: 0, esposto: 0 });
  const r = await x.gioca(u, corsa(s, 500));
  assert.equal(r.ok, false);
  assert.equal(r.stato.punti, 100);
  assert.equal(await registro.saldo(u), 100);
  await registro.quadra(u);
  await x.ferma();
});

test('Royale · rete instabile: risposta persa, posta bruciata, incasso in ritardo', async () => {
  let guasto: 'no' | 'dopo' | 'tutto' | 'incassi' = 'no';
  let chiamate = 0;
  const rotto = () => new ErroreRoyale('rete', false);
  const x = await sala(registro, (p) => ({
    ...p,
    async movimento(m) {
      chiamate++;
      if (guasto === 'tutto' || (guasto === 'incassi' && !m.addebito)) throw rotto();
      const r = await p.movimento(m);
      if (guasto === 'dopo') { guasto = 'no'; throw rotto(); }
      return r;
    },
    annulla: async (u, k) => { if (guasto === 'tutto') throw rotto(); return p.annulla(u, k); },
  }));
  const u = await registro.nuovo();
  let s = (await x.gioca(u, { tipo: 'leggi' })).stato;
  guasto = 'dopo';
  let r = await (await pausa(RESPIRO), x.gioca(u, corsa(s, 1000)));
  assert.ok(r.ok);
  s = r.stato;
  await calma(async () => (await registro.saldo(u)) === s.punti);
  await registro.quadra(u);
  // Portafoglio irraggiungibile: nessuna giocata, nessuna fiche persa.
  await pausa(RESPIRO);
  guasto = 'tutto';
  const prima = await registro.saldo(u);
  assert.equal((await x.chiedi('permesso/gioco', u, corsa(s, 1000))).stato, 503);
  guasto = 'no';
  await calma(async () => (await x.gioca(u, { tipo: 'leggi' })).stato.punti === prima, 6000);
  assert.equal(await registro.saldo(u), prima);
  // Incasso in viaggio: il giocatore lo vede subito, il portafoglio dopo.
  guasto = 'incassi';
  r = await (await pausa(RESPIRO), x.gioca(u, corsa(s, 1000)));
  assert.ok(r.ok);
  s = r.stato;
  assert.equal(await registro.saldo(u), prima - 1000);
  guasto = 'no';
  await calma(async () => (await registro.saldo(u)) === s.punti, 8000);
  await registro.quadra(u);
  assert.ok(chiamate > 5);
  await x.ferma();
});

test('Royale · riavvio: posta restituita una volta sola, pausa conservata', async () => {
  const a = await sala(registro);
  const u = await registro.nuovo(), w = await registro.nuovo();
  let aperta = false;
  for (let i = 0; i < 20 && !aperta; i++) {
    let s = (await a.gioca(u, { tipo: 'leggi' })).stato;
    if (s.bancoFinoA) { await pausa(300); i--; continue; }
    s = (await a.gioca(u, { tipo: 'blackjack', posta: 2000, versione: s.versione, chiave: randomUUID() })).stato;
    aperta = s.turni.at(-1).premio === null;
    // Un blackjack servito chiude subito la mano: la successiva rispetta la sosta fra due giri.
    if (!aperta) await pausa(RESPIRO);
  }
  assert.ok(aperta);
  const fuori = await registro.saldo(u);
  const p = (await a.gioca(w, { tipo: 'leggi' })).stato;
  const q = await a.gioca(w, { tipo: 'pausa', versione: p.versione, chiave: randomUUID() });
  if (!q.ok) assert.fail(JSON.stringify(q));
  await a.ferma();
  assert.equal(await registro.saldo(u), fuori + 2000);
  const b = await sala(registro);
  await pausa(200);
  assert.equal(await registro.saldo(u), fuori + 2000);
  assert.equal((await b.gioca(u, { tipo: 'leggi' })).stato.punti, fuori + 2000);
  const dopo = (await b.gioca(w, { tipo: 'leggi' })).stato;
  assert.equal(dopo.fine, 'pausa');
  assert.equal((await b.gioca(w, corsa(dopo, 100))).motivo, 'pausa');
  await registro.quadra(u);
  await registro.quadra(w);
  await b.ferma();
});

test('Royale · schedine virtuali: conferma ripetuta, riavvio, esito pagato una volta', async () => {
  mock.timers.enable({ apis: ['Date'], now: Date.now() });
  try {
    const u = await registro.nuovo();
    const a = await sala(registro);
    const vista = (await a.chiedi('permesso/pronostici', u, { pz: 1, virtuali: true })).v;
    assert.equal(vista.saldo, dotazione);
    const schede: string[] = [];
    let puntato = 0;
    for (const e of vista.eventi.filter((e: any) => e.mercati?.length).slice(0, 6)) {
      const m = e.mercati[0];
      const righe = [{ evento: e.id, mercato: m.id, quota: m.quota, inizio: e.inizio, versione: e.versione }];
      const d = { pz: 1, virtuali: true, id: randomUUID(), posta: 1000, righe };
      const c = (await a.chiedi('permesso/pronostici', u, { ...d, azione: 'calcola' })).v;
      assert.ok(c.preventivo, c.errore);
      assert.ok((await a.chiedi('permesso/pronostici', u, { ...d, posta: 4, azione: 'calcola' })).v.errore);
      const conferma = { ...d, azione: 'conferma', consenso: true, lordo: c.preventivo.lordo };
      const [x, y] = await Promise.all([a.chiedi('permesso/pronostici', u, conferma), a.chiedi('permesso/pronostici', u, conferma)]);
      assert.ok(x.v.ricevuta && y.v.ricevuta, x.v.errore ?? y.v.errore);
      schede.push(d.id);
      puntato += 1000;
    }
    assert.ok(schede.length > 2);
    assert.equal(await registro.saldo(u), dotazione - puntato);
    assert.equal(a.s.impegnato(u), true);
    await a.ferma();
    // Le schedine non si rimborsano: sono salvate e valgono ancora.
    assert.equal(await registro.saldo(u), dotazione - puntato);
    assert.equal(await registro.aperti(u), puntato);

    mock.timers.setTime(Date.now() + 40 * 60_000);
    const b = await sala(registro);
    const dopo = (await b.chiedi('permesso/pronostici', u, { pz: 1, virtuali: true })).v;
    const mie = dopo.storico.filter((s: any) => schede.includes(s.id));
    assert.equal(mie.length, schede.length);
    assert.ok(mie.every((s: any) => s.finale !== undefined));
    const vinto = mie.reduce((n: number, s: any) => n + s.finale, 0);
    await calma(async () => (await registro.saldo(u)) === dotazione - puntato + vinto);
    assert.equal(await registro.aperti(u), 0);
    await b.chiedi('permesso/pronostici', u, { pz: 1, virtuali: true });
    await b.ferma();
    const c = await sala(registro);
    const ancora = (await c.chiedi('permesso/pronostici', u, { pz: 1, virtuali: true })).v;
    assert.equal(ancora.storico.length, schede.length);
    assert.equal(ancora.saldo, dotazione - puntato + vinto);
    assert.equal(ancora.storico[0].movimenti.length, ancora.storico[0].finale ? 2 : 1);
    await registro.quadra(u);
    await c.ferma();
  } finally {
    mock.timers.reset();
  }
});

test('Royale · chi guarda il maxischermo non apre conti, e al via il mercato è già chiuso', async () => {
  const avvio = Math.ceil(Date.now() / 180_000) * 180_000;
  mock.timers.enable({ apis: ['Date'], now: avvio - 3000 });
  try {
    const u = await registro.nuovo();
    const lette: string[] = [];
    const x = await sala(registro, (p) => new Proxy(p, { get: (o, k: keyof PonteRoyale) => (...a: unknown[]) => { lette.push(k); return (o[k] as (...a: unknown[]) => unknown)(...a); } }));
    await calma(() => x.s.pronto());
    lette.length = 0;
    assert.equal((await x.chiedi('permesso/sala', 'falso', null)).stato, 401);
    assert.equal((await x.chiedi('permesso/sala', u, null, 'https://altro.lovable.app')).stato, 403);
    const prima = await x.chiedi('permesso/sala', u, null);
    assert.equal(prima.stato, 200);
    assert.deepEqual(Object.keys(prima.v).sort(), ['eventi', 'ora']);
    assert.ok(!/saldo|account|storico|mercati|quota|forma/.test(JSON.stringify(prima.v)));
    assert.deepEqual(lette, [], 'la visione non legge il portafoglio');
    assert.equal(x.s.impegnato(u), false);
    const prossima = prima.v.eventi.find((e: any) => e.inizio === avvio);
    assert.ok(prossima && !prossima.diretta);

    // La schedina si compila prima del via e si conferma tardi: il server la rifiuta
    // nello stesso istante in cui la sequenza diventa pubblica.
    const vista = (await x.chiedi('permesso/pronostici', u, { pz: 1, virtuali: true })).v;
    const e = vista.eventi.find((e: any) => e.id === prossima.id), m = e.mercati[0];
    const d = { pz: 1, virtuali: true, id: randomUUID(), posta: 1000, righe: [{ evento: e.id, mercato: m.id, quota: m.quota, inizio: e.inizio, versione: e.versione }] };
    const p = (await x.chiedi('permesso/pronostici', u, { ...d, azione: 'calcola' })).v.preventivo;
    assert.ok(p);
    mock.timers.setTime(avvio);
    const inOnda = (await x.chiedi('permesso/sala', u, null)).v.eventi.find((e: any) => e.stato === 'In corso');
    assert.equal(inOnda.id, prossima.id);
    assert.ok(inOnda.diretta.fine > avvio);
    const tardi = (await x.chiedi('permesso/pronostici', u, { ...d, azione: 'conferma', consenso: true, lordo: p.lordo })).v;
    assert.ok(tardi.errore && !tardi.ricevuta);
    assert.equal(await registro.saldo(u), dotazione);
    await x.ferma();
  } finally {
    mock.timers.reset();
  }
});

test('Royale · Zeta Bet: quote dalle partite salvate, riavvio, esito verificato pagato una volta', async () => {
  const ora = Date.now(), giorno = 86_400_000;
  // Partite inventate per questa prova soltanto: non entrano mai nel prodotto.
  const comune = { lega: 1, stagione: 2033, campionato: 'Prova', paese: 'TEST', letto: ora };
  const passate = Array.from({ length: 400 }, (_, i) => {
    const gol = { id: 'g' + i, inizio: ora - (i + 2) * giorno / 4, casa: 'ABCD'[i % 4], ospite: 'BCDA'[i % 4], a: (i * 7) % 4, b: (i * 5) % 3, h: 0, k: 0 };
    return { ...comune, id: 'g' + i, casa: gol.casa, ospite: gol.ospite, inizio: gol.inizio, stato: 'Terminato', gol };
  });
  const gara = { ...comune, id: 'futura', casa: 'A', ospite: 'B', inizio: ora + 3_600_000, stato: 'Programmato' };
  const fonte = registro.ponte(randomUUID());
  const metti = (ultima: object, letto = ora) => fonte.salvaArchivio([
    { chiave: 'eventi', dati: [...passate, ultima] },
    { chiave: 'stato', dati: { msg: 'fixture', ultimo: letto, prossimo: letto + giorno } },
  ]);
  await metti(gara);
  mock.timers.enable({ apis: ['Date'], now: ora });
  try {
    const a = await sala(registro, undefined, 'chiave-finta');
    const u = await registro.nuovo(), w = await registro.nuovo();
    const vista = (await a.chiedi('permesso/pronostici', u, { pz: 1 })).v;
    const e = vista.eventi.find((e: any) => e.id === 'futura');
    assert.ok(e?.mercati?.length, JSON.stringify(vista).slice(0, 300));
    const attesi: number[] = [];
    for (const [chi, mercato] of [[u, 'F:1'], [w, 'F:2']] as const) {
      const quota = e.mercati.find((m: any) => m.id === mercato).quota;
      const d = { pz: 1, id: randomUUID(), posta: 5000, righe: [{ evento: e.id, inizio: e.inizio, versione: e.versione, mercato, quota }] };
      const p = (await a.chiedi('permesso/pronostici', chi, { ...d, azione: 'calcola' })).v.preventivo;
      const r = (await a.chiedi('permesso/pronostici', chi, { ...d, azione: 'conferma', consenso: true, lordo: p.lordo })).v;
      assert.ok(r.ricevuta, r.errore);
      assert.equal(await registro.saldo(chi), dotazione - 5000);
      attesi.push(p.lordo);
    }
    await a.ferma();
    mock.timers.setTime(ora + 3 * 3_600_000);
    await metti({ ...gara, stato: 'Terminato', verificato: Date.now(), gol: { id: 'futura', inizio: gara.inizio, casa: 'A', ospite: 'B', a: 2, b: 0, h: 1, k: 0 } }, Date.now());
    const b = await sala(registro, undefined, 'chiave-finta');
    // Senza che nessuno rientri: ci pensa il ciclo del server.
    await calma(async () => !(await registro.aperti(u)) && !(await registro.aperti(w)), 20_000);
    assert.equal(await registro.saldo(u), dotazione - 5000 + attesi[0]);
    assert.equal(await registro.saldo(w), dotazione - 5000);
    const mia = (await b.chiedi('permesso/pronostici', u, { pz: 1 })).v.storico[0];
    assert.equal(mia.righe[0].stato, 'Vinta');
    assert.equal(mia.movimenti.length, 2);
    await registro.quadra(u);
    await registro.quadra(w);
    await b.ferma();
  } finally {
    mock.timers.reset();
  }
});

test('Royale · tavoli condivisi: due giocatori, giro completo, tappeto restituito, disconnessione', async () => {
  // Con un portafoglio lento le due puntate si sovrappongono davvero.
  const x = await sala(registro, (p) => ({ ...p, movimento: async (m) => { await pausa(120); return p.movimento(m); } }));
  const siedi = async (u: string, tavolo: string) => {
    const { v } = await x.chiedi('permesso/vault', u, 'tavolo-z');
    const ws = new WebSocket(`ws://127.0.0.1:${x.porta}/zeta-royale/socket.io/?EIO=4&transport=websocket`, { headers: { origin: origine } } as never);
    let quadro: any, n = 0, chiuso = false;
    const conferme = new Map<number, string>();
    ws.onclose = () => { chiuso = true; };
    ws.onmessage = (e) => {
      const m = String(e.data);
      if (m.startsWith('0')) ws.send('40/tavoli-l2,' + JSON.stringify({ ticket: v.ticket, tavolo }));
      else if (m === '2') ws.send('3');
      else if (m.startsWith('42/tavoli-l2,')) { const [ev, d] = JSON.parse(m.slice(13)); if (ev === 'quadro') quadro = d; }
      else if (m.startsWith('43/tavoli-l2,')) { const r = m.slice(13); const i = r.indexOf('['); conferme.set(Number(r.slice(0, i)), JSON.parse(r.slice(i))[0]); }
    };
    await calma(() => !!quadro || chiuso);
    assert.ok(quadro, 'Non seduto');
    return {
      ws, quadro: () => quadro,
      io: () => quadro.posti.find((p: any) => p.posto === quadro.io),
      async mossa(m: object) {
        const id = ++n;
        await pausa(200);
        ws.send(`42/tavoli-l2,${id}` + JSON.stringify(['mossa', { chiave: randomUUID(), rev: quadro.rev, ...m }]));
        await calma(() => conferme.has(id), 8000);
        return conferme.get(id);
      },
    };
  };
  const u = await registro.nuovo(), w = await registro.nuovo();
  const a = await siedi(u, 'roulette1'), b = await siedi(w, 'roulette1');
  const punta = (zona: string, posta: number) => ({ tipo: 'Punta', zona, posta });
  // Insieme: chi arriva secondo non perde la puntata mentre il portafoglio risponde.
  const r = await Promise.all([a.mossa(punta('rosso', 1000)), b.mossa(punta('nero', 2000))]);
  assert.deepEqual(r, ['ok', 'ok']);
  assert.equal(await registro.saldo(u), dotazione - 1000);
  assert.equal(await registro.saldo(w), dotazione - 2000);
  assert.equal(await a.mossa(punta('rosso', 500)), 'ok');
  assert.equal(await registro.aperti(u), 1500);
  assert.equal(await a.mossa({ tipo: 'Cancella' }), 'ok');
  await calma(async () => (await registro.saldo(u)) === dotazione && !(await registro.aperti(u)));
  assert.equal(await a.mossa(punta('rosso', 1000)), 'ok');
  const giro = a.quadro().giro;
  b.ws.close();
  await calma(() => a.quadro().fase === 'risultati' && a.quadro().giro === giro, 90_000);
  await calma(async () => !(await registro.aperti(u)) && !(await registro.aperti(w)));
  const d = (await registro.saldo(u)) - dotazione;
  const e = (await registro.saldo(w)) - dotazione;
  assert.ok((d === 1000 && e === -2000) || (d === -1000 && e === 2000) || (d === -1000 && e === -2000), `${d} ${e}`);
  await registro.quadra(u);
  await registro.quadra(w);
  await x.ferma();
});
