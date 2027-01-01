import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { dirittiArene, esitoArena, eTitolare, messaggioArena, type Diritti } from '../journey/accesso.js';
import { PERCORSO_ACCESSI, risposta, rottaAccessi } from '../journey/rotta.js';
import { soglie } from '../journey/tappe.js';

const io = '11111111-2222-4333-8444-555555555555';
const altro = '99999999-2222-4333-8444-555555555555';
const con = (d: Partial<Diritti> = {}): Diritti => ({
  xp: 0,
  possedute: new Set(),
  titolare: false,
  completi: true,
  ...d,
});

/** Sostituisce fetch per la durata della prova e registra le letture. */
async function finto<T>(rispondi: (tabella: string, token: string) => Response | Error, prova: (chiamate: URL[]) => Promise<T>) {
  const vera = globalThis.fetch;
  const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } = process.env;
  Object.assign(process.env, { SUPABASE_URL: 'https://prova.invalid', SUPABASE_PUBLISHABLE_KEY: 'pubblica' });
  const chiamate: URL[] = [];
  globalThis.fetch = (async (u: URL | string, o?: RequestInit) => {
    const url = new URL(String(u));
    chiamate.push(url);
    const r = rispondi(url.pathname.split('/').at(-1)!, String((o?.headers as Record<string, string>).Authorization).slice(7));
    if (r instanceof Error) throw r;
    return r;
  }) as typeof fetch;
  try {
    return await prova(chiamate);
  } finally {
    globalThis.fetch = vera;
    for (const [k, v] of Object.entries({ SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY }))
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
  }
}
const json = (v: unknown, status = 200) => new Response(JSON.stringify(v), { status });

test('Arene · soglia prima, esatta e dopo per tutte le 41 tappe', () => {
  const voci = Object.entries(soglie);
  assert.equal(voci.length, 41);
  for (const [id, { xp }] of voci) {
    assert.equal(esitoArena(id, con({ xp })), 'aperta');
    assert.equal(esitoArena(id, con({ xp: xp + 1 })), 'aperta');
    if (xp === 0) {
      assert.equal(esitoArena(id, null), 'aperta');
      continue;
    }
    assert.equal(esitoArena(id, con({ xp: xp - 1 })), 'ARENA_BLOCCATA');
    assert.match(messaggioArena(id, 'ARENA_BLOCCATA'), new RegExp('livello ' + soglie[id as 'taranto'].livello + ' '));
    assert.equal(esitoArena(id, con({ possedute: new Set([id]) })), 'aperta');
    assert.equal(esitoArena(id, con({ titolare: true })), 'aperta');
    assert.equal(esitoArena(id, null), 'ARENA_NON_VERIFICABILE');
    assert.equal(esitoArena(id, con({ completi: false })), 'ARENA_NON_VERIFICABILE');
  }
  // Un acquisto apre solo quell'arena, senza toccare le altre.
  const solo = con({ possedute: new Set(['taranto']) });
  assert.deepEqual(risposta(solo).aperte, ['lounge-bar', 'taranto']);
  for (const id of ['mosca', '__proto__', 'constructor', '', 1, null, undefined])
    assert.equal(esitoArena(id, con({ titolare: true })), 'ARENA_SCONOSCIUTA');
});

test('Arene · il titolare è solo l’ID configurato in privato', () => {
  assert(eTitolare(io, io));
  assert(eTitolare(io, ' ' + io.toUpperCase() + ' '));
  for (const [chi, chiave] of [
    [io, undefined],
    [io, ''],
    [io, '   '],
    [io, 'Francesco'],
    [io, io + ',' + altro],
    [altro, io],
    ['', ''],
  ] as const)
    assert.equal(eTitolare(chi, chiave), false);
});

test('Arene · XP e acquisti letti con il token del giocatore, tabella assente senza acquisti', async () => {
  await finto(
    (t) => json(t === 'wallets' ? [{ zeta_prestige: 2000 }] : [{ arena_id: 'roma' }, { arena_id: 'mosca' }, null]),
    async (chiamate) => {
      const leggi = dirittiArene(io, 'token');
      const [a, b] = await Promise.all([leggi(), leggi()]);
      assert.equal(a, b);
      assert.equal(chiamate.length, 2);
      for (const u of chiamate) assert.equal(u.searchParams.get('user_id'), 'eq.' + io);
      assert.deepEqual([...a!.possedute], ['roma']);
      assert.deepEqual(risposta(a!).aperte, ['lounge-bar', 'arena-z', 'roma']);
    },
  );
  await finto(
    (t) => (t === 'wallets' ? json([{ zeta_prestige: 0 }]) : json({ code: 'PGRST205' }, 404)),
    async () => assert.equal(esitoArena('roma', await dirittiArene(io, 'token')()), 'ARENA_BLOCCATA'),
  );
  await finto(
    (t) => (t === 'wallets' ? json([{ zeta_prestige: 0 }]) : new Error('rete')),
    async () => assert.equal(esitoArena('roma', await dirittiArene(io, 'token')()), 'ARENA_NON_VERIFICABILE'),
  );
  for (const guasto of [
    () => json([]),
    () => json([{ zeta_prestige: -1 }]),
    () => json([{ zeta_prestige: '9' }]),
    () => json({}, 500),
    () => new Error('rete'),
  ])
    await finto(
      guasto,
      async () => assert.equal(await dirittiArene(io, 'token')(), null),
    );
});

test('Arene · sessione scaduta ripresa una volta con il token nuovo', async () => {
  await finto(
    (t, token) => (token === 'vecchio' ? json({}, 401) : json(t === 'wallets' ? [{ zeta_prestige: 8000 }] : [])),
    async () => {
      const d = await dirittiArene(io, 'vecchio', async () => 'nuovo')();
      assert.equal(esitoArena('taranto', d), 'aperta');
      assert.equal(await dirittiArene(io, 'vecchio', async () => 'vecchio')(), null);
      assert.equal(await dirittiArene(io, 'vecchio')(), null);
    },
  );
});

test('Arene · rotta: origine esatta, token valido, nessun dato dal browser', async () => {
  const origine = 'https://pokerzeta.lovable.app';
  let letti: string[] = [];
  const rotta = rottaAccessi({
    origini: [origine],
    identifica: async (t) => {
      if (!t.startsWith('buono')) throw Error('no');
      return t.endsWith('b') ? altro : io;
    },
    leggi: (id) => {
      letti.push(id);
      return async () => (id === io ? con({ xp: 2000 }) : null);
    },
  });
  const http = createServer((req, res) => (rotta.sua(req.url) ? void rotta.richiesta(req, res) : res.writeHead(404).end()));
  await new Promise<void>((ok) => http.listen(0, '127.0.0.1', ok));
  const base = 'http://127.0.0.1:' + (http.address() as AddressInfo).port + PERCORSO_ACCESSI;
  const chiedi = (h: Record<string, string>, method = 'GET') => fetch(base, { method, headers: h });
  const Authorization = 'Bearer buono-buono-buono-buono';
  try {
    assert.equal((await chiedi({ Authorization })).status, 403);
    assert.equal((await chiedi({ Authorization, Origin: origine + '.evil.com' })).status, 403);
    assert.equal((await chiedi({ Origin: origine })).status, 401);
    assert.equal((await chiedi({ Origin: origine, Authorization: 'Bearer falso-falso-falso-falso' })).status, 401);
    assert.equal((await chiedi({ Origin: origine, Authorization }, 'POST')).status, 405);
    const pre = await chiedi({ Origin: origine }, 'OPTIONS');
    assert.equal(pre.status, 204);
    assert.equal(pre.headers.get('access-control-allow-origin'), origine);
    letti = [];
    const buona = await chiedi({ Origin: origine, Authorization });
    assert.equal(buona.status, 200);
    assert.equal(buona.headers.get('cache-control'), 'no-store');
    assert.deepEqual(((await buona.json()) as { aperte: string[] }).aperte, ['lounge-bar', 'arena-z']);
    assert.deepEqual(letti, [io]);
    assert.equal((await chiedi({ Origin: origine, Authorization: Authorization + 'b' })).status, 503);
  } finally {
    http.close();
  }
});
