import { avversariLocali } from './config/avversari.js';
import { ConfermeViaggio } from './journey/rinnovo.js';
import { progressi } from './journey/progress.js';
import { dirittiArene, esitoArena, messaggioArena, tappaDi } from './journey/accesso.js';
import { rottaAccessi } from './journey/rotta.js';
import { authorizeClubMember } from './wallet/table-session.js';
import { clubStore } from './wallet/club-session.js';
/**
 * Poker Zeta — Match Server
 * Punto di ingresso.
 *
 * Il server è autoritativo: riceve richieste di azione, le fa
 * validare al motore e rispedisce una proiezione dello stato.
 * Le partite appartengono ai giocatori, non alle connessioni:
 * un socket che cade non porta via il tavolo.
 *
 * Da qui si servono TRE mondi, con registri separati che non si
 * mescolano: i tavoli CASH contro bot, dove una stanza appartiene
 * a un giocatore e le fiche vengono dal wallet; i TWISTER, dove il
 * buy-in è un'iscrizione spesa e il premio dipende dal
 * piazzamento; e i tavoli PRIVATI, dove un tavolo appartiene a un
 * codice e le fiche non toccano il wallet.
 *
 * Un giocatore può stare in UNO solo dei tre alla volta: ha un solo
 * schermo, e un tavolo non guardato va in timeout da sé.
 */

import { canaleGesti } from './game/gesti.js';
import { gestiClub } from './game/club-room-manager.js';
import { ErroreAmici, SALA_LOUNGE, codiceDi } from './game/amici.js';
import { attivoTwister, rientraTwister, gestiTwister, postoTwister } from './game/twister-room-manager.js';
import { rientro } from './game/rientro.js';
import { attivoCash, rientraCash, gestiCash, postoCash } from './game/room-manager.js';
import { createServer } from 'node:http';
import { Server } from 'socket.io';
import { actClub, startClub, leaveClub, reloadClub, assignClub, closeClub, removeFromClub,
  clubRoomByPlayer, recoverClubRooms, clubPhase3Enabled, currentClubStacks } from './game/club-room-manager.js';
import { env } from './config/env.js';
import { TournamentService } from './game/tournament-service.js';
import { TournamentEvent, type TournamentAction, type TournamentReply } from './game/tournament-protocol.js';
import { tournamentStore } from './wallet/tournament.js';
import { MttService } from './game/mtt-service.js';
import { mttStore } from './wallet/mtt.js';
import { attachMtt } from './game/mtt-socket.js';
import { allenamento } from './lounge/allenamento.js';
import { collaudo } from './lounge/archivio.js';
import { Avviso } from './lounge/regole.js';
import { Lounge } from './lounge/servizio.js';
import { CanaleLounge } from './lounge/socket.js';
import { CanaleBacheca, EventoBacheca } from './lounge/pubblica.js';
import { SeatGate } from './game/seat-gate.js';
import { verifyAccessToken } from './auth/verify-token.js';
import { randomUUID } from 'node:crypto';
import { originiAnteprima, originiRoyale } from './config/origini.js';
import { zetaRoyale } from './royale/servizio.js';
import { personaggioDi } from './royale/banco.generato.mjs';
import { prepara as preparaFonti, riserva } from './odds/scelta.js';
import { ponteRoyale } from './wallet/royale.js';
import * as engine from './engine/index.js';
import {
  botStatus,
  claimRestartFund,
  reconcileOrphanSessions,
  WalletError,
} from './wallet/table-session.js';
import {
  ClientEvent,
  ServerEvent,
  type ActionPayload,
  type CreatePrivateTablePayload,
  type JoinPrivateTablePayload,
  type JoinTablePayload,
  type JoinTwisterPayload,
  type RechargePlayerPayload,
} from './game/protocol.js';
import {
  activeRoomCount,
  closeAllRooms,
  closeRoom,
  configureRoomManager,
  detachSocket,
  getRoomByPlayer,
  joinRoom,
  waitingRoomCount,
} from './game/room-manager.js';
import { BOT_COUNT } from './game/room.js';
import { MAX_SEATS } from './game/table-config.js';
import {
  activeTwisterCount,
  closeAllTwisterRooms,
  configureTwisterManager,
  detachTwisterSocket,
  dismissTwister,
  getTwisterByPlayer,
  joinTwister,
} from './game/twister-room-manager.js';
import {
  closeAllPrivateTables,
  configurePrivateRoomManager,
  clubTableSummaries,
  createTable as createPrivateTable,
  detachPrivateSocket,
  getPrivateTableByPlayer,
  joinTable as joinPrivateTable,
  privateTableCount,
  privatePlayerCount,
} from './game/private-room-manager.js';

interface ConnectedPlayer {
  userId: string;
  username: string | null;
}

const engineExports = Object.keys(engine).length;
if (engineExports === 0) {
  throw new Error('Motore di gioco non caricato: src/engine è vuoto.');
}

const httpServer = createServer((req, res) => {
  if (royale.sua(req.url)) return royale.richiesta(req, res);
  if (accessi.sua(req.url)) return void accessi.richiesta(req, res);
  if (req.url?.startsWith('/bot-status')) {
    const url = new URL(req.url, `http://${req.headers.host ?? 'x'}`);

    // Chiave assente o sbagliata: 404, non 401. Una rotta di
    // diagnostica non deve nemmeno rivelare di esistere.
    if (env.STATUS_KEY === '' || url.searchParams.get('key') !== env.STATUS_KEY) {
      res.writeHead(404);
      res.end();
      return;
    }

    void botStatus()
      .then((status) => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(status, null, 2));
      })
      .catch((error) => {
        res.writeHead(502, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: (error as Error).message }));
      });
    return;
  }
  // La verifica del volume facoltativo non toglie dalla rete gli altri giochi.
  if (req.url === '/readyz/lounge') {
    const pronto = !shuttingDown && !!lounge?.sala.pronta();
    res.writeHead(pronto ? 200 : 503, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ pronto }));
    return;
  }
  if (req.url === '/readyz') {
    res.writeHead(shuttingDown ? 503 : 200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ pronto: !shuttingDown }));
    return;
  }
  if (req.url === '/health' || req.url === '/') {
    res.writeHead(200, {
      'Content-Type': 'application/json',
      // La Home legge questi numeri dal browser: senza questa
      // intestazione la richiesta viene bloccata dal CORS. Sono
      // conteggi aggregati, niente di riservato.
      'Access-Control-Allow-Origin': '*',
    });
    res.end(
      JSON.stringify({
        status: 'ok',
        service: 'poker-zeta-server',
        // Commit distribuito, letto da Render. Il repository è pubblico.
        versione: process.env.RENDER_GIT_COMMIT?.slice(0, 8) ?? 'locale',
        auth: 'enabled',
        engine: engineExports,
        wallet: 'enabled',
        zetaRoyale: royale.pronto(),
        statusKey: env.STATUS_KEY !== '',
        // QUANTI SI SIEDONO, SECONDO IL CODICE CHE GIRA ADESSO.
        //
        // Serve a rispondere da fuori a una domanda che prima non
        // aveva risposta: il server che sta girando è quello nuovo?
        // Senza questi due numeri l'unico modo di saperlo era aprire
        // un tavolo e contare le sedie, e per due volte abbiamo
        // creduto pubblicata una modifica che non c'era.
        botsPerTable: BOT_COUNT,
        seats: MAX_SEATS,
        rooms: activeRoomCount(),
        waiting: waitingRoomCount(),
        twisters: activeTwisterCount(),
        privateTables: privateTableCount(),
        // Teste, non tavoli: una persona per stanza cash, una per
        // Twister, più i seduti ai privati.
        players:
          activeRoomCount() + activeTwisterCount() + privatePlayerCount(),
      }),
    );
    return;
  }
  res.writeHead(404);
  res.end();
});

const io = new Server(httpServer, {
  cors: {
    // Verrà ristretto al dominio del client prima del lancio.
    origin: '*',
  },
});

// Blackjack, roulette, Virtual Play e Zeta Bet con le Z-Coins del portafoglio.
preparaFonti(process.env);
const royale = zetaRoyale({
  http: httpServer,
  origini: originiRoyale(process.env.PZ_ROYALE_ORIGINE_LOCALE),
  segreto: env.MATCH_SERVER_SECRET,
  ponte: ponteRoyale(randomUUID(), { url: env.ROYALE_FUNCTION_URL, segreto: env.MATCH_SERVER_SECRET }),
  identifica: async (token) => (await verifyAccessToken(token)).userId,
  personaggio: (token) => personaggioDi(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, token),
  calcio: process.env.API_FOOTBALL_KEY?.trim(),
  fontiAttive: !!process.env.API_FOOTBALL_KEY?.trim() || !!riserva(),
});

// Livello, acquisti e titolare: la mappa li chiede qui, i tavoli li riverificano.
const accessi = rottaAccessi({
  origini: [...originiRoyale(process.env.PZ_ROYALE_ORIGINE_LOCALE), ...originiAnteprima],
  identifica: async (token) => (await verifyAccessToken(token)).userId,
});

configureRoomManager(io);
configureTwisterManager(io);
configurePrivateRoomManager(io);

const tournaments = new TournamentService(tournamentStore, Date.now, progressi.partita);
const mtt = new MttService(mttStore, Date.now, progressi.partita);
const seatGate = new SeatGate();
// Lo stesso blocco copre l'ingresso da più dispositivi e da modalità diverse.
const provaLounge = process.env.PZ_LOUNGE_7 === 'economia-test';
const fileLounge = process.env.PZ_LOUNGE_DB;
const ripresa = process.env.PZ_LOUNGE_RIPRESA;
const etichetta = process.env.PZ_LOUNGE_VOLUME;
if (ripresa && !['0', '1'].includes(ripresa)) throw Error('Ripresa Lounge non valida.');
if ((ripresa === '1' || etichetta) && (!fileLounge || process.env.PZ_LOUNGE_7 !== 'practice'))
  throw Error('Per recuperare il volume occorre la Lounge di allenamento su file.');
const botLounge = avversariLocali(process.env);
const livelliLounge = process.env.PZ_VIAGGIO_7 === 'livelli';
const confermeViaggio = livelliLounge ? new ConfermeViaggio() : null;
if (process.env.PZ_VIAGGIO_7 && !livelliLounge) throw Error('Configurazione Journey non valida.');
if (provaLounge && fileLounge) throw Error('Separare le fiches di allenamento dal collaudo economico.');
const lounge = provaLounge || process.env.PZ_LOUNGE_7 === 'practice'
  ? new CanaleLounge(new Lounge({
    contemporanee: Number(process.env.PZ_LOUNGE_ISTANZE ?? 1),
    viaggio: livelliLounge,
    automatici: botLounge,
    archivio: provaLounge ? collaudo(process.env.PZ_LOUNGE_TEST_URL ?? '', process.env.PZ_LOUNGE_TEST_SECRET ?? '')
      : fileLounge ? allenamento(fileLounge, Date.now, { ripresa: ripresa === '1', etichetta }) : undefined,
    ingresso: (id,job) => seatGate.run(id, async () => {
      if (shuttingDown || tournaments.hasPlayer(id) || mtt.hasPlayer(id) || getRoomByPlayer(id)
        || getTwisterByPlayer(id) || getPrivateTableByPlayer(id) || clubRoomByPlayer(id))
        throw new Avviso('Hai già un posto riservato. Chiudi il tavolo attuale.');
      return job();
    }),
  })) : null;
// Bacheca della Poker Lounge sul sito: i tavoli pubblici di questo processo.
const bachecaPubblica = new CanaleBacheca((id) => ({
  chiuso: shuttingDown,
  cash: postoCash(id),
  twister: postoTwister(id),
  privato: !!getPrivateTableByPlayer(id) || !!clubRoomByPlayer(id),
  altroTorneo: tournaments.hasPlayer(id),
  eventi: mtt.riassunto(id),
}));
setInterval(() => bachecaPubblica.giro(), 2_000).unref();
let tournamentTickPending = false;
const tournamentTimer = setInterval(() => {
  if (tournamentTickPending) return;
  tournamentTickPending = true;
  void tournaments.tick().finally(() => { tournamentTickPending = false; });
}, 500);
let mttTickPending = false;
const mttTimer = setInterval(() => {
  if (mttTickPending) return;
  mttTickPending = true;
  void mtt.tick().catch(error => console.error('Scheduler tornei:', (error as Error).message))
    .finally(() => { mttTickPending = false; });
}, 500);
async function closeAllTournaments(): Promise<void> {
  clearInterval(tournamentTimer);
  clearInterval(mttTimer);
  await Promise.allSettled([tournaments.shutdown(), mtt.shutdown()]);
}
function enterNonTournament<T>(userId: string, job: () => T | Promise<T>): Promise<T> {
  return seatGate.run(userId, () => {
    if (lounge?.sala.ha(userId)) throw new WalletError('Lascia prima il tavolo della Lounge.');
    if (shuttingDown || tournaments.hasPlayer(userId) || mtt.hasPlayer(userId)) throw new WalletError('Hai un torneo in corso oppure il server si sta riavviando.');
    return job();
  });
}

io.use(async (socket, next) => {
  const token = socket.handshake.auth?.token;

  if (typeof token !== 'string' || token.length === 0) {
    next(new Error('AUTH_TOKEN_MANCANTE'));
    return;
  }

  try {
    const player = await verifyAccessToken(token);
    socket.data.player = player;
    next();
  } catch {
    next(new Error('AUTH_NON_VALIDA'));
  }
});

const reazioni = process.env.PZ_EMOTE_7 === '1' ? canaleGesti(
  (id, sid) => gestiClub(id, sid) ?? gestiCash(id, sid)
    ?? gestiTwister(id, sid) ?? tournaments.gesti(id, sid) ?? mtt.gesti(id, sid),
  (sid, segnale) => io.sockets.sockets.get(sid)?.volatile.emit('server:gesti-7', segnale),
) : null;

/** Membri che hanno aperto la pagina del club o ci giocano adesso. */
function presentiNelClub(clubId: string): string[] {
  const chi = new Set<string>();
  for (const sid of io.sockets.adapter.rooms.get('club:' + clubId) ?? []) {
    const id = (io.sockets.sockets.get(sid)?.data.player as ConnectedPlayer | undefined)?.userId;
    if (id) chi.add(id);
  }
  for (const t of clubTableSummaries(clubId, { id: '', gestore: false }))
    for (const g of t.giocatori ?? []) if (g.collegato) chi.add(g.userId);
  return [...chi];
}

io.on('connection', (socket) => {
  const player = socket.data.player as ConnectedPlayer;
  const apertura = socket.handshake.auth;
  if (apertura.rinnovoViaggio !== undefined) {
    confermeViaggio?.ricevi(apertura.rinnovoViaggio, player.userId, apertura.token);
    socket.disconnect(true);
    return;
  }
  const label = player.username ?? '(senza nome)';

  console.log(`Giocatore autenticato: ${label} [${player.userId}]`);
  socket.emit(ServerEvent.Welcome, { ...player, resumeSeat: true });
  reazioni?.(socket, player.userId);
  // `amici`: regole dei tavoli del club gestite da questo server. `phase3`: registro attivo.
  socket.emit('server:club-capabilities', { phase3: clubPhase3Enabled, amici: 1 });
  socket.emit('server:lounge-capabilities', { attiva: !!lounge, promemoria: !!lounge, riscontro: !!lounge });
  const diritti = dirittiArene(player.userId, apertura.token,
    confermeViaggio && apertura.ripresaViaggio === true
      ? () => confermeViaggio.attendi(socket, player.userId)
      : undefined);
  lounge?.collega(socket, { id: player.userId, nome: player.username ?? 'Giocatore' },
    livelliLounge ? diritti : undefined);
  attachMtt(socket, player, mtt, job => seatGate.run(player.userId, async () => {
    if (shuttingDown || lounge?.sala.ha(player.userId) || tournaments.hasPlayer(player.userId) || getRoomByPlayer(player.userId) ||
      getTwisterByPlayer(player.userId) || getPrivateTableByPlayer(player.userId)) throw new Error('Chiudi il tavolo attuale prima di iscriverti.');
    await job();
  }));
  const clubRequest = (job: () => Promise<unknown>, reply?: (result: { ok: boolean; error?: string; codice?: string; data?: unknown }) => void) => {
    void job().then(data => { if (typeof reply === 'function') reply({ ok: true, data }); }).catch((error: unknown) => {
      const message = error instanceof Error ? error.message : 'Operazione Club non riuscita.';
      const codice = codiceDi(error);
      // Chi aspetta una risposta la riceve lì: un solo avviso per errore.
      if (typeof reply === 'function') reply({ ok: false, error: message, codice });
      else socket.emit(ServerEvent.Error, { message, codice });
    });
  };
  socket.on('client:club-reload', (p, reply) => clubRequest(() =>
    reloadClub(player.userId, String(p?.code ?? ''), String(p?.userId ?? ''), p?.amount, p?.requestId), reply));
  socket.on('client:club-assign', (p, reply) => clubRequest(() =>
    assignClub(player.userId, String(p?.code ?? ''), String(p?.userId ?? ''), p?.amount, p?.requestId), reply));
  socket.on('client:club-close', (p, reply) => clubRequest(() =>
    closeClub(player.userId, String(p?.code ?? '')), reply));
  socket.on('client:club-remove', (p, reply) => clubRequest(() =>
    removeFromClub(player.userId, String(p?.code ?? ''), String(p?.userId ?? '')), reply));
  // Elenco personale: proprio accredito per tutti, importi e assegnazioni a chi gestisce.
  socket.on('client:club-tables', (p, reply) => clubRequest(async () => {
    const clubId = p?.clubId;
    if (typeof clubId !== 'string' || !/^[0-9a-f-]{36}$/i.test(clubId)) throw new ErroreAmici('RICHIESTA_NON_VALIDA');
    if (!await clubStore.authorize(player.userId, clubId)) throw new ErroreAmici('CLUB_NON_AUTORIZZATO');
    const gestore = await clubStore.authorize(player.userId, clubId, true);
    return { gestore, tavoli: clubTableSummaries(clubId, { id: player.userId, gestore }), presenti: presentiNelClub(clubId) };
  }, reply));
  socket.on('client:club-current', (p, reply) => clubRequest(() =>
    currentClubStacks(player.userId, String(p?.code ?? '')), reply));

  const tournamentRequest = (job: () => Promise<void>, reply?: (result: TournamentReply) => void) => {
    void job().then(() => { if (typeof reply === 'function') reply({ ok: true }); })
      .catch((error: unknown) => { if (typeof reply === 'function') reply({ ok: false,
        error: error instanceof Error ? error.message : 'Torneo non disponibile.' }); });
  };
  socket.on(TournamentEvent.Watch, (_: unknown, reply) => tournamentRequest(() =>
    tournaments.watch(socket.id, player.userId, state => socket.emit(TournamentEvent.State, state)), reply));
  socket.on(TournamentEvent.Join, (payload, reply) => tournamentRequest(() => seatGate.run(player.userId, async () => {
    if (shuttingDown || lounge?.sala.ha(player.userId) || mtt.hasPlayer(player.userId) || getRoomByPlayer(player.userId) || getTwisterByPlayer(player.userId) || getPrivateTableByPlayer(player.userId)) {
      throw new Error('Chiudi il tavolo attuale prima di iscriverti al torneo.');
    }
    await tournaments.join(payload?.id, player.userId, player.username ?? 'Giocatore');
  }), reply));
  socket.on(TournamentEvent.Leave, (payload, reply) => tournamentRequest(() => tournaments.leave(payload?.id, player.userId), reply));
  socket.on(TournamentEvent.Next, (payload, reply) => tournamentRequest(() => tournaments.next(payload?.id), reply));
  socket.on(TournamentEvent.Action, (payload: TournamentAction, reply) => tournamentRequest(() => tournaments.action(player.userId, payload), reply));

  socket.on(EventoBacheca.chiedi, (reply?: unknown) => {
    const righe = bachecaPubblica.osserva(socket.id, player.userId, (r) => socket.emit(EventoBacheca.stato, r));
    if (typeof reply === 'function') reply({ ok: true, righe });
  });

  // Non si consulta mai il wallet per riprendere una sessione.
  socket.on(ClientEvent.ResumeSeat, (req: unknown, reply?: (esito: 'ok' | 'wait' | 'gone') => void) => {
    if (typeof reply !== 'function') return;
    if (!rientro(req) || shuttingDown) return reply('gone');
    const id = player.userId;
    if (seatGate.inCorso(id)) return reply('wait');
    const ok = req.variant === 'twister'
      ? rientraTwister(id, socket.id, req.accessId)
      : rientraCash(id, socket.id, req.accessId, req.variant);
    reply(ok ? 'ok' : 'gone');
  });

  // Un secondo dispositivo può avere un token valido, ma solo il collegamento
  // che controlla il posto può muovere le carte o chiedere l'uscita.
  socket.use(([event, ...args], next) => {
    const id = player.userId;
    const classico = event === ClientEvent.Action || event === ClientEvent.LeaveTable ||
      event === ClientEvent.NextHand;
    const privato = event === ClientEvent.Action || event === ClientEvent.StartPrivateTable ||
      event === ClientEvent.LeavePrivateTable || event === ClientEvent.RechargePlayer;
    if ((classico && ((getRoomByPlayer(id) && !attivoCash(id, socket.id)) ||
        (getTwisterByPlayer(id) && !attivoTwister(id, socket.id)))) ||
        (privato && getPrivateTableByPlayer(id) &&
          !gestiClub(id, socket.id))) {
      socket.emit(ServerEvent.Error, { message: 'Questo posto è attivo su un altro collegamento.', codice: 'POSTO_ALTROVE' });
      const reply = args.at(-1);
      if (typeof reply === 'function') reply({ ok: false, codice: 'POSTO_ALTROVE' });
      return;
    }
    next();
  });

  // Un nuovo ingresso in un'arena passa prima dal controllo di livello,
  // acquisto o titolare. Chi ha già un posto lo riprende e non arriva qui.
  const arenaAmmessa = async (arena: unknown): Promise<boolean> => {
    // La Poker Lounge è di tutti, come l'assenza di una scelta.
    if (arena === undefined || arena === SALA_LOUNGE) return true;
    const esito = esitoArena(arena, await diritti());
    if (esito === 'aperta') return true;
    const message = messaggioArena(arena, esito);
    socket.emit(ServerEvent.Error, { message, codice: esito });
    socket.emit(ServerEvent.TableClosed, { reason: message, codice: esito });
    return false;
  };

  socket.on(ClientEvent.JoinTable, async (payload: JoinTablePayload) => {
    if (getPrivateTableByPlayer(player.userId)) {
      socket.emit(ServerEvent.Error, { message: 'Lascia prima il tavolo privato.' });
      return;
    }
    // Un Twister in corso non si può abbandonare: il buy-in è già
    // speso e il piazzamento si decide giocando.
    if (getTwisterByPlayer(player.userId)) {
      socket.emit(ServerEvent.Error, {
        message: 'Hai un Twister in corso. Finiscilo prima di sederti al cash.',
      });
      return;
    }

    if (!getRoomByPlayer(player.userId) && !(await arenaAmmessa(payload?.arena))) return;

    try {
      const { reattached } = await enterNonTournament(player.userId, () => joinRoom(
        socket.id,
        player.userId,
        player.username ?? 'Tu',
        payload?.buyIn,
        payload?.variant,
        payload?.accessId,
        tappaDi(payload?.arena),
      ));
      if (!socket.connected) detachSocket(player.userId, socket.id);

      if (reattached) {
        console.log(`${label} è rientrato al tavolo`);
        return;
      }

      console.log(`Stanza aperta per ${label} (${socket.id})`);
      getRoomByPlayer(player.userId)?.start();
    } catch (error) {
      // Saldo insufficiente è la causa più comune, ed è una
      // risposta legittima: il tavolo semplicemente non si apre.
      const message =
        error instanceof WalletError
          ? error.message
          : 'Impossibile aprire il tavolo.';

      console.error(`Ingresso rifiutato per ${label}:`, error);
      socket.emit(ServerEvent.Error, { message });
      socket.emit(ServerEvent.TableClosed, { reason: message });
    }
  });

  socket.on(ClientEvent.JoinTwister, async (payload: JoinTwisterPayload) => {
    if (getRoomByPlayer(player.userId)) {
      socket.emit(ServerEvent.Error, {
        message: 'Hai un tavolo cash aperto. Lascialo prima di iscriverti.',
      });
      return;
    }
    if (getPrivateTableByPlayer(player.userId)) {
      socket.emit(ServerEvent.Error, {
        message: 'Sei seduto a un tavolo privato. Esci prima di iscriverti.',
      });
      return;
    }
    if (!getTwisterByPlayer(player.userId) && !(await arenaAmmessa(payload?.arena))) return;

    try {
      const { reattached, room } = await enterNonTournament(player.userId, () => joinTwister(
        socket.id,
        player.userId,
        player.username ?? 'Tu',
        payload?.buyIn,
        payload?.accessId,
        tappaDi(payload?.arena),
      ));
      if (!socket.connected) detachTwisterSocket(player.userId, socket.id);

      // A differenza del cash la partita si avvia dentro
      // joinTwister: il moltiplicatore va annunciato prima della
      // prima mano, e non c'è niente da aspettare dal client.
      console.log(
        reattached
          ? `${label} è rientrato nel Twister`
          : `Twister aperto per ${label}: ${room.multiplier}x su ${room.buyIn}`,
      );
    } catch (error) {
      const message =
        error instanceof WalletError
          ? error.message
          : 'Impossibile iscriversi al Twister.';

      console.error(`Iscrizione al Twister rifiutata per ${label}:`, error);
      socket.emit(ServerEvent.Error, { message });
      socket.emit(ServerEvent.TableClosed, { reason: message });
    }
  });
  socket.on(ClientEvent.Action, (payload: ActionPayload) => {
    if (clubRoomByPlayer(player.userId)) {
      clubRequest(() => actClub(player.userId, payload?.type, payload?.amount, payload?.requestId));
      return;
    }
    // L'ordine di precedenza conta: un registro può avere un
    // tavolo ancora vivo in attesa di rientro, e servirlo adesso
    // vorrebbe dire muovere il tavolo sbagliato.
    const twister = getTwisterByPlayer(player.userId);
    if (twister) {
      twister.handleHumanAction(payload?.type, payload?.amount);
      return;
    }

    const room = getRoomByPlayer(player.userId);
    if (!room) {
      socket.emit(ServerEvent.Error, { message: 'Nessun tavolo attivo.' });
      return;
    }
    room.handleHumanAction(payload?.type, payload?.amount);
  });

  socket.on(ClientEvent.NextHand, () => {
    // Nel Twister la mano successiva parte da sola: la richiesta si
    // ignora invece di dare errore, così un client che manda il
    // vecchio evento non mostra un allarme inutile.
    if (getTwisterByPlayer(player.userId)) return;

    const room = getRoomByPlayer(player.userId);
    if (!room) {
      socket.emit(ServerEvent.Error, { message: 'Nessun tavolo attivo.' });
      return;
    }
    room.startNextHand();
  });

  socket.on(ClientEvent.LeaveTable, async () => {
    // Il Twister si congeda solo quando è liquidato: prima, uscire
    // significherebbe un buy-in speso senza piazzamento.
    if (getTwisterByPlayer(player.userId)) {
      if (!dismissTwister(player.userId)) {
        socket.emit(ServerEvent.Error, {
          message:
            'Il Twister si lascia solo alla fine: il buy-in è già ' +
            'iscritto e il premio dipende dal piazzamento.',
        });
        return;
      }
      socket.emit(ServerEvent.TableClosed, { reason: 'Twister concluso.' });
      return;
    }

    const room = getRoomByPlayer(player.userId);

    if (room && !room.canLeave()) {
      socket.emit(ServerEvent.Error, {
        message:
          'Non puoi lasciare il tavolo durante una mano. Passa la mano o aspetta che finisca.',
      });
      return;
    }

    if (!room) {
      socket.emit(ServerEvent.Error, { message: 'Nessun posto attivo da lasciare.' });
      return;
    }
    const returned = await closeRoom(player.userId);

    socket.emit(ServerEvent.TableClosed, {
      daVerificare: returned === null,
      reason:
        returned === null
          ? 'Tavolo chiuso. Riaccredito da verificare nei movimenti del wallet.'
          : `Hai lasciato il tavolo con ${returned.toLocaleString('it-IT')} Z-Coins.`,
    });
  });

  socket.on(ClientEvent.ClaimRestartFund, async () => {
    try {
      const granted = await seatGate.run(player.userId, () => {
        if (lounge?.sala.ha(player.userId)) throw new WalletError('Lascia prima il tavolo della Lounge.');
        // Le Z-Coins puntate in Zeta Royale non sono perse finché il giro è aperto.
        if (royale.impegnato(player.userId))
          throw new WalletError('Hai puntate aperte in Zeta Royale. Il fondo si può chiedere quando si chiudono.');
        return claimRestartFund(player.userId);
      });

      socket.emit(ServerEvent.RestartFund, {
        granted,
        message:
          granted > 0
            ? `Fondo di ripartenza: ${granted.toLocaleString('it-IT')} ` +
              `Z-Coins accreditati. Lascia il tavolo e rientra per ` +
              `giocarli.`
            : `Fondo non disponibile adesso: si riceve una volta ` +
              `ogni 4 ore, con il saldo sotto la soglia e solo se ` +
              `non sei seduto a un tavolo.`,
      });

      console.log(`Fondo di ripartenza per ${label}: ${granted}`);
    } catch (error) {
      // Un fallimento qui non è mai colpa del giocatore: o il
      // servizio non risponde, o la richiesta è malformata.
      const message =
        error instanceof WalletError
          ? error.message
          : 'Impossibile richiedere il fondo adesso.';

      console.error(`Fondo di ripartenza fallito per ${label}:`, error);
      socket.emit(ServerEvent.Error, { message });
    }
  });

  socket.on('client:watch-club', async (payload: { clubId?: unknown }) => {
    const clubId = payload?.clubId;
    if (typeof clubId !== 'string' || !/^[0-9a-f-]{36}$/i.test(clubId)) return;
    try {
      await authorizeClubMember(player.userId, clubId);
      if (!socket.connected) return;
      for (const room of [...socket.rooms]) if (room.startsWith('club:') && room !== 'club:' + clubId) {
        await socket.leave(room);
        io.to(room).emit('server:club-tables-changed');
      }
      const nuovo = !socket.rooms.has('club:' + clubId);
      await socket.join('club:' + clubId);
      socket.emit('server:club-tables', clubTableSummaries(clubId));
      if (nuovo) socket.to('club:' + clubId).emit('server:club-tables-changed');
    } catch {
      socket.emit(ServerEvent.Error, { message: 'Accesso club non autorizzato.', codice: 'CLUB_NON_AUTORIZZATO' });
    }
  });
  // Chi lascia la pagina del club non risulta più presente.
  socket.on('disconnecting', () => {
    for (const room of socket.rooms) if (room.startsWith('club:')) socket.to(room).emit('server:club-tables-changed');
  });

  /* ── Tavoli privati ────────────────────────────────────── */

  // Nessuna lettura del portafoglio: conta soltanto un posto occupato altrove.
  const altroPosto = () => !!getRoomByPlayer(player.userId) || !!getTwisterByPlayer(player.userId) ||
    !!lounge?.sala.ha(player.userId) || tournaments.hasPlayer(player.userId) || mtt.hasPlayer(player.userId);

  socket.on(ClientEvent.CreatePrivateTable, async (payload: CreatePrivateTablePayload) => {
    try {
      if (altroPosto()) throw new ErroreAmici('GIA_SEDUTO');
      const code = await enterNonTournament(player.userId, () => createPrivateTable(
        socket.id,
        player.userId,
        player.username ?? 'Giocatore',
        payload,
        // La sala della Lounge è di tutti. Un'arena solo se chi ospita l'ha sbloccata.
        async arena => {
          if (arena === SALA_LOUNGE) return;
          const esito = esitoArena(arena, await diritti());
          if (esito !== 'aperta')
            throw new ErroreAmici(esito === 'ARENA_NON_VERIFICABILE' ? esito : 'ARENA_BLOCCATA', messaggioArena(arena, esito));
        },
      ));

      // Solo a chi ospita: è lui che deve condividerlo.
      socket.emit(ServerEvent.PrivateTableCreated, { code });
      console.log(`${label} ha aperto il tavolo del club ${code}`);
    } catch (error) {
      if (!(error instanceof ErroreAmici)) console.error(`Apertura tavolo del club fallita per ${label}:`, error);
      const noto = error instanceof ErroreAmici || error instanceof WalletError;
      socket.emit(ServerEvent.Error, {
        message: noto ? (error as Error).message : 'Impossibile aprire il tavolo adesso.',
        codice: codiceDi(error) ?? 'APERTURA_NON_RIUSCITA',
      });
    }
  });

  socket.on(ClientEvent.JoinPrivateTable, async (payload: JoinPrivateTablePayload) => {
    try {
      if (altroPosto()) throw new ErroreAmici('GIA_SEDUTO');
      await enterNonTournament(player.userId, () => joinPrivateTable(
        socket.id,
        payload?.code,
        player.userId,
        player.username ?? 'Giocatore',
      ));
      console.log(`${label} è entrato nel tavolo del club`);
    } catch (error) {
      // Codice sbagliato e tavolo pieno sono risposte legittime,
      // non guasti: il messaggio va mostrato così com'è.
      const noto = error instanceof ErroreAmici || error instanceof WalletError;
      socket.emit(ServerEvent.Error, {
        message: noto ? (error as Error).message : 'Impossibile entrare nel tavolo.',
        codice: codiceDi(error) ?? 'INGRESSO_NON_RIUSCITO',
      });
    }
  });

  socket.on(ClientEvent.StartPrivateTable, (reply?: unknown) => {
    clubRequest(async () => {
      if (!await startClub(player.userId)) throw new ErroreAmici('TAVOLO_NON_DISPONIBILE');
    }, typeof reply === 'function' ? reply as never : undefined);
  });

  // A mano aperta l'uscita resta prenotata: `pending` lo dice al client.
  socket.on(ClientEvent.LeavePrivateTable, (reply?: (result: { ok: boolean; pending?: boolean; error?: string; codice?: string }) => void) => {
    const rispondi = typeof reply === 'function' ? reply : undefined;
    void leaveClub(player.userId).then(esito => {
      if (!esito) socket.emit(ServerEvent.TableClosed, { reason: 'Nessun tavolo attivo.', codice: 'USCITA' });
      rispondi?.({ ok: true, pending: esito === 'prenotata' });
    }).catch((error: unknown) => {
      const message = (error as Error).message, codice = codiceDi(error);
      if (rispondi) rispondi({ ok: false, error: message, codice });
      else socket.emit(ServerEvent.Error, { message, codice });
    });
  });

  socket.on(ClientEvent.RechargePlayer, (payload: RechargePlayerPayload, reply?: unknown) => {
    clubRequest(async () => {
      const club = clubRoomByPlayer(player.userId);
      if (!club) throw new ErroreAmici('TAVOLO_NON_DISPONIBILE');
      return reloadClub(player.userId, club.code, String(payload?.playerId ?? ''), payload?.stack, payload?.requestId);
    }, typeof reply === 'function' ? reply as never : undefined);
  });

  socket.on('disconnect', (reason) => {
    tournaments.disconnect(socket.id);
    bachecaPubblica.lascia(socket.id);
    // Nessun riaccredito qui: il tavolo cash resta in attesa, e
    // solo se il giocatore non torna verrà chiuso dal timer di
    // abbandono. Nel Twister non stacca niente: la partita
    // continua e il timer di turno folda per l'assente.
    // Le tre chiamate non si escludono: una sola trova qualcosa da
    // fare, le altre escono subito.
    detachSocket(player.userId, socket.id);
    detachTwisterSocket(player.userId, socket.id);
    detachPrivateSocket(player.userId, socket.id);
    console.log(`Socket chiuso: ${player.userId} (${reason}) — tavolo in attesa`);
  });
});
// Prima di accettare socket: fiche rimaste fuori dal wallet dopo un
// crash. Attesa e non lanciata in parallelo, altrimenti una sessione
// aperta in questi millisecondi verrebbe annullata a tavolo vivo.
await lounge?.avvia();
const orfane = await reconcileOrphanSessions();
await recoverClubRooms();
await mtt.refresh();
console.log(
  orfane > 0
    ? `Riconciliazione: ${orfane} sessioni annullate e rimborsate.`
    : 'Riconciliazione: nessuna sessione orfana.',
);

httpServer.listen({ port: env.PORT, host: process.env.PZ_MATCH_HOST || undefined }, () => {
  console.log(
    `Match Server in ascolto sulla porta ${env.PORT} — motore: ${engineExports} export`,
  );
  // Dopo l'apertura e senza attese: se il ponte di Zeta Royale non risponde,
  // il poker resta aperto e questi giochi restano chiusi.
  void royale.avvia();
});

/**
 * Rete di sicurezza del processo.
 *
 * Un'eccezione sfuggita non deve far sparire il server senza
 * lasciare traccia: qui viene registrata prima che Railway riavvii
 * il container, così nei log resta il motivo.
 */
process.on('uncaughtException', (error) => {
  console.error('Eccezione non gestita:', error);
});

process.on('unhandledRejection', (reason) => {
  console.error('Promise rifiutata senza gestore:', reason);
});

/**
 * Spegnimento ordinato.
 *
 * Railway invia SIGTERM prima di sostituire il container a ogni
 * deploy. Senza questo blocco le stanze morirebbero con il
 * processo, lasciando sessioni aperte nel database e fiche fuori
 * dal wallet di chi stava giocando.
 *
 * I Twister in corso vengono ANNULLATI, non chiusi: buy-in
 * rimborsato e quota restituita al bankroll. Le fiche da torneo
 * non valgono fuori dal tavolo e una partita interrotta non ha
 * piazzamento.
 *
 * I tavoli privati non hanno fiche da restituire, ma vanno chiusi
 * lo stesso: una riga rimasta aperta continuerebbe a comparire
 * nell'elenco di un tavolo che non esiste più.
 *
 * Non copre i crash: per quelli servirà una riconciliazione
 * all'avvio che chiuda le sessioni rimaste aperte.
 */
let shuttingDown = false;

async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;

  console.log(
    `${signal} ricevuto: ${activeRoomCount()} tavoli, ` +
      `${activeTwisterCount()} Twister e ` +
      `${privateTableCount()} tavoli privati da chiudere…`,
  );

  // Le chiamate di rete partono subito: con una finestra di
  // grazia stretta, disconnettere prima i client sarebbe
  // tempo rubato al rientro delle fiche.
  const startedAt = Date.now();

  try {
    await seatGate.ferma();
    await Promise.allSettled([
      closeAllRooms(),
      closeAllTwisterRooms(),
      closeAllPrivateTables(),
      closeAllTournaments(),
      lounge?.ferma(),
      royale.ferma(),
    ]);
    console.log(`Tavoli chiusi in ${Date.now() - startedAt} ms.`);
  } catch (error) {
    console.error('Chiusura tavoli fallita durante lo spegnimento:', error);
  }

  io.close();

  httpServer.close(() => process.exit(0));

  // Se qualcosa resta appeso, il riavvio non deve bloccarsi.
  setTimeout(() => process.exit(0), 10_000).unref();
}

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));

