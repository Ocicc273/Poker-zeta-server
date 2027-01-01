// Banco di integrazione. Il figlio non eredita l'ambiente di Railway.
// Anche i rimborsi e l'abbandono attraversano unicamente l'interfaccia locale.
import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { setTimeout as pausa } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const qui = '127.0.0.1';
async function ascolta(http: ReturnType<typeof createServer>) {
  http.listen(0, qui);
  await once(http, 'listening');
  const a = http.address();
  if (!a || typeof a === 'string') throw Error('Porta locale mancante');
  return a.port;
}

export async function attendi(condizione: () => boolean, motivo: string, tempo = 4800) {
  const fine = Date.now() + tempo;
  while (!condizione()) {
    if (Date.now() > fine) throw Error(motivo);
    await pausa(10);
  }
}

export async function banco(
  prestigio?: (id: string) => number | null,
  volume?: { percorso: string; etichetta: string; soloAllenamento?: string; automatici?:boolean; integrata?: boolean; cartella?:string; deposito?:string; tester?:string; vault?:boolean },
) {
  const solo = volume?.soloAllenamento;
  const integrata = solo && volume?.integrata;
  const chiamate: { path:string; metodo?:string; privilegiata:boolean }[]=[];
  let ripresa = false;
  const consultazioni: string[] = [];
  const identita = new Map<string, string>();
  const nomi = new Map<string, string | null>();
  const aperture = new Map<string,string>();
  function apri(id: string = randomUUID(), nome: string | null = 'Sara', creazione = '2027-01-02T00:00:00Z') {
    aperture.set(id, creazione);
    nomi.set(id, nome);
    const token = randomUUID();
    identita.set(token, id);
    return { id, token };
  }
  const incassi: { userId: string; buyIn: number; sessionId: string }[] = [];
  const rientri: { sessionId: string; finalStack: number }[] = [];
  let sblocca: (() => void) | undefined;
  let ritardo: Promise<void> | undefined;
  const segreto = randomUUID();
  const srv = createServer(async (req, res) => {
    const path = req.url?.split('?')[0];
    if (solo) chiamate.push({path:path??'', metodo:req.method, privilegiata:!!req.headers['x-match-server-secret']});
    const chiudi = (value: unknown, status = 200) => {
      res.writeHead(status, { 'content-type': 'application/json' });
      res.end(JSON.stringify(value));
    };
    const id = identita.get(req.headers.authorization?.replace(/^Bearer /, '') ?? '');
    if (path === '/auth/v1/user')
      return id
        ? chiudi({
            id,
            email: 'sara@example.invalid',
            aud: 'authenticated',
            role: 'authenticated',
            created_at: aperture.get(id),
            app_metadata: {},
            user_metadata: {},
          })
        : chiudi({ message: 'Sessione scaduta' }, 401);
    if (path === '/rest/v1/wallets' && !id && prestigio) return chiudi([], 401);
    if (path === '/rest/v1/wallets' && id && prestigio) {
      const q = new URL(req.url!, 'http://127.0.0.1').searchParams;
      if (
        req.method !== 'GET' ||
        q.size !== 2 ||
        q.get('select') !== 'zeta_prestige' ||
        q.get('user_id') !== 'eq.' + id ||
        req.headers['x-match-server-secret']
      )
        return chiudi({}, 403);
      consultazioni.push(id);
      const xp = prestigio(id);
      if (integrata && xp !== null && req.headers.accept?.includes('object+json'))
        return chiudi({ zeta_prestige: xp });
      return xp === null ? chiudi([], 403) : chiudi([{ zeta_prestige: xp }]);
    }
    if (integrata && id) {
      if (path === '/rest/v1/profiles' && req.headers.accept?.includes('object+json'))
        return chiudi({ username: nomi.get(id) });
      if (path === '/rest/v1/pz_model_purchases') return chiudi([]);
      if (path === '/rest/v1/rpc/i_miei_amici')
        return chiudi([...nomi].filter(([a]) => a !== id).map(([id,username]) => ({id,username})));
    }
    if (path === '/rest/v1/profiles' && id) return chiudi([{ username: nomi.get(id) }]);
    if (req.headers['x-match-server-secret'] !== segreto) return chiudi({}, 403);
    let body = '';
    for await (const b of req) body += b;
    const msg = JSON.parse(body || '{}');
    if (path === '/functions/v1/mtt-session') return chiudi([]);
    if (path === '/functions/v1/progress') return chiudi({});
    if (path !== '/functions/v1/table-session') return chiudi({}, 404);
    switch (msg.action) {
      case 'reconcile':
        return chiudi({ reconciled: 0 });
      case 'open': {
        const sessionId = randomUUID();
        incassi.push({ sessionId, userId: msg.userId, buyIn: msg.buyIn });
        await ritardo;
        return chiudi({ sessionId });
      }
      case 'close':
        rientri.push({ sessionId: msg.sessionId, finalStack: msg.finalStack });
        return chiudi({ returned: msg.finalStack });
      case 'bot-draw':
        return chiudi({ drawn: msg.amount });
      case 'bot-return':
        return chiudi({ balance: msg.amount });
      case 'record-rake':
      case 'mission-event':
      case 'private-close':
        return chiudi({});
      case 'private-open':
        return chiudi({ code: 'PZ7LOC' });
      case 'club-recover':
        return chiudi([]);
      default:
        return chiudi({ error: 'Operazione non prevista dal banco' }, 400);
    }
  });
  const porta = await ascolta(srv);
  const segnaposto = createServer();
  const port = await ascolta(segnaposto);
  await new Promise<void>((ok) => segnaposto.close(() => ok()));
  let figlio: ReturnType<typeof spawn> | undefined;
  const url = 'http://' + qui + ':' + port;
  async function avvia() {
    const p = spawn(process.execPath, ['--import', 'tsx', integrata ? 'src/prova-7.ts' : solo ? 'src/prova-lounge.ts' : 'src/index.ts'], {
      cwd: fileURLToPath(new URL('../../', import.meta.url)),
      env: {
        PATH: process.env.PATH,
        PZ_MATCH_HOST: qui,
        PORT: String(port),
        SUPABASE_URL: 'http://' + qui + ':' + porta,
        SUPABASE_PUBLISHABLE_KEY: solo ? 'sb_publishable_' + randomUUID() : randomUUID(),
        MATCH_SERVER_SECRET: solo ? undefined : segreto,
        PZ_LOUNGE_ORIGINI: solo,
        PZ_LOUNGE_7: 'practice',
        PZ_LOUNGE_BOT_7: volume?.automatici ? 'practice' : undefined,
        PZ_TESTER_USER_ID:integrata ? volume?.tester:undefined,
        PZ7_DATABASE_URL: integrata ? volume?.deposito : undefined,
        PZ7_DATI: integrata ? volume?.cartella : undefined,
        PZ7_INIZIALIZZA: volume?.cartella&&!ripresa?'1':undefined,
        PZ7_VAULT: integrata&&volume?.vault?'simulazione':undefined,
        PZ_LOUNGE_DB: integrata ? undefined : volume?.percorso,
        PZ_LOUNGE_VOLUME: integrata ? undefined : volume?.etichetta,
        PZ_LOUNGE_RIPRESA: integrata ? undefined : volume ? (ripresa ? '1' : '0') : undefined,
        PZ_EMOTE_7: '1',
        PZ_VIAGGIO_7: prestigio ? 'livelli' : '',
      },
    });
    figlio = p;
    let pronto = false;
    p.stdout.on('data', (d) => {
      if (String(d).includes(solo ? 'Poker Lounge pronta' : 'Match Server in ascolto')) pronto = true;
    });
    p.stderr.resume();
    await attendi(() => pronto || p.exitCode !== null, 'Non è partito il Match Server locale', 13000);
    if (!pronto) throw Error('Match Server di prova terminato prima dell’ascolto');
    ripresa = true;
  }
  async function ferma() {
    const p = figlio;
    if (!p || p.exitCode !== null || p.signalCode !== null) return;
    const uscita = once(p, 'exit');
    p.kill('SIGTERM');
    const scadenza = setTimeout(() => p.kill('SIGKILL'), 5800);
    try {
      await uscita;
    } finally {
      clearTimeout(scadenza);
    }
    if (p.exitCode !== 0) throw Error('Uscita imprevista dal server di prova');
  }
  async function fine() {
    sblocca?.();
    try {
      await ferma();
    } finally {
      srv.closeAllConnections();
      srv.close();
    }
  }
  return {
    url,
    avvia,
    ferma,
    fine,
    apri,
    chiamate,
    scadi: (token: string) => identita.delete(token),
    incassi,
    consultazioni,
    rientri,
    rallenta() {
      ritardo = new Promise<void>((r) => (sblocca = r));
    },
    libera() {
      sblocca?.();
      ritardo = undefined;
    },
  };
}
