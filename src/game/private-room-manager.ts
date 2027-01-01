/**
 * Poker Zeta — Ingresso ai tavoli privati
 *
 * Ogni tavolo fra amici appartiene a un club: la creazione diretta,
 * senza club, non esiste più. Qui resta il confine verso index.ts, che
 * traduce gli eventi storici nel solo percorso contabile di
 * club-room-manager.ts. Nessun ramo può aprire una table_session.
 */
import { ErroreAmici, type RichiestaTavolo } from './amici.js';
import { clubPlayerCount, clubRoomByPlayer, clubRoomCount, clubSummaries, createClubRoom,
  detachClubSocket, joinClubRoom, stopClubRooms } from './club-room-manager.js';

export { configureClubRooms as configurePrivateRoomManager } from './club-room-manager.js';
export type CreateTableRequest = RichiestaTavolo;

export const createTable = createClubRoom;

export function joinTable(socketId: string, rawCode: unknown, playerId: string, playerName: string) {
  const code = typeof rawCode === 'string' ? rawCode.trim().toUpperCase() : '';
  if (!/^[A-Z0-9]{4,12}$/.test(code)) throw new ErroreAmici('TAVOLO_NON_DISPONIBILE');
  return joinClubRoom(socketId, code, playerId, playerName);
}

export const detachPrivateSocket = detachClubSocket;
export const getPrivateTableByPlayer = clubRoomByPlayer;
export const privateTableCount = clubRoomCount;
export const privatePlayerCount = clubPlayerCount;
/** I tavoli restano nel deposito: lo spegnimento ferma i timer e non liquida mani incomplete. */
export const closeAllPrivateTables = stopClubRooms;
export const clubTableSummaries = clubSummaries;
