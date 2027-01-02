/**
 * Poker Zeta — Tavoli di Amici
 *
 * Tutti i tavoli privati passano di qui e appartengono a un club. Il
 * motore è PrivateRoom, i conti stanno in un checkpoint versionato e
 * ogni operazione si salva prima di essere confermata. Con il registro
 * spento cambia soltanto il deposito (club-memoria.ts): limiti,
 * richieste uniche e permessi restano gli stessi.
 *
 * NIENTE WALLET. Le fiches le assegna chi gestisce il club e finiscono
 * con il tavolo. Qui non si apre nessuna table_session.
 */
import { randomUUID } from 'node:crypto';
import { PrivateRoom } from './private-room.js';
import type { ActionType } from '../engine/index.js';
import type { TableView } from './protocol.js';
import { ServerEvent } from './protocol.js';
import { clubStore, ClubStoreError } from '../wallet/club-session.js';
import { progressi, type FattoMissione } from '../journey/progress.js';
import { chipUnits, assertClubConservation, openClubSeat, reloadClubSeat,
  closeClubSeat, ClubGate, type ClubCheckpoint, type ClubOperation } from './club-ledger.js';
import { accredito, ErroreAmici, leggiTavolo, LIVELLI, messaggi, REGOLE_PRECEDENTI, uuid,
  type CodiceAmici, type RegoleTavolo, type RichiestaTavolo } from './amici.js';
import { clubMemoria } from './club-memoria.js';

export const clubPhase3Enabled = process.env.CLUB_PHASE3_ENABLED === 'true';
export const clubEffects = { fatto: (f: FattoMissione) => progressi.fatto(f) };
/** Dopo questo tempo senza nessuno collegato il tavolo si chiude e libera chi ospita. */
const VUOTO_MS = 30 * 60_000;
/** Un'autorizzazione appena letta vale per le azioni di una mano, non per accrediti o gestione. */
const MEMBRO_MS = 20_000;

/** Confine minimo del trasporto: il motore contabile non dipende da Socket.IO. */
export interface ClubTransport {
  to(id: string): { emit(event: string, data?: unknown): unknown };
  sockets: { sockets: { get(id: string): { disconnect(close?: boolean): unknown } | undefined } };
}
export type ClubCreateRequest = RichiestaTavolo;
type Ricarica = { attore: string; units: number; requestId: string };
type Entry = { state: ClubCheckpoint; regole: RegoleTavolo; room: PrivateRoom; gate: ClubGate; baseRake: number;
  closing: boolean; blocked: boolean; pendingMissions: FattoMissione[];
  /** Operazioni già salvate da questo processo. Dopo un recupero decide il deposito. */
  viste: Map<string, string>; recuperato: boolean;
  uscite: Map<string, string | undefined>; ricariche: Map<string, Ricarica>;
  vuoto: ReturnType<typeof setTimeout> | null };
const tables = new Map<string, Entry>();
const players = new Map<string, string>();
const sockets = new Map<string, string>();
const membri = new Map<string, number>();
let io: ClubTransport;
let deposito: typeof clubStore = clubPhase3Enabled ? clubStore : clubMemoria;
export function configureClubRooms(server: ClubTransport, scelto: typeof clubStore = clubPhase3Enabled ? clubStore : clubMemoria) {
  io = server;
  deposito = scelto;
}
function emit(userId: string, event: string, data: unknown) {
  const socket = sockets.get(userId);
  if (socket) io?.to(socket).emit(event, data);
}
const avvisa = (userId: string, code: CodiceAmici) =>
  emit(userId, ServerEvent.Error, { message: messaggi[code], codice: code });
function bind(userId: string, socketId: string) {
  const previous = sockets.get(userId);
  sockets.set(userId, socketId);
  if (previous && previous !== socketId) io?.sockets.sockets.get(previous)?.disconnect(true);
}

/** La rete esprime fiches; solo questo adattatore divide gli interi del motore. */
export function chipView(view: TableView): TableView {
  const n = (value: number) => value / 100;
  const bui = <T extends { smallBlind: number; bigBlind: number }>(b: T): T =>
    ({ ...b, smallBlind: n(b.smallBlind), bigBlind: n(b.bigBlind) });
  const t = view.privateTable;
  return { ...view, pot: n(view.pot), currentBet: n(view.currentBet),
    players: view.players.map(p => ({ ...p, stack: n(p.stack), committedThisStreet: n(p.committedThisStreet) })),
    payouts: view.payouts.map(p => ({ ...p, amount: n(p.amount) })),
    ...(view.settledPots && { settledPots: view.settledPots.map(p => ({ ...p, amount: n(p.amount) })) }),
    blinds: { smallBlind: n(view.blinds.smallBlind), bigBlind: n(view.blinds.bigBlind), ante: 0 },
    availableActions: view.availableActions.map(a => ({ ...a,
      ...(a.minAmount === undefined ? {} : { minAmount: n(a.minAmount) }),
      ...(a.maxAmount === undefined ? {} : { maxAmount: n(a.maxAmount) }) })),
    log: view.log.map(l => l.amount === undefined ? l : { ...l, amount: n(l.amount) }),
    privateRakeTotal: view.privateRakeTotal == null ? null : n(view.privateRakeTotal),
    privateTable: t ? { ...t, startingStack: n(t.startingStack), clubPhase3: true,
      ...(t.raise ? { raise: { every: t.raise.every, last: bui(t.raise.last),
        next: t.raise.next && bui(t.raise.next) } } : {}) } : undefined };
}

function entryFor(userId: string) { const code = players.get(userId); return code ? tables.get(code) : undefined; }
const perCodice = (code: unknown) => tables.get(String(code ?? '').trim().toUpperCase());
export function clubRoomByPlayer(userId: string) { return entryFor(userId)?.room; }
export function clubRoomByCode(code: string) { return perCodice(code)?.room; }
export function clubRoomCount() { return tables.size; }
export function clubPlayerCount() { return players.size; }

/** Elenco per chi guarda il club. Importi degli altri solo a chi lo gestisce. */
export function clubSummaries(clubId: string, chi?: { id: string; gestore: boolean }) {
  return [...tables.values()].filter(t => t.state.clubId === clubId && !t.closing).map(t => {
    const seduti = t.room.riepilogo();
    const stack = new Map(t.room.accountingStacks().map(s => [s.playerId, s.stack / 100]));
    const bui = t.room.bui();
    return {
      code: t.state.code, tableName: t.state.tableName, maxSeats: t.state.maxSeats,
      occupied: seduti.length, connected: t.room.giocatoriConnessi(),
      smallBlind: bui.attuali.smallBlind / 100, bigBlind: bui.attuali.bigBlind / 100,
      hostId: t.state.hostId, arena: t.regole.arena, rakePercent: t.state.rakePercent,
      fase: t.room.inLobby() ? 'lobby' as const : 'playing' as const,
      turnSeconds: t.regole.turnSeconds, raiseEvery: t.regole.raiseEvery,
      minStack: t.regole.minUnits / 100, maxStack: t.regole.maxUnits / 100,
      ...(chi ? {
        giocatori: seduti.map(s => ({ userId: s.playerId, nome: s.name, collegato: s.collegato,
          ...(chi.gestore || s.playerId === chi.id ? { stack: stack.get(s.playerId) } : {}) })),
        accredito: t.state.allocations[chi.id] === undefined ? null : t.state.allocations[chi.id]! / 100,
        ...(chi.gestore ? {
          accrediti: Object.fromEntries(Object.entries(t.state.allocations).map(([id, n]) => [id, n / 100])),
          ricariche: Object.fromEntries([...t.ricariche].map(([id, r]) => [id, r.units / 100])),
        } : {}),
      } : {}),
    };
  });
}
function publish(entry: Entry) {
  io?.to('club:' + entry.state.clubId).emit('server:club-tables-changed');
}
function syncBalances(entry: Entry) {
  for (const p of entry.room.accountingStacks()) {
    const seat = entry.state.seats.find(s => s.userId === p.playerId && s.closedAt === null);
    if (seat) seat.currentUnits = p.stack;
  }
  entry.state.rakeUnits = entry.baseRake + entry.room.rakeTotal();
  entry.state.inHand = entry.room.handInProgress();
  if (entry.state.regole) entry.state.hands = entry.room.maniConcluse();
  assertClubConservation(entry.state);
}

async function autorizza(userId: string, clubId: string, manager = false) {
  if (!await deposito.authorize(userId, clubId, manager))
    throw new ErroreAmici(manager ? 'GESTORE_RICHIESTO' : 'CLUB_NON_AUTORIZZATO');
}
async function autorizzaAzione(userId: string, clubId: string) {
  const chiave = clubId + '/' + userId, ora = Date.now();
  if ((membri.get(chiave) ?? 0) > ora) return;
  await autorizza(userId, clubId);
  if (membri.size > 2000) membri.clear();
  membri.set(chiave, ora + MEMBRO_MS);
}

// Una risposta persa viene ritentata con gli stessi identificativo e contenuto.
// Durante l'incertezza il tavolo resta fermo: niente nuove fiches o conferme.
async function persist(entry: Entry, operation: ClubOperation): Promise<void> {
  const version = entry.state.version;
  let attempts = 0;
  for (;;) {
    try {
      const next = await deposito.commit(entry.state, operation);
      if (next !== version + 1) throw new ClubStoreError('Versione contabile non coerente.', 409);
      entry.state.version = next;
      return;
    } catch (error) {
      if (error instanceof ClubStoreError && !error.transient) {
        entry.blocked = true;
        for (const id of entry.room.playerIds()) avvisa(id, 'TAVOLO_SOSPESO');
        throw error;
      }
      if (attempts++ === 0) for (const id of entry.room.playerIds()) avvisa(id, 'SALVATAGGIO_IN_CORSO');
      console.error('Commit Club in attesa:', operation.id, (error as Error).message);
      await new Promise<void>(resolve => { setTimeout(resolve, 5000); });
    }
  }
}

const firma = (o: ClubOperation) => JSON.stringify(Object.entries(o).filter(([, v]) => v !== undefined).sort());
function run(entry: Entry, operation: ClubOperation, mutate: () => void): Promise<boolean> {
  return entry.gate.run(async () => {
    if (entry.blocked) throw new ErroreAmici('TAVOLO_SOSPESO');
    const vista = entry.viste.get(operation.id);
    if (vista !== undefined) {
      if (vista !== firma(operation)) throw new ErroreAmici('RICHIESTA_RIUSATA');
      return true;
    }
    if (entry.state.closed || entry.closing && operation.kind !== 'close') throw new ErroreAmici('TAVOLO_IN_CHIUSURA');
    if (entry.recuperato && await deposito.receipt(entry.state.code, operation)) return true;
    const before = structuredClone(entry.state);
    entry.room.holdCheckpoint();
    try {
      mutate();
    } catch (error) {
      entry.state = before;
      entry.room.resumeCheckpoint();
      throw error;
    }
    try { syncBalances(entry); } catch (error) { entry.blocked = true; throw error; }
    await persist(entry, operation);
    entry.viste.set(operation.id, firma(operation));
    for (const f of entry.pendingMissions.splice(0)) void clubEffects.fatto(f);
    entry.room.resumeCheckpoint();
    if (operation.kind !== 'action' || before.inHand !== entry.state.inHand) publish(entry);
    if (!entry.state.inHand && (entry.uscite.size || entry.ricariche.size)) void fineMano(entry);
    return true;
  });
}

/** Uscite e ricariche chieste a mano aperta: si applicano appena si chiude. */
async function fineMano(entry: Entry): Promise<void> {
  const ricariche = [...entry.ricariche], uscite = [...entry.uscite];
  entry.ricariche.clear();
  entry.uscite.clear();
  for (const [target, r] of ricariche) if (!uscite.some(([id]) => id === target))
    try { await applicaRicarica(entry, r.attore, target, r.units, r.requestId); } catch (error) {
      if (error instanceof ErroreAmici) avvisa(r.attore, error.code);
      console.error('Ricarica di fine mano:', (error as Error).message);
    }
  for (const [id, by] of uscite)
    try { await alza(entry, id, by); } catch (error) { console.error('Uscita di fine mano:', (error as Error).message); }
}

function attach(state: ClubCheckpoint, recuperato: boolean): Entry {
  let entry!: Entry;
  const regole = state.regole ?? REGOLE_PRECEDENTI;
  const inizio = LIVELLI.findIndex(l => l.smallBlind === state.smallBlind && l.bigBlind === state.bigBlind);
  const room = new PrivateRoom({
    code: state.code, hostId: state.hostId, buyIn: 1000, maxSeats: state.maxSeats,
    startingStack: state.seats.find(s => s.userId === state.hostId && s.closedAt === null)?.initialUnits ?? 0,
    rakePercent: state.rakePercent, manualStart: true,
    clubBlinds: { smallBlind: state.smallBlind, bigBlind: state.bigBlind, ante: 0 },
    tempi: { turno: regole.turnSeconds, riserva: regole.reserveSeconds, ripristino: regole.reserveEvery },
    // Un tavolo precedente con bui fuori dalla scala li conserva, fissi.
    progressione: inizio < 0
      ? { livelli: [{ smallBlind: state.smallBlind, bigBlind: state.bigBlind }], inizio: 0, ogni: 0 }
      : { livelli: LIVELLI, inizio, ogni: regole.raiseEvery },
    mani: state.hands ?? 0,
    sendState: (id, view) => emit(id, ServerEvent.TableState, chipView({ ...view,
      privateTable: view.privateTable && { ...view.privateTable, clubId: state.clubId, tableName: state.tableName,
        arena: regole.arena, stackRange: { min: regole.minUnits / 100, max: regole.maxUnits / 100 } },
      privateRakeTotal: view.privateRakeTotal == null ? null : entry.baseRake + view.privateRakeTotal })),
    sendError: (id, message, codice) => emit(id, ServerEvent.Error, { message, codice }),
    // Tavolo, mano e giocatore: dopo un recupero la stessa mano ha lo stesso nome.
    onHandComplete: (id, { mano }) => entry.pendingMissions.push({
      eventId: `${state.requestId}:${mano}:${id}`, userId: id, metric: 'private_hands_played' }),
    dispatch: mutate => { void run(entry, { id: randomUUID(), kind: 'hand', actor: state.hostId }, mutate)
      .catch(error => console.error('Timer Club:', error)); },
  });
  entry = { state: structuredClone(state), regole, room, gate: new ClubGate(), baseRake: state.rakeUnits,
    closing: false, blocked: false, pendingMissions: [], viste: new Map(), recuperato,
    uscite: new Map(), ricariche: new Map(), vuoto: null };
  room.holdCheckpoint();
  for (const s of state.seats.filter(s => s.closedAt === null)) {
    room.siediti(s.userId, s.name, s.currentUnits);
    room.disconnetti(s.userId);
    players.set(s.userId, state.code);
  }
  tables.set(state.code, entry);
  room.resumeCheckpoint();
  controllaVuoto(entry);
  return entry;
}

function controllaVuoto(entry: Entry) {
  if (entry.room.giocatoriConnessi() > 0) {
    if (entry.vuoto) clearTimeout(entry.vuoto);
    entry.vuoto = null;
    return;
  }
  if (entry.vuoto) return;
  entry.vuoto = setTimeout(() => {
    entry.vuoto = null;
    if (tables.get(entry.state.code) !== entry || entry.blocked || entry.room.giocatoriConnessi() > 0) return;
    void finishClose(entry, entry.state.hostId).catch(error => {
      console.error('Chiusura del tavolo vuoto:', (error as Error).message);
      controllaVuoto(entry);
    });
  }, VUOTO_MS);
  entry.vuoto.unref?.();
}

export async function recoverClubRooms(): Promise<void> {
  // Se il recupero fallisce il server NON accetta socket con conti incompleti.
  for (const state of await deposito.recover()) {
    assertClubConservation(state);
    const entry = attach(state, true);
    if (state.inHand) await run(entry, { id: randomUUID(), kind: 'hand', actor: state.hostId }, () => {});
  }
}

export async function createClubRoom(socketId: string, hostId: string, name: string, request: ClubCreateRequest,
  verificaArena?: (arena: string) => Promise<void>) {
  const r = leggiTavolo(request, hostId);
  const seduto = entryFor(hostId);
  if (seduto && seduto.state.requestId !== r.requestId) throw new ErroreAmici('GIA_SEDUTO');
  const aperto = [...tables.values()].find(t => t.state.hostId === hostId);
  if (aperto && aperto.state.requestId !== r.requestId) throw new ErroreAmici('TAVOLO_GIA_APERTO');
  // Il diritto sull'arena è di chi ospita e si rilegge a ogni creazione, anche da modello.
  if (!aperto) await verificaArena?.(r.regole.arena);
  const state: ClubCheckpoint = { code: '', requestId: r.requestId, clubId: r.clubId, hostId, tableName: r.tableName,
    maxSeats: r.maxSeats, rakePercent: r.rakePercent, smallBlind: r.smallBlind, bigBlind: r.bigBlind,
    allocations: r.allocations, seats: [], rakeUnits: 0, version: 0, closed: false, inHand: false,
    regole: r.regole, hands: 0 };
  // Il deposito consuma atomicamente l'autorizzazione dell'host alla creazione.
  openClubSeat(state, hostId, name, false);
  const saved = await deposito.create(state, r.requestId);
  const existing = tables.get(saved.code);
  const entry = existing ?? attach(saved, saved.version > 0);
  if (!existing && saved.version === 0) void clubEffects.fatto({
    eventId: `${saved.requestId}:aperto`, userId: hostId, metric: 'private_table_created' });
  bind(hostId, socketId);
  entry.room.siediti(hostId, name, 0);
  controllaVuoto(entry);
  publish(entry);
  return saved.code;
}
export async function joinClubRoom(socketId: string, code: string, userId: string, name: string): Promise<PrivateRoom> {
  const entry = perCodice(code);
  if (!entry || entry.closing) throw new ErroreAmici('TAVOLO_NON_DISPONIBILE');
  if (entryFor(userId) && entryFor(userId) !== entry) throw new ErroreAmici('GIA_SEDUTO');
  await autorizza(userId, entry.state.clubId);
  if (!entry.room.eSeduto(userId)) await run(entry, { id: randomUUID(), kind: 'join', actor: userId, target: userId }, () => {
    if (!entry.room.haPosto()) throw new ErroreAmici('POSTI_ESAURITI');
    if (!Object.hasOwn(entry.state.allocations, userId)) throw new ErroreAmici('ACCREDITO_ASSENTE');
    const seat = openClubSeat(entry.state, userId, name);
    if (!entry.room.siediti(userId, name, seat.currentUnits)) throw new ErroreAmici('POSTI_ESAURITI');
    players.set(userId, entry.state.code);
  });
  bind(userId, socketId);
  // Un rientro annulla l'uscita prenotata, mai quella decisa da chi gestisce.
  if (entry.uscite.has(userId) && entry.uscite.get(userId) === undefined) {
    entry.uscite.delete(userId);
    entry.room.prenotaUscita(userId, false);
  }
  entry.room.siediti(userId, name, 0);
  controllaVuoto(entry);
  publish(entry);
  return entry.room;
}
export function detachClubSocket(userId: string, socketId: string) {
  if (sockets.get(userId) !== socketId) return;
  sockets.delete(userId);
  const entry = entryFor(userId);
  if (!entry) return;
  entry.room.disconnetti(userId);
  controllaVuoto(entry);
  publish(entry);
}
export async function actClub(userId: string, type: ActionType, amount?: unknown, requestId?: string): Promise<boolean> {
  const entry = entryFor(userId);
  if (!entry) return false;
  const units = amount === undefined || amount === null ? undefined : chipUnits(amount, true);
  await autorizzaAzione(userId, entry.state.clubId);
  await run(entry, { id: uuid(requestId) ? requestId : randomUUID(), kind: 'action', actor: userId,
    actionType: type, ...(units === undefined ? {} : { amountUnits: units }) }, () => entry.room.azione(userId, type, units));
  return true;
}
export async function startClub(userId: string): Promise<boolean> {
  const entry = entryFor(userId);
  if (!entry) return false;
  await autorizza(userId, entry.state.clubId, true);
  // Dopo la prima mano il tavolo prosegue da solo: un secondo avvio non cambia nulla.
  if (!entry.room.inLobby()) return true;
  if (entry.room.giocatoriConnessi() < 2) throw new ErroreAmici('SERVONO_DUE');
  await run(entry, { id: randomUUID(), kind: 'start', actor: userId }, () => {
    if (!entry.room.avviaDaHost(entry.state.hostId)) throw new ErroreAmici('AVVIO_NON_DISPONIBILE');
  });
  return true;
}
function applicaRicarica(entry: Entry, actor: string, target: string, units: number, requestId: string) {
  return run(entry, { id: requestId, kind: 'reload', actor, target, amountUnits: units }, () => {
    if (entry.room.handInProgress()) throw new ErroreAmici('MANO_IN_CORSO');
    const stack = entry.room.accountingStacks().find(s => s.playerId === target)?.stack;
    if (stack === undefined) throw new ErroreAmici('GIOCATORE_NON_SEDUTO');
    // Le vincite possono superare il tetto, una ricarica no.
    if (stack + units > entry.regole.maxUnits) throw new ErroreAmici('RICARICA_OLTRE_IL_TETTO');
    reloadClubSeat(entry.state, target, units);
    if (!entry.room.addAuthorizedChips(target, units)) throw new ErroreAmici('GIOCATORE_NON_SEDUTO');
  });
}
/** A mano aperta la ricarica resta prenotata: nessuno stack cambia durante il gioco. */
export async function reloadClub(actor: string, code: string, target: string, amount: unknown, requestId: unknown):
  Promise<{ stato: 'applicata' | 'prenotata' }> {
  const entry = perCodice(code);
  if (!entry) throw new ErroreAmici('TAVOLO_NON_DISPONIBILE');
  if (!uuid(requestId) || !uuid(target)) throw new ErroreAmici('RICHIESTA_NON_VALIDA');
  const units = accredito(amount, entry.regole);
  await autorizza(actor, entry.state.clubId, true);
  if (!entry.room.eSeduto(target)) throw new ErroreAmici('GIOCATORE_NON_SEDUTO');
  if (entry.room.handInProgress() && !entry.viste.has(requestId)) {
    entry.ricariche.set(target, { attore: actor, units, requestId });
    publish(entry);
    return { stato: 'prenotata' };
  }
  await applicaRicarica(entry, actor, target, units, requestId);
  return { stato: 'applicata' };
}
export async function assignClub(actor: string, code: string, target: string, amount: unknown, requestId: unknown) {
  const entry = perCodice(code);
  if (!entry) throw new ErroreAmici('TAVOLO_NON_DISPONIBILE');
  if (!uuid(requestId) || !uuid(target)) throw new ErroreAmici('RICHIESTA_NON_VALIDA');
  const units = accredito(amount, entry.regole);
  await autorizza(actor, entry.state.clubId, true);
  await autorizza(target, entry.state.clubId);
  return run(entry, { id: requestId, kind: 'assign', actor, target, amountUnits: units }, () => {
    if (entry.room.eSeduto(target)) throw new ErroreAmici('GIOCATORE_GIA_SEDUTO');
    if (!entry.room.haPosto()) throw new ErroreAmici('POSTI_ESAURITI');
    entry.state.allocations[target] = units;
  });
}
export async function currentClubStacks(actor: string, code: string) {
  const entry = perCodice(code);
  if (!entry) throw new ErroreAmici('TAVOLO_NON_DISPONIBILE');
  await autorizza(actor, entry.state.clubId);
  const manager = await deposito.authorize(actor, entry.state.clubId, true);
  if (entry.room.checkpointPending()) throw new ErroreAmici('SALVATAGGIO_IN_CORSO');
  return { code: entry.state.code, seats: entry.room.liveStacks().filter(s => manager || s.userId === actor),
    observedAt: new Date().toISOString() };
}
async function alza(entry: Entry, userId: string, by?: string) {
  await run(entry, { id: randomUUID(), kind: 'leave', actor: userId, target: userId, ...(by ? { by } : {}) }, () => {
    if (entry.room.handInProgress()) throw new ErroreAmici('MANO_IN_CORSO');
    syncBalances(entry);
    closeClubSeat(entry.state, userId);
    if (!entry.room.alzati(userId)) throw new ErroreAmici('GIOCATORE_NON_SEDUTO');
    if (entry.room.giocatoriSeduti() === 0) entry.state.closed = true;
  });
  emit(userId, ServerEvent.TableClosed, by
    ? { reason: 'Chi gestisce il tavolo ha chiuso il tuo posto. Stack finale registrato.', codice: 'ALZATO_DAL_GESTORE' }
    : { reason: 'Stack finale registrato automaticamente.', codice: 'USCITA' });
  players.delete(userId);
  sockets.delete(userId);
  if (entry.state.closed) {
    tables.delete(entry.state.code);
    if (entry.vuoto) clearTimeout(entry.vuoto);
  } else controllaVuoto(entry);
  publish(entry);
}
/** Chi esce a mano aperta conserva la mano: il posto si libera alla fine. */
export async function leaveClub(userId: string): Promise<'uscito' | 'prenotata' | false> {
  const entry = entryFor(userId);
  if (!entry) return false;
  if (entry.room.handInProgress()) {
    if (!entry.uscite.has(userId)) entry.uscite.set(userId, undefined);
    entry.room.prenotaUscita(userId);
    return 'prenotata';
  }
  await alza(entry, userId);
  return 'uscito';
}
export async function removeFromClub(actor: string, code: string, target: string): Promise<'uscito' | 'prenotata'> {
  const entry = perCodice(code);
  if (!entry) throw new ErroreAmici('TAVOLO_NON_DISPONIBILE');
  await autorizza(actor, entry.state.clubId, true);
  if (target === entry.state.hostId) throw new ErroreAmici('HOST_NON_ALZABILE');
  if (!entry.room.eSeduto(target)) throw new ErroreAmici('GIOCATORE_NON_SEDUTO');
  if (entry.room.handInProgress()) {
    entry.uscite.set(target, actor);
    entry.room.prenotaUscita(target);
    return 'prenotata';
  }
  await alza(entry, target, actor);
  return 'uscito';
}
export async function closeClub(actor: string, code: string): Promise<boolean> {
  const entry = perCodice(code);
  if (!entry) return true;
  await autorizza(actor, entry.state.clubId, true);
  if (entry.room.handInProgress()) throw new ErroreAmici('MANO_IN_CORSO');
  return finishClose(entry, actor);
}
async function finishClose(entry: Entry, actor: string): Promise<boolean> {
  try {
    await run(entry, { id: randomUUID(), kind: 'close', actor }, () => {
      if (entry.room.handInProgress()) throw new ErroreAmici('MANO_IN_CORSO');
      entry.closing = true;
      syncBalances(entry);
      for (const seat of entry.state.seats) closeClubSeat(entry.state, seat.userId);
      entry.state.closed = true;
    });
    entry.room.close();
    if (entry.vuoto) clearTimeout(entry.vuoto);
    for (const id of entry.room.playerIds()) {
      emit(id, ServerEvent.TableClosed, { reason: 'Tavolo chiuso. Stack finali registrati automaticamente.', codice: 'TAVOLO_CHIUSO' });
      players.delete(id); sockets.delete(id);
    }
    tables.delete(entry.state.code);
    publish(entry);
    return true;
  } catch (error) { entry.closing = false; throw error; }
}
export async function stopClubRooms() {
  // Lo spegnimento non liquida una mano incompleta: il riavvio riprende l'ultimo checkpoint.
  for (const entry of tables.values()) {
    entry.room.close();
    if (entry.vuoto) clearTimeout(entry.vuoto);
  }
}

// Il riferimento al socket si consulta soltanto nel registro che possiede il posto.
export function gestiClub(id: string, socket: string) {
  const room = clubRoomByPlayer(id);
  if (!room || !room.eSeduto(id) || sockets.get(id) !== socket) return;
  const collegati = room.playerIds().flatMap(user => {
    const target = sockets.get(user);
    return target && clubRoomByPlayer(user) === room ? [target] : [];
  });
  return { tavolo: room.code, collegati };
}
