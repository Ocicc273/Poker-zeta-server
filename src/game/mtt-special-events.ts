import type { MttConfig } from './mtt-protocol.js';

// Identità stabile: ripetere la creazione non produce un secondo evento.
export const PAST_E_COZZ_ID = 'd1379fd2-c90c-4ff0-84b1-202610221900';
export const PAST_E_COZZ: MttConfig = {
  name: 'PAST E COZZ — ZETA CHAMPIONSHIP', capacity: 18, minimum: 3,
  startingStack: 1500, scheduledAt: Date.parse('2026-10-22T21:00:00+02:00'),
  levelMs: 600000, bigBlinds: [20,40,80,160,320,640,1280,2560,5120,10240],
  event: { slug: 'past-e-cozz-2026', arena: 'taranto', timezone: 'Europe/Rome',
    mode: 'nlhe', featured: true,
    prize: { currency: 'Z_COIN', total: 50000, automatic: true, distribution: [{ place: 1, amount: 26000 }, { place: 2, amount: 16000 }, { place: 3, amount: 8000 }] } },
};
