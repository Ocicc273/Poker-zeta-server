import { avversariLocali } from './avversari.js';
import { isAbsolute } from 'node:path';

function origine(valore: string, locale: boolean) {
  const u = new URL(valore);
  if (
    u.origin !== valore ||
    (u.protocol !== 'https:' &&
      !(locale && u.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(u.hostname))) ||
    valore.includes('*')
  )
    throw Error('Usa solo origini HTTPS esatte per la Lounge.');
  return valore;
}

// Controllo della configurazione, non del giocatore. I permessi effettivi
// sono sempre quelli della sessione convalidata dal servizio di identità.
function pubblicabile(k = '') {
  if (/^sb_publishable_[a-zA-Z0-9_-]+$/.test(k)) return true;
  try {
    const parti = k.split('.');
    return (
      parti.length === 3 && JSON.parse(Buffer.from(parti[1], 'base64url').toString('utf8')).role === 'anon'
    );
  } catch {
    return false;
  }
}

export function allenamentoSeparato(v: NodeJS.ProcessEnv) {
  const host = v.PZ_MATCH_HOST || '0.0.0.0';
  const locale = host === '127.0.0.1' || host === 'localhost';
  if (
    v.PZ_LOUNGE_7 !== 'practice' ||
    v.MATCH_SERVER_SECRET ||
    v.PZ_LOUNGE_TEST_SECRET ||
    v.PZ_LOUNGE_TEST_URL ||
    v.SUPABASE_SERVICE_ROLE_KEY ||
    v.SUPABASE_SECRET_KEY ||
    !pubblicabile(v.SUPABASE_PUBLISHABLE_KEY)
  )
    throw Error(
      'Per la prova occorrono practice e la sola chiave pubblicabile, senza credenziali economiche.',
    );
  origine(v.SUPABASE_URL ?? '', locale);
  if (!v.PZ_LOUNGE_ORIGINI) throw Error('Mancano le origini della Lounge.');
  const origini = [...new Set(v.PZ_LOUNGE_ORIGINI.split(',').map((s) => origine(s.trim(), locale)))];
  const port = Number(v.PORT ?? 3001);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('Porta della Lounge non valida.');
  const db = v.PZ_LOUNGE_DB;
  const etichetta = v.PZ_LOUNGE_VOLUME;
  if (!db || !isAbsolute(db) || !etichetta || !['0', '1'].includes(v.PZ_LOUNGE_RIPRESA ?? ''))
    throw Error('Specifica archivio, volume e modalità di apertura della Lounge.');
  if (v.PZ_VIAGGIO_7 && v.PZ_VIAGGIO_7 !== 'livelli') throw Error('Configurazione Journey non valida.');
  return {
    host,
    port,
    db,
    etichetta,
    origini,
    ripresa: v.PZ_LOUNGE_RIPRESA === '1',
    automatici: avversariLocali(v),
    viaggio: v.PZ_VIAGGIO_7 === 'livelli',
    contemporanee: Number(v.PZ_LOUNGE_ISTANZE ?? 1),
  };
}
