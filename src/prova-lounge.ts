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

const config = allenamentoSeparato(process.env);
const conferme = config.viaggio ? new ConfermeViaggio() : null;
const sala = new Lounge({
  viaggio: config.viaggio,
  automatici: config.automatici,
  contemporanee: config.contemporanee,
  archivio: allenamento(config.db, Date.now, { ripresa: config.ripresa, etichetta: config.etichetta }),
});
const canale = new CanaleLounge(sala);
let chiusura = false;
const pronto = () => !chiusura && sala.pronta();
const http = createServer((req, res) => {
  if (
    (req.method === 'GET' || req.method === 'HEAD') &&
    ['/health', '/readyz', '/readyz/lounge'].includes(req.url ?? '')
  ) {
    const disponibile = pronto();
    res.writeHead(req.url === '/health' || disponibile ? 200 : 503, {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    });
    res.end(JSON.stringify({ servizio: 'lounge', valuta: 'fiches', pronto: disponibile }));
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
    if (!pronto() || socket.conn.readyState !== 'open') return next(Error('LOUNGE_NON_DISPONIBILE'));
    next();
  } catch {
    next(Error('AUTH_NON_VALIDA'));
  }
});
io.on('connection', (socket) => {
  const p = socket.data.player as AuthenticatedPlayer;
  const apertura = socket.handshake.auth;
  if (apertura.rinnovoViaggio !== undefined) {
    conferme?.ricevi(apertura.rinnovoViaggio, p.userId, apertura.token);
    socket.disconnect(true);
    return;
  }
  socket.emit('server:lounge-capabilities', {
    attiva: true,
    promemoria: true,
    riscontro: true,
    allenamento: true,
  });
  canale.collega(
    socket,
    { id: p.userId, nome: p.username ?? 'Giocatore' },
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
http.listen({ host: config.host, port: config.port }, () =>
  console.log('Poker Lounge pronta · sole fiches di allenamento.'),
);
async function ferma() {
  if (chiusura) return;
  chiusura = true;
  io.emit(comandi.pausa);
  try {
    await canale.ferma();
  } finally {
    io.disconnectSockets(true);
    await io.close();
  }
}
process.once('SIGINT', () => void ferma());
process.once('SIGTERM', () => void ferma());
