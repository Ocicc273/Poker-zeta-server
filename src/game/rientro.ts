import { ServerEvent } from './protocol.js';
import type { Server } from 'socket.io';

// L'identità proviene sempre dal socket autenticato. Questo riferimento
// distingue due scelte di ingresso dello stesso profilo, non è un pass.
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const riferimento = (x: unknown): x is string => typeof x === 'string' && uuid.test(x);
export type Formula = 'holdem' | 'omaha' | 'twister';
export type Rientro = { variant: Formula; accessId: string };
export function rientro(dato: unknown): dato is Rientro {
  if (!dato || typeof dato !== 'object' || Object.keys(dato).length !== 2) return false;
  const { variant, accessId } = dato as Rientro;
  return (variant === 'holdem' || variant === 'omaha' || variant === 'twister') && riferimento(accessId);
}

interface Posto {
  socketId: string | null;
  accessId?: string;
  room: { resendState(): void };
}

export function riprendi(io: Server | null, posto: Posto, socketId: string, accessId?: string) {
  const prima = posto.socketId;
  posto.socketId = socketId;
  posto.accessId = accessId;
  if (prima && prima !== socketId) io?.sockets.sockets.get(prima)?.emit(ServerEvent.SeatMoved);
  posto.room.resendState();
}
