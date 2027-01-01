import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { existsSync, readFileSync } from 'node:fs';
import { Client } from 'pg';
import { remoto7 } from '../config/postgres7.js';

// Al rientro dal riposo i tavoli ripresi scrivono mentre Render risponde.
// Il confronto deve riguardare la revisione inviata, non i file nel frattempo cambiati.
async function prova(t: test.TestContext, guasta: boolean) {
  let revisione = 0,
    copia: Buffer[] = [],
    durante: (() => void) | undefined;
  t.mock.method(Client.prototype, 'connect', async () => {});
  t.mock.method(Client.prototype, 'end', async () => {});
  t.mock.method(Client.prototype, 'query', async (sql: string, v: unknown[] = []) => {
    if (sql.includes('pg_try_advisory_lock')) return { rows: [{ preso: true }] };
    if (/^(INSERT|UPDATE)/.test(sql)) {
      copia = (v as Buffer[]).slice(1, 3).map((b) => Buffer.from(b));
      revisione++;
      durante?.();
      return { rowCount: 1, rows: [{ revisione: String(revisione) }] };
    }
    if (sql.startsWith('SELECT revisione=')) {
      if (guasta) copia[0][600] ^= 1;
      const uguali = String(revisione) === v[0] && copia.every((b, i) => b.equals(v[i + 1] as Buffer));
      return { rows: [{ uguali }] };
    }
    return { rows: [] };
  });
  const r = await remoto7('postgres://pz:abc@127.0.0.1/pz7_archivio_prove', true);
  const basi = [r.volume.file, r.volume.lounge].map((f) => {
    const db = new DatabaseSync(f);
    db.exec('CREATE TABLE prova(n INTEGER)');
    return db;
  });
  return {
    r,
    copia: () => copia,
    scriviDurante: () => (durante = () => basi[0].exec('INSERT INTO prova VALUES (1)')),
    quiete: () => (durante = undefined),
    chiudi: () => basi.forEach((b) => b.close()),
  };
}
test('Archivio 7 · una scrittura durante la verifica non ferma l’avvio e viene salvata', async (t) => {
  const p = await prova(t, false);
  p.scriviDurante();
  await p.r.avvia();
  p.quiete();
  assert.equal(p.r.disponibile(), true);
  await p.r.conferma();
  assert.deepEqual(p.copia()[0], readFileSync(p.r.volume.file));
  p.chiudi();
  await p.r.chiudi();
  assert.equal(existsSync(p.r.volume.file), false);
});
test('Archivio 7 · una copia davvero diversa blocca ancora l’avvio', async (t) => {
  const p = await prova(t, true);
  await assert.rejects(p.r.avvia(), /Rilettura archivio fallita/);
  assert.equal(p.r.disponibile(), false);
  p.chiudi();
  await p.r.chiudi();
});
