// Solo per la prova integrata. Senza archivio dedicato resta attiva la modalità temporanea.
import { archivi7, collega } from './config/archivi7.js';
import { soloAnteprime } from './config/origini.js';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const v = process.env;
const locale = v.PZ_MATCH_HOST === '127.0.0.1';
if (!locale && !soloAnteprime((v.PZ_LOUNGE_ORIGINI ?? '').split(',').map((s) => s.trim())))
  throw Error('Per il collaudo servono solo le origini esatte dell’anteprima Poker Zeta.');
if (v.PZ_LOUNGE_DB || v.PZ_LOUNGE_VOLUME || v.PZ_LOUNGE_RIPRESA)
  throw Error('Nessun volume esterno ammesso durante il collaudo.');
if (v.PZ7_DATI && v.PZ7_DATABASE_URL) throw Error('Selezionare un solo archivio dedicato.');
const replica = v.PZ7_DATABASE_URL
  ? await (await import('./config/postgres7.js')).remoto7(v.PZ7_DATABASE_URL, locale).catch(() => {
      throw Error('Archivio di prova non disponibile. Avvio annullato.');
    })
  : undefined;
const volume = replica?.volume ?? (v.PZ7_DATI ? archivi7(v.PZ7_DATI, v.PZ7_INIZIALIZZA === '1') : undefined);
v.PZ_LOUNGE_DB = volume?.lounge ?? join(mkdtempSync(join(tmpdir(), 'pz7-')), 'prove.sqlite');
v.PZ_LOUNGE_VOLUME = 'pz7-prove';
v.PZ_LOUNGE_RIPRESA = volume?.ripresa ? '1' : '0';
v.PZ7_COLLAUDO = volume ? 'archivio' : 'temporaneo';
if (volume) collega(volume, replica);
const collaudo = !locale && v.RENDER_SERVICE_NAME === "pz7-sala-prova-709c";
if(collaudo)(await import('./odds/scelta.js')).prepara(v);
await import('./prova-lounge.js');
