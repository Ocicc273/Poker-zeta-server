/**
 * Zeta Royale con le Z Coins del portafoglio.
 *
 * Blackjack, roulette, Virtual Play e Zeta Bet nello stesso processo del poker.
 * Se il ponte col database non risponde questi giochi restano chiusi e il
 * poker continua: nessun errore di qui può fermare i tavoli.
 */
import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import { createHash, createHmac } from 'node:crypto';
import { servizio } from '../odds/servizio.js';
import type { PonteRoyale } from '../wallet/royale.js';
import { bancoRoyale, type Scheda } from './banco.generato.mjs';

const PREFISSO = '/zeta-royale';
/** Tagli delle schedine. Gli stessi bottoni del client. */
export const importi = [100, 500, 1000, 5000, 10000] as const;

type Opzioni = {
  http: Server;
  origini: readonly string[];
  /** Segreto del server: da qui derivano firma dei pass e seme dei virtuali. */
  segreto: string;
  ponte: PonteRoyale;
  identifica: (token: string) => Promise<string>;
  personaggio: (token: string) => Promise<string>;
  /** Chiave API-Football. Con nessuna fonte configurata Zeta Bet resta senza quote. */
  calcio?: string;
  fontiAttive?: boolean;
  /** Quanto si lascia al processo precedente per chiudere i suoi giri. */
  attesaOrfani?: number;
};

export function zetaRoyale(o: Opzioni) {
  // Chiavi stabili fra un riavvio e l'altro, senza nuove variabili da configurare:
  // l'esito di una gara virtuale non cambia se il server si riavvia prima del via.
  const deriva = (uso: string) => createHmac('sha256', o.segreto).update('zeta-royale/1/' + uso).digest('hex');
  let aperto = false, chiuso = false, ripresa: NodeJS.Timeout | undefined;
  const pronto = () => aperto && !chiuso;
  const banco = bancoRoyale({
    http: o.http, percorso: PREFISSO + '/socket.io', origini: o.origini, chiave: deriva('firma'), ponte: o.ponte, pronto,
  });
  const { db, conto } = banco;
  db.exec('CREATE TABLE IF NOT EXISTS pz4_dati(k TEXT PRIMARY KEY,d TEXT NOT NULL) STRICT');

  const voci = db.prepare('SELECT k,d FROM pz4_dati');
  const salvate = new Map<string, string>();
  let scrittura: Promise<unknown> | undefined;
  // Calendari e contatori di consumo delle fonti: dopo un riavvio non si
  // ricomincia a spendere le richieste gratuite da zero.
  async function archivia() {
    await scrittura?.catch(() => {});
    const nuove = voci.all().map((r) => [String(r.k), String(r.d)] as const).filter(([k, d]) => salvate.get(k) !== d);
    if (!nuove.length) return;
    scrittura = o.ponte.salvaArchivio(nuove.map(([chiave, d]) => ({ chiave, dati: JSON.parse(d) })));
    await scrittura;
    for (const [k, d] of nuove) salvate.set(k, d);
  }
  const attendi = (p: Promise<unknown>, ms: number) =>
    Promise.race([p.catch(() => {}), new Promise((ok) => setTimeout(ok, ms).unref())]);
  async function salva() {
    // La schedina è confermata quando il portafoglio ne ha una copia.
    await attendi(conto.scarica(), 6000);
    if (o.fontiAttive) await archivia();
  }

  let sport: ReturnType<typeof servizio> | undefined;
  function caricaScheda(u: string, utente: string, s: Omit<Scheda, 'stato'>, aperta: boolean) {
    const nuova = db.prepare('INSERT OR IGNORE INTO pz4_schede VALUES(?,?,?,?)')
      .run(u, s.voce, JSON.stringify(s.dati), Number(aperta)).changes === 1;
    // Una schedina già nota qui non si riapre: potrebbe essere stata appena pagata.
    if (nuova && aperta) conto.riapri(u, utente, s.voce, s.gioco, (s.dati as { posta: number }).posta);
  }
  function caricaSchede(u: string, utente: string, schede: Scheda[]) {
    const libro = db.prepare('INSERT OR REPLACE INTO l2_ricevute VALUES (?,?,?,?,?,?,?,?)');
    for (const s of schede) {
      caricaScheda(u, utente, s, s.stato === 'aperto');
      for (const m of s.movimenti ?? [])
        libro.run(u, (m.addebito ? 'pz4/' : 'pz4/esito/') + s.voce, 'pronostici', m.istante, m.addebito, m.accredito, m.saldo, '');
    }
  }

  // Durante un aggiornamento il vecchio processo resta vivo ancora per un po' e
  // chiude da sé i propri giri. Si rimborsa solo ciò che è rimasto orfano dopo,
  // e si raccolgono le schedine che quel processo ha accettato nel frattempo.
  let orfani: NodeJS.Timeout | undefined;
  function raccogli(fra: number) {
    orfani = setTimeout(async () => {
      try {
        const n = await o.ponte.ripresa(false);
        if (n) console.log(`Zeta Royale: ${n} giri interrotti, poste restituite.`);
        await apriSchede();
      } catch (e) {
        console.warn('Zeta Royale: rimborso degli orfani rimandato:', (e as Error).message);
        if (!chiuso) raccogli(60_000);
      }
    }, fra);
    orfani.unref();
  }
  async function apriSchede() {
    for (const s of await o.ponte.schedeAperte()) caricaScheda(await banco.alias(s.utente), s.utente, s, true);
  }

  async function avvia() {
    try {
      if (!sport) {
        const metti = db.prepare('INSERT OR REPLACE INTO pz4_dati VALUES(?,?)');
        for (const v of await o.ponte.archivio()) {
          const d = JSON.stringify(v.dati);
          metti.run(v.chiave, d);
          salvate.set(v.chiave, d);
        }
        sport = servizio(db, conto, salva, '', o.calcio ?? '', Date.now, !o.fontiAttive, false,
          { conto, importi, seme: deriva('virtuali') });
      }
      await apriSchede();
      raccogli(o.attesaOrfani ?? 180_000);
      aperto = true;
      console.log('Zeta Royale: aperta con le Z Coins del portafoglio.');
    } catch (e) {
      console.warn('Zeta Royale chiusa, nuovo tentativo fra un minuto:', (e as Error).message);
      if (!chiuso) ripresa = setTimeout(() => void avvia(), 60_000);
    }
  }

  let inCorso = false;
  const ciclo = setInterval(() => {
    if (!pronto() || inCorso) return;
    inCorso = true;
    void sport!.ciclo().catch((e) => console.warn('Zeta Bet · aggiornamento rimandato:', (e as Error).message))
      .finally(() => { inCorso = false; });
    void conto.scarica();
  }, 15_000);

  // Una verifica del token al minuto per sessione: il palinsesto si aggiorna spesso.
  const noti = new Map<string, { id: string; fino: number }>();
  async function chi(token: string) {
    const k = createHash('sha256').update(token).digest('base64');
    const ora = Date.now();
    const n = noti.get(k);
    if (n && n.fino > ora) return n.id;
    const id = await o.identifica(token);
    if (noti.size > 2000) noti.clear();
    noti.set(k, { id, fino: ora + 60_000 });
    return id;
  }
  const ritmo = new Map<string, { da: number; n: number }>();
  function troppe(k: string, limite: number) {
    const ora = Date.now();
    const r = ritmo.get(k);
    if (!r || ora - r.da > 10_000) {
      if (ritmo.size > 5000) ritmo.clear();
      ritmo.set(k, { da: ora, n: 1 });
      return false;
    }
    return ++r.n > limite;
  }

  async function esegui(rotta: string, token: string, dati: unknown) {
    const utente = await chi(token).catch(() => null);
    if (!utente) return { stato: 401 };
    // Chi guarda il maxischermo non apre conti, posti o schedine.
    if (rotta === 'sala') return troppe('sala/' + utente, 30) ? { stato: 429 } : { stato: 200, corpo: sport!.sala() };
    if (troppe(utente, 60)) return { stato: 429 };
    const u = await banco.alias(utente);
    await banco.entra(u, utente, (alias, schede) => caricaSchede(alias, utente, schede));
    switch (rotta) {
      case 'vault':
        if (dati !== 'tavolo-z') return { stato: 403 };
        return { stato: 200, corpo: await banco.posto(u, await o.personaggio(token)) };
      case 'gioco': {
        const r = await banco.gioca(u, dati);
        if (r.ok && (dati as { tipo: string }).tipo === 'pausa' && r.stato?.fine === 'pausa')
          await o.ponte.pausa(utente, r.stato.prossima);
        return { stato: 200, corpo: r };
      }
      case 'pronostici':
        return { stato: 200, corpo: await sport!.consulta(u, dati) };
      case 'estratto':
        await attendi(conto.scarica(), 3000);
        return { stato: 200, corpo: { saldo: conto.leggi(u), registro: await o.ponte.estratto(utente) } };
      default:
        return { stato: 404 };
    }
  }

  async function richiesta(req: IncomingMessage, res: ServerResponse) {
    const fine = (s: number, corpo: unknown = null) => {
      if (res.headersSent || res.destroyed) return;
      res.writeHead(s, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(corpo));
    };
    const origine = req.headers.origin;
    if (!origine || !o.origini.includes(origine)) return fine(403);
    res.setHeader('Access-Control-Allow-Origin', origine);
    res.setHeader('Vary', 'Origin');
    if (req.method === 'OPTIONS') {
      res.setHeader('Access-Control-Allow-Methods', 'POST');
      res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
      res.setHeader('Access-Control-Max-Age', '600');
      return fine(204);
    }
    const rotta = (req.url ?? '').split('?')[0].slice(PREFISSO.length + 1);
    if (req.method === 'GET' && rotta === 'readyz')
      return fine(pronto() ? 200 : 503, { pronto: pronto(), servizio: 'zeta-royale', valuta: 'z-coins' });
    const token = /^Bearer ([A-Za-z0-9._-]{1,16384})$/.exec(req.headers.authorization ?? '')?.[1];
    const n = Number(req.headers['content-length']);
    if (req.method !== 'POST' || req.headers['content-type'] !== 'application/json' || !token) return fine(403);
    if (!Number.isInteger(n) || n < 1 || n > 4096) return fine(413);
    if (!pronto()) return fine(503);
    // Al via di ogni gara leggono tutti insieme: il loro conto è separato dai giochi.
    const guarda = rotta === 'permesso/sala';
    if (guarda ? troppe('*sala', 4000) : troppe('*', 600)) return fine(429);
    try {
      let corpo = '';
      req.setTimeout(15_000, () => req.destroy());
      for await (const b of req) corpo += b;
      const r = await esegui(rotta.replace(/^permesso\//, ''), token, JSON.parse(corpo));
      fine(r.stato, r.corpo);
    } catch (e) {
      console.warn('Zeta Royale · richiesta non riuscita:', (e as Error).message);
      fine(503);
    }
  }

  return {
    avvia,
    pronto,
    sua: (url?: string) => !!url?.startsWith(PREFISSO + '/'),
    richiesta: (req: IncomingMessage, res: ServerResponse) => void richiesta(req, res).catch(() => res.destroy()),
    /** Ha poste in gioco: il fondo di ripartenza non spetta a chi le ha solo spostate. */
    impegnato: (utente: string) => conto.impegnato(utente),
    async ferma() {
      if (chiuso) return;
      const attivo = aperto;
      chiuso = true;
      clearInterval(ciclo);
      clearTimeout(ripresa);
      clearTimeout(orfani);
      banco.ferma();
      if (!attivo) return;
      if (!(await conto.ferma())) console.error('Zeta Royale: incassi ancora in viaggio allo spegnimento.');
      // Mani e giri aperti tornano nel portafoglio adesso, non al prossimo avvio.
      await o.ponte.ripresa(true).catch((e) => console.error('Rimborso dei giri aperti rimandato:', (e as Error).message));
    },
  };
}
