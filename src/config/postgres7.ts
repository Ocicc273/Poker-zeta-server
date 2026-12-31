// Replica le due basi transazionali già usate dal gioco, senza passare
// per l'API di produzione. Un solo processo possiede la sala alla volta.
import { Client } from 'pg';
import { mkdirSync, mkdtempSync, readFileSync, statSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { archivi7 } from './archivi7.js';

export function configurazione(url: string, locale: boolean) {
  const u = new URL(url);
  const sviluppo = locale && u.hostname === '127.0.0.1';
  if (
    !['postgresql:', 'postgres:'].includes(u.protocol) ||
    u.search ||
    u.hash ||
    (!sviluppo &&
      (u.hostname !== 'dpg-dcnvnrek1f9s73a6d5pg-a' || !u.password || !['', '5432'].includes(u.port))) ||
    u.pathname !== '/pz7_archivio_prove' ||
    !u.username
  )
    throw Error('Sono ammessi solo gli archivi dedicati alla prova.');
  return {
    host: u.hostname,
    database: 'pz7_archivio_prove',
    port: Number(u.port || 5432),
    user: decodeURIComponent(u.username),
    password: decodeURIComponent(u.password),
    application_name: 'pz7-anteprima',
    connectionTimeoutMillis: 7000,
    query_timeout: 15000,
    keepAlive: true,
    keepAliveInitialDelayMillis: 10000,
  };
}
export async function remoto7(url: string, locale: boolean) {
  const pg = new Client(configurazione(url, locale));
  const radice = mkdtempSync(join(tmpdir(), 'pz7-archivi-'));
  const dir = join(radice, 'sala-7'),
    firma = join(dir, 'identita');
  let timer: NodeJS.Timeout | undefined,
    attivo = false,
    guasto = false,
    termina = false;
  function interrompi() {
    guasto = true;
    if (attivo && !termina) {
      termina = true;
      process.kill(process.pid, 'SIGTERM');
    }
  }
  pg.on('error', interrompi);
  try {
    await pg.connect();
    const lock = await pg.query('SELECT pg_try_advisory_lock(7726707) AS preso');
    if (!lock.rows[0].preso) {
      await pg.query('NOTIFY pz7_trasferimento');
      await pg.query('SELECT pg_advisory_lock(7726707)');
    }
    await pg.query('LISTEN pz7_trasferimento');
    // Durante un passaggio Render può riavviare il vecchio processo prima
    // del primo health check del successore. Il lock resta esclusivo.
    const stabilizzato = Date.now() + (process.env.RENDER_SERVICE_NAME === 'pz7-sala-prova-709c' && !lock.rows[0].preso ? 20000 : 0);
    pg.on('notification', () => {
      if (Date.now() < stabilizzato) return;
      if (attivo && !termina) {
        termina = true;
        process.kill(process.pid, 'SIGTERM');
      }
    });
    await pg.query(readFileSync(new URL('../../staging/archivio-7.sql', import.meta.url), 'utf8'));
    const r = (await pg.query('SELECT * FROM sala_prova_7.archivi WHERE singolo')).rows[0];
    if (r) {
      mkdirSync(dir, { mode: 0o700 });
      for (const [nome, val] of [
        ['identita', r.identita],
        ['plaza.sqlite', r.plaza],
        ['lounge.sqlite', r.lounge],
      ] as const)
        writeFileSync(join(dir, nome), val, { mode: 0o600, flag: 'wx' });
    }
    const volume = archivi7(radice, !r);
    if (r) console.log('Ripristino PostgreSQL 7 completato da una revisione esistente.');
    let versione = r?.revisione ?? '0',
      ultima = '',
      inviati: Buffer[] = [],
      inCorso: Promise<void> | undefined;
    async function salva() {
      if (guasto) throw Error('Replica sospesa');
      // Il motore è single-thread, entrambe le transazioni SQLite usano
      // journal DELETE e BEGIN/COMMIT sincroni. Nessun await fra le due letture.
      const files = [volume.file, volume.lounge];
      const cambi = files
        .map((f) => {
          const s = statSync(f, { bigint: true });
          if (!s.isFile() || s.size < 512n || s.size > 33554432n) throw Error('Capienza archivio');
          return s.mtimeNs.toString();
        })
        .join('/');
      if (cambi === ultima) return;
      const valori = [readFileSync(firma), readFileSync(volume.file), readFileSync(volume.lounge)];
      const scritto =
        versione === '0'
          ? await pg.query(
              'INSERT INTO sala_prova_7.archivi (revisione,identita,plaza,lounge) VALUES (1,$1,$2,$3) RETURNING revisione',
              valori,
            )
          : await pg.query(
              'UPDATE sala_prova_7.archivi SET revisione=revisione+1,plaza=$2,lounge=$3,salvato=now() WHERE singolo AND identita=$1 AND revisione=$4 RETURNING revisione',
              [...valori, versione],
            );
      if (scritto.rowCount !== 1) throw Error('Versione archivio cambiata');
      versione = scritto.rows[0].revisione;
      ultima = cambi;
      inviati = valori.slice(1);
    }
    return {
      volume,
      disponibile: () => attivo && !guasto && !termina,
      async conferma() {
        while (inCorso) await inCorso;
        if (!attivo || guasto || termina) throw Error('Replica sospesa');
        inCorso = salva()
          .catch(interrompi)
          .finally(() => {
            inCorso = undefined;
          });
        await inCorso;
        if (guasto) throw Error('Conferma non disponibile');
      },
      async avvia() {
        await salva();
        // Verifica il contenuto effettivo della revisione appena scritta, sotto il lock di istanza.
        // Confronto con i byte inviati: i tavoli ripresi possono scrivere durante l'attesa
        // della rete e quella modifica passa al salvataggio successivo.
        const verifica = await pg.query(
          'SELECT revisione=$1 AND plaza=$2 AND lounge=$3 AS uguali FROM sala_prova_7.archivi WHERE singolo',
          [versione, ...inviati]
        );
        if(verifica.rows[0]?.uguali!==true) throw Error('Rilettura archivio fallita');
        console.log('PZ7 verifica scrittura e rilettura PostgreSQL OK');
        attivo = true;
        timer = setInterval(() => {
          if (inCorso || guasto || termina) return;
          inCorso = salva()
            .catch(interrompi)
            .finally(() => {
              inCorso = undefined;
            });
        }, 1500);
        console.log('Archivio PostgreSQL 7 pronto.');
      },
      async chiudi() {
        clearInterval(timer);
        attivo = false;
        try {
          await inCorso;
          await salva();
        } finally {
          await pg.end();
          if (!guasto) rmSync(radice, { recursive: true, force: true });
        }
      },
    };
  } catch {
    await pg.end().catch(() => {});
    rmSync(radice, { recursive: true, force: true });
    throw Error('Apertura archivio di prova non riuscita.');
  }
}
