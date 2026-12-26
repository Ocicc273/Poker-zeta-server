// Avvio esclusivo per la prova integrata. Un riavvio dà un nuovo universo
// di allenamento. Non apriamo mai un database esistente o un volume persistente.
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const v = process.env;
const locale = v.PZ_MATCH_HOST === '127.0.0.1';
if (!locale && v.PZ_LOUNGE_ORIGINI !== 'https://id-preview--709c1dbf-88ce-466e-95f0-4c6440165c95.lovable.app')
  throw Error('Per il collaudo serve l’origine esatta dell’anteprima Poker Zeta.');
if (v.PZ_LOUNGE_DB || v.PZ_LOUNGE_VOLUME || v.PZ_LOUNGE_RIPRESA)
  throw Error('Nessun volume esterno ammesso durante il collaudo.');
v.PZ_LOUNGE_DB = join(mkdtempSync(join(tmpdir(), 'pz7-')), 'prove.sqlite');
v.PZ_LOUNGE_VOLUME = 'pz7-prove';
v.PZ_LOUNGE_RIPRESA = '0';
v.PZ7_COLLAUDO = 'temporaneo';
await import('./prova-lounge.js');
