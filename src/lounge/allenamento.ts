import { durata, massimo, capacita } from './circuito.js';
import type { Risultato } from './protocol.js';
import { sorveglia, type IdentitaVolume } from './volume.js';
import type { DatabaseSync } from 'node:sqlite';
import { type Stato, controlla, totale } from './partita.js';
import { regole, verifica } from './regole.js';
import type { Archivio, RicevutaSalvata } from './servizio.js';

// Archivio facoltativo per un singolo processo su volume dedicato. Nessun
// import di sqlite all'avvio se non è configurato. Non è un wallet.
const applicazione = 0x505a4c37;
const giorno = 86_400_000;
const limite = 4096;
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
    if (tipo === applicazione && (versione === 1 || versione === 2 || versione === 3)) {
      const repliche = db
        .prepare("SELECT 1 FROM sqlite_schema WHERE name='parallele' AND type='table'")
        .get();
      const occupate = repliche && db.prepare('SELECT 1 FROM parallele LIMIT 1').get();
      const sale = db.prepare("SELECT 1 FROM sqlite_schema WHERE name='padiglioni' AND type='table'").get();
      const aggiunte = sale && db.prepare('SELECT 1 FROM padiglioni LIMIT 1').get();
      if (versione !== (aggiunte ? 3 : occupate ? 2 : 1))
        throw Error('Archivio delle partite parallele incoerente.');
      return;
    }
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
export function allenamento(
  percorso: string,
  ora: () => number = Date.now,
  identita: IdentitaVolume = {},
): Archivio {
  let db: DatabaseSync | undefined, volume: ReturnType<typeof sorveglia> | undefined;
  const disponibile = () => !!db && !!volume?.disponibile();
  function scrivi(d: DatabaseSync, job: () => void) {
    if (!disponibile()) throw Error('Volume della Lounge non disponibile.');
    try {
      transazione(d, job);
    } catch (e) {
      volume?.problema(e);
      throw e;
    }
  }
  const chiudi = () => {
    db?.close();
    db = undefined;
    volume = undefined;
  };
  return {
    monete: false,
    disponibile,
    risultati: {
      memoria: 'volume',
      recenti(io, adesso) {
        if (!db || !disponibile()) throw Error('Archivio non aperto.');
        const righe = db
          .prepare(
            'SELECT dati FROM risultati WHERE utente=? AND istante>? ORDER BY istante DESC, rowid DESC LIMIT ?',
          )
          .all(io, adesso - durata, massimo);
        return righe.map((r) => JSON.parse(String(r.dati)) as Risultato);
      },
    },
    chiudi,
    async apri() {
      if (db) throw Error('Archivio già in uso.');
      const { DatabaseSync } = await import('node:sqlite');
      volume = sorveglia(percorso, identita);
      db = new DatabaseSync(percorso);
      try {
        if (!volume.disponibile(true)) throw Error('Volume della Lounge non disponibile.');
        configura(db, volume.vuoto);
        const riferimento = volume,
          connessione = db;
        transazione(db, () => riferimento.verificaArchivio(connessione));
        if (!disponibile()) throw Error('Volume della Lounge non disponibile.');
        // I salvataggi già presenti restano leggibili con gli stessi ID.
        // La postazione principale può liberarsi prima delle sue repliche.
        db.exec(`CREATE TABLE IF NOT EXISTS parallele (
          numero INTEGER NOT NULL CHECK(numero BETWEEN 1 AND 4),
          partita TEXT PRIMARY KEY, codice TEXT NOT NULL UNIQUE,
          revisione INTEGER NOT NULL CHECK(revisione >= 1),
          istante INTEGER NOT NULL, stato TEXT NOT NULL
        ) STRICT`);
        // Additivo. Il vincolo originale 1–4 resta intatto. La chiave qui è
        // la partita, come per le repliche, per conservare le sale concorrenti.
        db.exec(`CREATE TABLE IF NOT EXISTS padiglioni (
          numero INTEGER NOT NULL CHECK(numero BETWEEN 5 AND 7),
          partita TEXT PRIMARY KEY, codice TEXT NOT NULL UNIQUE,
          revisione INTEGER NOT NULL CHECK(revisione >= 1),
          istante INTEGER NOT NULL, stato TEXT NOT NULL
        ) STRICT`);
        db.exec(`CREATE TABLE IF NOT EXISTS risultati (
           utente TEXT NOT NULL, partita TEXT NOT NULL,
           istante INTEGER NOT NULL, dati TEXT NOT NULL,
           PRIMARY KEY(utente,partita)
         ) STRICT;
         CREATE INDEX IF NOT EXISTS ultimi_risultati ON risultati(utente,istante DESC);
         CREATE INDEX IF NOT EXISTS scadenza_risultati ON risultati(istante)`);
        db.prepare('DELETE FROM risultati WHERE istante <= ?').run(ora() - durata);
        db.prepare('DELETE FROM conferme WHERE istante < ?').run(ora() - giorno);
        return db
          .prepare('SELECT * FROM tavoli UNION ALL SELECT * FROM parallele UNION ALL SELECT * FROM padiglioni ORDER BY numero')
          .all()
          .map((row) => {
            const s = JSON.parse(String(row.stato)) as Stato;
            // L'host viene verificato alla creazione in Lounge.invia. Una mano già
            // ammessa rimane valida anche se il catalogo dei nuovi tavoli si riduce.
            regole(s.regole, false, true, true);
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
      regole(s.regole, false, true, true);
      scrivi(d, () => {
        const principale = d.prepare('SELECT * FROM tavoli WHERE numero=?').get(n);
        const replica = d.prepare('SELECT * FROM parallele WHERE partita=?').get(s.id);
        const tabella = n>4 ? 'padiglioni' : replica || (principale && principale.partita !== s.id) ? 'parallele' : 'tavoli';
        const prima = tabella === 'padiglioni' ? d.prepare('SELECT * FROM padiglioni WHERE partita=?').get(s.id) : tabella === 'parallele' ? replica : principale;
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
            ? prima.numero === n &&
                prima.partita === s.id &&
                prima.codice === s.codice &&
                Number(prima.revisione) + 1 === s.revisione
            : s.revisione === 1 &&
              s.posti.length === 1 + (s.regole.bot ?? 0) &&
              s.posti.filter((p) => !p.bot).length === 1 &&
              s.host === v.autore,
          'Il tavolo è cambiato.',
        );
        controlla(s, prima ? totale(JSON.parse(String(prima.stato))) : 0, v.movimenti);
        if (s.posti.length) {
          d.prepare(
            `INSERT INTO ${tabella} VALUES(?,?,?,?,?,?) ON CONFLICT(partita) DO UPDATE SET
            revisione=excluded.revisione, istante=excluded.istante, stato=excluded.stato`,
          ).run(n, s.id, s.codice, s.revisione, tempo, dopo);
        } else d.prepare(`DELETE FROM ${tabella} WHERE partita=?`).run(s.id);
        // Un vecchio processo deve rifiutare l'archivio finché esistono
        // partite che non saprebbe ripristinare. La revisione è atomica con la modifica.
        if (tabella !== 'tavoli' && (!prima || !s.posti.length)) {
          if(d.prepare('SELECT 1 FROM padiglioni LIMIT 1').get()) d.exec('PRAGMA user_version=3');
          else if(d.prepare('SELECT 1 FROM parallele LIMIT 1').get()) d.exec('PRAGMA user_version=2');
          else d.exec('PRAGMA user_version=1');
        }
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
        if (v.arrivi?.length) {
          const aggiungi = d.prepare('INSERT INTO risultati VALUES(?,?,?,?)');
          const pulisci = d.prepare(
            'DELETE FROM risultati WHERE utente=? AND rowid NOT IN (SELECT rowid FROM risultati WHERE utente=? ORDER BY istante DESC,rowid DESC LIMIT ?)',
          );
          for (const r of v.arrivi) {
            aggiungi.run(r.io, r.partita, r.risultato.quando, JSON.stringify(r.risultato));
            pulisci.run(r.io, r.io, massimo);
          }
          d.prepare(
            'DELETE FROM risultati WHERE rowid <= (SELECT rowid FROM risultati ORDER BY rowid DESC LIMIT 1 OFFSET ?)',
          ).run(capacita);
        }
        d.prepare('DELETE FROM risultati WHERE istante<=?').run(tempo - durata);
        d.prepare('DELETE FROM conferme WHERE istante < ?').run(tempo - giorno);
      });
    },
  };
}
