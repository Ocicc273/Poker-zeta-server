import { closeSync, constants, fstatSync, openSync } from 'node:fs';
import { isAbsolute } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { type Stato, controlla, totale } from './partita.js';
import { regole, verifica } from './regole.js';
import type { Archivio, RicevutaSalvata } from './servizio.js';

// Archivio facoltativo per un singolo processo su volume dedicato. Nessun
// import di sqlite all'avvio se non è configurato. Non è un wallet.
const applicazione = 0x505a4c37;
const giorno = 86_400_000;
const limite = 4096;
function prepara(percorso: string) {
  if (!isAbsolute(percorso) || !percorso.endsWith('.sqlite'))
    throw Error('Specifica il percorso assoluto del file .sqlite della Lounge.');
  const fd = openSync(percorso, constants.O_RDWR | constants.O_CREAT | (constants.O_NOFOLLOW ?? 0), 0o600);
  try {
    const s = fstatSync(fd);
    if (!s.isFile() || s.nlink !== 1 || (process.platform !== 'win32' && (s.mode & 0o077) !== 0))
      throw Error('File Lounge non privato. Verifica proprietario, accessi e volume.');
    return s.size === 0;
  } finally {
    closeSync(fd);
  }
}
function transazione<T>(db: DatabaseSync, job: () => T) {
  db.exec('BEGIN EXCLUSIVE');
  try {
    const r = job();
    db.exec('COMMIT');
    return r;
  } catch (errore) {
    try {
      db.exec('ROLLBACK');
    } catch {
      /* conserva l’errore originale */
    }
    throw errore;
  }
}
function configura(db: DatabaseSync, vuoto: boolean) {
  db.exec(
    'PRAGMA trusted_schema=OFF; PRAGMA synchronous=FULL; PRAGMA secure_delete=ON; PRAGMA busy_timeout=1000',
  );
  // La serratura rimane attiva anche tra due transazioni e cade se viene
  // terminato il processo. Non prendere possesso di archivi di altre app.
  db.exec('PRAGMA locking_mode=EXCLUSIVE');
  transazione(db, () => {
    const tipo = db.prepare('PRAGMA application_id').get()?.application_id;
    const versione = db.prepare('PRAGMA user_version').get()?.user_version;
    if (tipo === applicazione && versione === 1) return;
    if (!vuoto || tipo || versione || db.prepare('SELECT name FROM sqlite_schema LIMIT 1').get())
      throw Error('Archivio incompatibile. Nessun tavolo recuperato.');
    db.exec(`
      PRAGMA application_id=${applicazione};
      PRAGMA user_version=1;
      CREATE TABLE tavoli(
        numero INTEGER PRIMARY KEY CHECK(numero BETWEEN 1 AND 4),
        partita TEXT NOT NULL UNIQUE,
        codice TEXT NOT NULL UNIQUE,
        revisione INTEGER NOT NULL CHECK(revisione >= 1),
        istante INTEGER NOT NULL, stato TEXT NOT NULL
      ) STRICT;
      CREATE TABLE conferme(
        operazione TEXT PRIMARY KEY, autore TEXT NOT NULL,
        impronta TEXT NOT NULL, partita TEXT NOT NULL, revisione INTEGER NOT NULL,
        istante INTEGER NOT NULL
      ) STRICT;
    `);
  });
  const modo = db.prepare('PRAGMA journal_mode').get()?.journal_mode;
  if (modo !== 'delete' || db.prepare('PRAGMA quick_check').get()?.quick_check !== 'ok')
    throw Error('Il file della Lounge non rispetta i requisiti di integrità.');
}
export function allenamento(percorso: string, ora: () => number = Date.now): Archivio {
  let db: DatabaseSync | undefined;
  const chiudi = () => {
    db?.close();
    db = undefined;
  };
  return {
    monete: false,
    chiudi,
    async apri() {
      if (db) throw Error('Archivio già in uso.');
      const { DatabaseSync } = await import('node:sqlite');
      const vuoto = prepara(percorso);
      db = new DatabaseSync(percorso);
      try {
        configura(db, vuoto);
        db.prepare('DELETE FROM conferme WHERE istante < ?').run(ora() - giorno);
        return db
          .prepare('SELECT * FROM tavoli ORDER BY numero')
          .all()
          .map((row) => {
            const s = JSON.parse(String(row.stato)) as Stato;
            regole(s.regole, false);
            verifica(
              s.id === row.partita &&
                s.revisione === row.revisione &&
                s.codice === row.codice &&
                s.regole.numero === row.numero &&
                s.posti.length > 0,
              'Salvataggio non valido.',
            );
            controlla(s, totale(s), []);
            // Ripartire dall’ultima azione confermata. Il fermo non accorcia
            // la riserva in uso e non fa avanzare i livelli del torneo.
            const fermo = Math.max(0, ora() - Number(row.istante));
            if (s.inizio !== null) s.inizio += fermo;
            if (s.scadenza !== null) s.scadenza += fermo;
            if (s.prossimo !== null) s.prossimo += fermo;
            for (const p of s.posti) p.assente = null;
            return s;
          });
      } catch (e) {
        chiudi();
        throw e;
      }
    },
    conferme() {
      if (!db) throw Error('Aprire prima la sala.');
      return db
        .prepare('SELECT operazione, autore, impronta, partita AS id FROM conferme ORDER BY rowid')
        .all() as RicevutaSalvata[];
    },
    async salva(v) {
      const d = db;
      if (!d) throw Error('Archivio non aperto.');
      const s = v.stato,
        n = s.regole.numero,
        tempo = ora();
      regole(s.regole, false);
      transazione(d, () => {
        const prima = d.prepare('SELECT * FROM tavoli WHERE numero=?').get(n);
        const dopo = JSON.stringify(s);
        const esito = d.prepare('SELECT * FROM conferme WHERE operazione=?').get(v.operazione);
        if (esito) {
          verifica(
            esito.autore === v.autore &&
              esito.impronta === v.impronta &&
              esito.partita === s.id &&
              esito.revisione === s.revisione &&
              (s.posti.length ? prima?.stato === dopo : !prima),
            'Operazione già usata.',
          );
          return;
        }
        verifica(
          prima
            ? prima.partita === s.id &&
                prima.codice === s.codice &&
                Number(prima.revisione) + 1 === s.revisione
            : s.revisione === 1 && s.posti.length === 1 && s.host === v.autore,
          'Il tavolo è cambiato.',
        );
        controlla(s, prima ? totale(JSON.parse(String(prima.stato))) : 0, v.movimenti);
        if (s.posti.length) {
          d.prepare(
            `INSERT INTO tavoli VALUES(?,?,?,?,?,?) ON CONFLICT(numero) DO UPDATE SET
            revisione=excluded.revisione, istante=excluded.istante, stato=excluded.stato`,
          ).run(n, s.id, s.codice, s.revisione, tempo, dopo);
        } else d.prepare('DELETE FROM tavoli WHERE numero=?').run(n);
        // I timer non sono ritrasmissibili dal client. Mai conservare qui
        // nomi, carte, codice privato, righe della chat o payload.
        if (v.autore) {
          d.prepare('INSERT INTO conferme VALUES(?,?,?,?,?,?)').run(
            v.operazione,
            v.autore,
            v.impronta,
            s.id,
            s.revisione,
            tempo,
          );
          d.prepare(
            'DELETE FROM conferme WHERE rowid <= (SELECT rowid FROM conferme ORDER BY rowid DESC LIMIT 1 OFFSET ?)',
          ).run(limite);
        }
        d.prepare('DELETE FROM conferme WHERE istante < ?').run(tempo - giorno);
      });
    },
  };
}
