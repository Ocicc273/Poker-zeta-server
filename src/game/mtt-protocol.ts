import type { TableView } from './protocol.js';
import type { ActionType } from '../engine/index.js';

export const MttEvent = { Watch: 'mtt:watch', Command: 'mtt:command', State: 'mtt:state' } as const;
export interface MttEventDetails {
  slug: string; arena: 'taranto'; timezone: 'Europe/Rome'; mode: 'nlhe'; featured: boolean;
  prize: { currency: 'Z_COIN'; total: number; automatic: boolean;
    distribution: { place: number; amount: number }[] | null };
}
export interface MttConfig {
  name: string; capacity: number; minimum: number; startingStack: number;
  scheduledAt: number; levelMs: number; bigBlinds: number[];
  event?: MttEventDetails;
}
export interface MttCommand {
  requestId: string; kind: 'create' | 'join' | 'leave' | 'cancel' | 'action';
  tournamentId: string; config?: MttConfig;
  tableId?: string; handId?: string; version?: number; type?: ActionType; amount?: number;
}
export interface MttSummary {
  id: string; name: string; status: 'waiting' | 'running' | 'finished' | 'cancelled';
  capacity: number; count: number; scheduledAt: number; startingStack: number;
  levelMs: number; bigBlinds: number[]; registered: boolean; revision: number;
  prizeStatus?: 'unconfigured' | 'scheduled' | 'paid' | 'review';
  event?: MttEventDetails;
  registration?: 'open' | 'full' | 'closed';
}
export interface MttView extends MttSummary {
  level: number; nextLevelAt: number | null; round: number; finalTable: boolean;
  players: { id: string; name: string; stack: number; place: number | null; points: number; table: string | null; connected: boolean }[];
  table: TableView | null; actionVersion: number; waitingForTables: boolean;
}
export interface MttState {
  ready: boolean; error?: string; serverNow: number; canCreate: boolean;
  tournaments: MttSummary[]; selected: MttView | null;
  officialEvent?: { id: string; config: MttConfig };
}
export interface MttReply { ok: boolean; error?: string }
