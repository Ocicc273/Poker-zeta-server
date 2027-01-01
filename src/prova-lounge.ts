// Processo indipendente di allenamento. Non importa il gestore dei saldi,
// gli scheduler dei tornei ufficiali o la riconciliazione delle partite.
import { createServer } from 'node:http';
import { Server } from 'socket.io';
import { allenamentoSeparato } from './config/allenamento.js';
import { verifyAccessToken, type AuthenticatedPlayer } from './auth/verify-token.js';
import { allenamento } from './lounge/allenamento.js';
import { Lounge } from './lounge/servizio.js';
import { CanaleLounge } from './lounge/socket.js';
import { comandi } from './lounge/protocol.js';
import { progressoOspitante } from './journey/accesso.js';
import { ConfermeViaggio } from './journey/rinnovo.js';

import { soloAnteprime } from './config/origini.js';
import { cartellaProva, copia } from './config/archivi7.js';
const simulazioni = process.env.PZ7_VAULT === 'simulazione' && !!process.env.PZ7_COLLAUDO;
const config = allenamentoSeparato(process.env);
const visita = simulazioni && process.env.RENDER_SERVICE_NAME === 'pz7-sala-prova-709c';
const mondo =
  process.env.PZ7_COLLAUDO === 'temporaneo' || cartellaProva
    ? (await import('../staging/plaza-7.mjs')).collaudo(
        config.origini,
        cartellaProva,
        simulazioni,
        copia?.conferma,
        undefined,
        visita,
      )
    : undefined;
async function ospiti() {
  const { salaOspiti } = await import('./ospiti-prova.js');
  if (!soloAnteprime(config.origini)) throw Error('Origine della visita non consentita.');
  return salaOspiti(undefined, config.origini);
}
const visite = visita && mondo ? await ospiti() : undefined;
const conferme = config.viaggio ? new ConfermeViaggio() : null;
const sala = new Lounge({
  dorso: mondo?.dorsoPubblico,
  visiera: mondo?.visieraPubblica,
  viaggio: config.viaggio,
  automatici: config.automatici,
  contemporanee: config.contemporanee,
  archivio: allenamento(config.db, Date.now, { ripresa: config.ripresa, etichetta: config.etichetta }),
});
import { twisterProva } from './twister-prova.js';
import {trisProva} from './tris-prova.js';
const twister = twisterProva();
const tris=mondo&&cartellaProva?trisProva(cartellaProva.file,copia?.conferma):undefined;
const canale = new CanaleLounge(sala);
let chiusura = false;
const pronto = () =>
  (!copia || copia.disponibile()) && !chiusura && sala.pronta() && (!mondo || mondo.pronto());
const http = createServer((req, res) => {
  if (visite && req.url?.startsWith('/visita/')) {
    if (!pronto()) { res.writeHead(503); res.end(); return; }
    void visite.rispondi(req,res).catch(() => res.destroy());
    return;
  }
  if (mondo && req.url?.startsWith('/permesso/')) {
    void mondo.permesso(req, res).catch(() => res.destroy());
    return;
  }
  if (
    (req.method === 'GET' || req.method === 'HEAD') &&
    ['/health', '/readyz', '/readyz/lounge'].includes(req.url ?? '')
  ) {
    const disponibile = pronto();
    if (mondo && req.headers.origin && config.origini.includes(req.headers.origin)) {
      res.setHeader('Access-Control-Allow-Origin', req.headers.origin);
      res.setHeader('Vary', 'Origin');
    }
    res.writeHead(req.url === '/health' || disponibile ? 200 : 503, {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    });
    res.end(
      JSON.stringify({
        servizio: mondo ? 'plaza-lounge-7' : 'lounge',
        valuta: 'fiches',
        pronto: disponibile,
        ...(cartellaProva && { archivio: true }),
        ...(simulazioni && mondo && { vault: true, ospiti: !!visite, fontiEsterne: !visita, versione: "PZ6 R2 " + (process.env.RENDER_GIT_COMMIT?.slice(0,8) ?? "locale") }),
      }),
    );
    return;
  }
  res.writeHead(404);
  res.end();
});
const io = new Server(http, {
  path: '/allenamento-7/socket.io',
  serveClient: false,
  transports: ['websocket'],
  maxHttpBufferSize: 32_768,
  cors: { origin: config.origini },
  allowRequest: (req, done) =>
    done(null, pronto() && !!req.headers.origin && config.origini.includes(req.headers.origin)),
});
io.use(async (socket, next) => {
  const token = socket.handshake.auth?.token;
  if (!pronto() || typeof token !== 'string' || !token || token.length > 16384)
    return next(Error('AUTH_NON_VALIDA'));
  try {
    socket.data.player = await verifyAccessToken(token, 'solo-profilo');
    if (mondo && socket.handshake.auth.rinnovoViaggio === undefined) {
      // Il messaggio di accesso del client non può dichiarare una divisa.
      socket.data.tenuta = await mondo.tenuta(socket.data.player.userId, token);
    }
    if (!pronto() || socket.conn.readyState !== 'open') return next(Error('LOUNGE_NON_DISPONIBILE'));
    next();
  } catch {
    next(Error('AUTH_NON_VALIDA'));
  }
});
io.on('connection', (socket) => {
  const p = socket.data.player as AuthenticatedPlayer;
  const apertura = socket.handshake.auth;
  if (apertura.tris!==undefined){
    if(tris)tris.collega(socket,p.userId,p.username??'Giocatore',apertura.tris,socket.data.tenuta);
    else socket.disconnect(true);
    return;
  }
  if (mondo && apertura.twister !== undefined) {
    twister.collega(socket, p.userId, p.username ?? 'Giocatore', apertura.twister, socket.data.tenuta);
    return;
  }
  if (apertura.rinnovoViaggio !== undefined) {
    conferme?.ricevi(apertura.rinnovoViaggio, p.userId, apertura.token);
    socket.disconnect(true);
    return;
  }
  tris?.segui(socket);
  socket.emit('server:lounge-capabilities', {
    attiva: true,
    promemoria: true,
    riscontro: true,
    allenamento: true,
  });
  canale.collega(
    socket,
    { id: p.userId, nome: p.username ?? 'Giocatore', ...(socket.data.tenuta && { tenuta: socket.data.tenuta }) },
    conferme
      ? progressoOspitante(
          p.userId,
          apertura.token,
          apertura.ripresaViaggio === true ? () => conferme.attendi(socket, p.userId) : undefined,
        )
      : undefined,
  );
});

await canale.avvia();
await copia?.avvia();
// Il servizio è innestato sullo stesso endpoint, dopo la verifica della firma.
// Unico proprietario del volume di collaudo, replica già avviata.
let chiudiExtra:(()=>void)|undefined
if(simulazioni && cartellaProva && copia && mondo?.chiudi.individuale && process.env.RENDER_SERVICE_NAME==='pz7-sala-prova-709c'){
 const {DatabaseSync}=await import('node:sqlite')
 const {innesta}=await import('./vault/estensioni.js')
 chiudiExtra=innesta(mondo.chiudi.individuale,new DatabaseSync(cartellaProva.file))
 console.info("PZ4 blackjack individuale ed eclisse")
}
let fermaPz: (()=>Promise<void>)|undefined
if (simulazioni && cartellaProva && copia && mondo?.chiudi.sportL2 && mondo.chiudi.cassa &&
    process.env.RENDER_SERVICE_NAME==='pz7-sala-prova-709c') {
 const {collega}=await import('./odds/servizio.js')
 fermaPz=collega(mondo.chiudi.sportL2,mondo.chiudi.cassa,cartellaProva,copia.conferma,visita)
 console.info('PZ6 R2 · Zeta Bet · archivio e virtuali, aggiornamenti esterni sospesi')
}
tris?.riprendi();
// Smistamento per percorso esatto. Le visite non condividono server Socket.IO,
// chiave di firma o database con i giocatori autenticati.
const porta = mondo ? createServer((req, res) => http.emit('request', req, res)) : http;
if (mondo) {
  porta.on('upgrade', (req, socket, head) => {
    const path = req.url?.split('?')[0];
    const gestore =
      path === '/visita/socket.io/' ? visite?.canale :
      path === '/socket.io/' ? mondo.canale : path === '/allenamento-7/socket.io/' ? http : null;
    if (!gestore || !pronto()) socket.destroy();
    else gestore.emit('upgrade', req, socket, head);
  });
}
porta.listen({ host: config.host, port: config.port }, () => {
  console.log('Poker Lounge pronta · sole fiches di allenamento.', 'PZ6 R2', process.env.RENDER_GIT_COMMIT?.slice(0,8) ?? 'locale', 'visita', !!visite);
  if (visite) void visite.verificaAvvio(config.port)
    .catch(() => false)
    .then(ok => console.info('PZ6 R2 · verifica interna readyz, CORS, visita e WebSocket', ok ? 'OK' : 'non conclusa'));
});
async function ferma() {
  if (chiusura) return;
  chiusura = true;
  if (mondo) porta.close();
  io.emit(comandi.pausa);
  try {
    await canale.ferma();
  } finally {
    io.disconnectSockets(true);
    tris?.ferma();
    twister.ferma();
    try {
      await Promise.all([io.close(), mondo?.chiudi(), visite?.ferma()]);
    } finally {
      try { chiudiExtra?.(); await fermaPz?.() } finally { await copia?.chiudi() }
    }
  }
}
process.once('SIGINT', () => void ferma());
process.once('SIGTERM', () => void ferma());
