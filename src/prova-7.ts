// Solo per la prova integrata. Senza archivio dedicato resta attiva la modalità temporanea.
import { archivi7, collega } from './config/archivi7.js';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const v = process.env;
const locale = v.PZ_MATCH_HOST === '127.0.0.1';
if (!locale && v.PZ_LOUNGE_ORIGINI !== 'https://id-preview--709c1dbf-88ce-466e-95f0-4c6440165c95.lovable.app')
  throw Error('Per il collaudo serve l’origine esatta dell’anteprima Poker Zeta.');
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
if (collaudo && v.PZ_SPORT_SOURCE !== "odds-api") delete v.THE_ODDS_API_KEY;
await import('./prova-lounge.js');
if (collaudo) void import('./verifica-football.js').then(m=>m.verificaFootball()).catch(()=>console.warn('PZ4 verifica non disponibile'));
