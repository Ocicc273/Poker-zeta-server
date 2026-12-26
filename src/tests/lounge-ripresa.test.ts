import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, statSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { isBuiltin } from 'node:module';
import { Lounge } from '../lounge/servizio.js';
import { allenamento } from '../lounge/allenamento.js';
import { catalogo } from '../lounge/regole.js';
import { ActionType } from '../engine/index.js';
import { base, richiesta, giocatore } from './lounge.test.js';

const sqlite = { skip: !isBuiltin('node:sqlite') };
function area() {
  const radice = mkdtempSync(join(tmpdir(), 'pz-practice-'));
  return {
    file: join(radice, 'banchi.sqlite'),
    pulisci: () => rmSync(radice, { force: true, recursive: true }),
  };
}
test(
  'Lounge · morte del processo con Omaha privata e riserva attiva, ripresa e doppio invio',
  sqlite,
  async () => {
    const { file, pulisci } = area();
    const a = giocatore(),
      b = giocatore();
    const crea = {
      richiesta: richiesta(),
      tipo: 'crea' as const,
      importo: 3050,
      regole: {
        ...base,
        numero: 4 as const,
        variante: 'omaha' as const,
        privata: true,
      },
    };
    let ora = 10_000;
    const apri = () => new Lounge({ ora: () => ora, archivio: allenamento(file, () => ora) });
    const sala = apri();
    try {
      // Completare la conferma in un altro processo e uscire senza ferma().
      const programma = `
      import { Lounge } from '${new URL('../lounge/servizio.ts', import.meta.url).href}';
      import { allenamento } from '${new URL('../lounge/allenamento.ts', import.meta.url).href}';
      import { randomUUID } from 'node:crypto';
      const [a,b,crea,file] = JSON.parse(process.argv[1]);
      const ora = () => 10_000;
      const s = new Lounge({ora, archivio: allenamento(file, ora)});
      await s.avvia();
      s.presenza(a.id,true); s.presenza(b.id,true);
      const id = await s.invia(a,crea);
      const invia = (p, q) => s.invia(p,{ richiesta: randomUUID(), id, ...q });
      await invia(b,{tipo:'siedi', codice:s.vista(a.id).codice, importo:4950});
      for (const p of [a,b]) await invia(p,{tipo:'pronto'});
      await invia(a,{tipo:'inizia'});
      const view = s.vista(a.id), attivo = view.mano.isYourTurn ? a : b;
      const azione = {tipo:'tempo', richiesta:randomUUID(), id, mano:view.mano.handId, versione:view.versione};
      await s.invia(attivo,azione);
      process.stdout.write(JSON.stringify([s.vista(a.id),s.vista(b.id),azione]),()=>process.exit(0));
    `;
      const esito = spawnSync(
        process.execPath,
        ['--import', 'tsx', '--input-type=module', '-e', programma, JSON.stringify([a, b, crea, file])],
        { encoding: 'utf8', timeout: 12_000 },
      );
      assert.ifError(esito.error);
      assert.equal(esito.status, 0, esito.stderr);
      const [prima, secondo, mossa] = JSON.parse(esito.stdout);
      ora += 32 * 60_000;
      await sala.avvia();
      if (process.platform !== 'win32') assert.equal(statSync(file).mode & 0o077, 0);
      assert.deepEqual(sala.elenco('passante').tavoli[3], { numero: 4, riservata: true });
      assert.throws(() => sala.vista('passante', prima.id));
      assert(sala.vista(a.id)!.posti.every((p) => !p.connesso));
      for (const p of [a, b]) sala.presenza(p.id, true);
      assert.deepEqual(JSON.parse(JSON.stringify(sala.vista(a.id))), prima);
      assert.deepEqual(JSON.parse(JSON.stringify(sala.vista(b.id))), secondo);
      assert.equal(prima.mano.turnMillisLeft, (crea.regole.secondi + catalogo(false).riserva) * 1000);
      assert.deepEqual(
        prima.mano.players.map((p: { holeCards?: unknown[] }) => p.holeCards?.length ?? 0),
        [4, 0],
      );
      const attivo = prima.mano.isYourTurn ? a : b;
      assert.equal(await sala.invia(attivo, mossa), prima.id);
      assert.equal(await sala.invia(a, crea), prima.id);
      await assert.rejects(sala.invia(b, crea), /già usata/);
      await assert.rejects(sala.invia(a, { ...crea, importo: 3100 }), /già usata/);
      assert.equal(sala.vista(a.id)!.versione, prima.versione);
      await sala.invia(attivo, {
        ...mossa,
        richiesta: richiesta(),
        tipo: 'azione',
        versione: prima.versione,
        azione: ActionType.Fold,
      });
      const fine = sala.vista(a.id)!;
      assert(fine.mano?.isHandComplete);
      assert.equal(
        fine.posti.reduce((n, p) => n + p.stack, 0),
        8000,
      );
      for (const p of [a, b]) await sala.invia(p, { tipo: 'esci', id: prima.id, richiesta: richiesta() });
      await sala.ferma();
      const terza = apri();
      try {
        await terza.avvia();
        assert.equal(await terza.invia(a, crea), prima.id);
        assert(!terza.vista(a.id));
        assert(!terza.ha(b.id));
        assert(!readFileSync(file).includes(prima.codice));
      } finally {
        await terza.ferma();
      }
    } finally {
      await sala.ferma();
      pulisci();
    }
  },
);

test(
  'Lounge · un processo per volume, nessuna sostituzione di file estranei o di saldi',
  sqlite,
  async () => {
    const { file, pulisci } = area();
    const primo = new Lounge({ archivio: allenamento(file) });
    try {
      writeFileSync(file, 'documento di prova', { mode: 0o600 });
      await assert.rejects(primo.avvia());
      assert.equal(readFileSync(file, 'utf8'), 'documento di prova');
      rmSync(file);
      await primo.avvia();
      await assert.rejects(new Lounge({ archivio: allenamento(file) }).avvia(), /locked|busy/i);
      const a = giocatore();
      primo.presenza(a.id, true);
      await assert.rejects(
        primo.invia(a, {
          tipo: 'crea',
          richiesta: richiesta(),
          regole: { ...base, valuta: 'z_coins' },
          importo: 3000,
        }),
        /allenamento/,
      );
      const id = await primo.invia(a, { tipo: 'crea', richiesta: richiesta(), regole: base, importo: 3000 });
      assert.equal(primo.vista(a.id)?.id, id);
    } finally {
      await primo.ferma();
      pulisci();
    }
  },
);

test('Lounge · il periodo di fermo non consuma il livello di un Sit & Go', sqlite, async () => {
  const { file, pulisci } = area();
  let ora = 7890;
  const apri = () => new Lounge({ archivio: allenamento(file, () => ora), ora: () => ora });
  const sala = apri(),
    seconda = apri();
  const a = giocatore(),
    b = giocatore(),
    t = catalogo(false).torneo;
  try {
    await sala.avvia();
    for (const p of [a, b]) sala.presenza(p.id, true);
    const id = await sala.invia(a, {
      tipo: 'crea',
      richiesta: richiesta(),
      regole: {
        ...base,
        numero: 2,
        modo: 'sng',
        posti: 2,
        minimo: t.stack,
        massimo: t.stack,
        ante: 0,
        secondi: t.secondi,
        banca: false,
        rientro: false,
      },
      importo: t.stack,
    });
    await sala.invia(b, { tipo: 'siedi', richiesta: richiesta(), id, importo: t.stack });
    for (const p of [a, b]) await sala.invia(p, { tipo: 'pronto', id, richiesta: richiesta() });
    const v = sala.vista(a.id)!;
    await sala.ferma();
    ora += t.cambio * 10_000;
    await seconda.avvia();
    for (const p of [a, b]) seconda.presenza(p.id, true);
    assert.deepEqual(seconda.vista(a.id), v);
    ora += t.secondi * 1000 + 1;
    await seconda.aggiorna();
    assert(seconda.vista(a.id)!.mano!.isHandComplete);
  } finally {
    await sala.ferma();
    await seconda.ferma();
    pulisci();
  }
});
