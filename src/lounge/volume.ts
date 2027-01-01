import { closeSync, constants, fstatSync, lstatSync, openSync, type BigIntStats } from 'node:fs';
import { isAbsolute } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';

export type IdentitaVolume = { ripresa?: boolean; etichetta?: string };

function privato(s: BigIntStats) {
  return (
    s.isFile() &&
    s.nlink === 1n &&
    (process.platform === 'win32' ||
      ((s.mode & 0o077n) === 0n && (!process.getuid || s.uid === BigInt(process.getuid()))))
  );
}

// Il percorso da solo non identifica l'archivio. Una sostituzione a caldo
// richiede una nuova lettura coerente dello stato, mai il riuso delle vecchie mani.
export function sorveglia(percorso: string, { ripresa, etichetta }: IdentitaVolume) {
  if (!isAbsolute(percorso) || !percorso.endsWith('.sqlite'))
    throw Error('Specifica il percorso assoluto del file .sqlite della Lounge.');
  if (etichetta !== undefined && !/^[a-z0-9][a-z0-9_.-]{2,63}$/.test(etichetta))
    throw Error('Identificativo del volume Lounge non valido.');
  const fd = openSync(
    percorso,
    constants.O_RDWR | (ripresa ? 0 : constants.O_CREAT) | (constants.O_NOFOLLOW ?? 0),
    0o600,
  );
  let prima: BigIntStats;
  try {
    prima = fstatSync(fd, { bigint: true });
    if (!privato(prima)) throw Error('File Lounge non privato. Verifica proprietario, accessi e volume.');
    if (ripresa && !prima.size) throw Error('Archivio della Lounge vuoto. Recupero sospeso.');
  } finally {
    closeSync(fd);
  }
  let valido = true;
  function disponibile(inizializza = false) {
    if (!valido) return false;
    try {
      const s = lstatSync(percorso, { bigint: true });
      valido =
        privato(s) &&
        s.dev === prima.dev &&
        s.ino === prima.ino &&
        (s.size > 0n || (inizializza && prima.size === 0n));
    } catch {
      valido = false;
    }
    return valido;
  }
  function verificaArchivio(db: DatabaseSync) {
    const marcato = db
      .prepare("SELECT 1 FROM sqlite_schema WHERE name='volume_lounge' AND type='table'")
      .get();
    if (marcato) {
      const presente = db.prepare('SELECT etichetta FROM volume_lounge WHERE id=1').get()?.etichetta;
      if (!presente || presente !== etichetta)
        throw Error('Il volume non corrisponde alla Lounge richiesta.');
      return;
    }
    if (!etichetta) return;
    if (ripresa) throw Error('Identificativo mancante nel volume della Lounge.');
    db.exec('CREATE TABLE volume_lounge(id INTEGER PRIMARY KEY CHECK(id=1), etichetta TEXT NOT NULL) STRICT');
    db.prepare('INSERT INTO volume_lounge VALUES (1,?)').run(etichetta);
  }
  function problema(e: unknown) {
    if (e && typeof e === 'object' && 'errcode' in e && typeof e.errcode === 'number') {
      // SQLITE_READONLY, IOERR, CORRUPT, FULL, CANTOPEN e NOTADB.
      if ([8, 10, 11, 13, 14, 26].includes(e.errcode & 255)) valido = false;
    }
  }
  return { vuoto: prima.size === 0n, disponibile, verificaArchivio, problema };
}
