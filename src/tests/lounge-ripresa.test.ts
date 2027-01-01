import test from 'node:test';
import { soglie } from '../journey/tappe.js';
import { banco } from './partita-locale.js';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, renameSync, rmSync, statSync, readFileSync, writeFileSync } from 'node:fs';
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

test(
  'Lounge · in ripresa un percorso vuoto o un volume diverso non diventa una nuova sala',
  sqlite,
  async () => {
    const { file, pulisci } = area();
    const apri = (ripresa: boolean, etichetta?: string) =>
      new Lounge({ archivio: allenamento(file, Date.now, { ripresa, etichetta }) });
    const sala = apri(false, 'test.prima');
    try {
      await assert.rejects(apri(true, 'test.prima').avvia());
      assert(!existsSync(file));
      writeFileSync(file, '', { mode: 0o600 });
      await assert.rejects(apri(true, 'test.prima').avvia(), /vuoto/);
      assert.equal(statSync(file).size, 0);
      await sala.avvia();
      assert(sala.pronta());
      await sala.ferma();
      assert(!sala.pronta());
      const prima = readFileSync(file);
      await assert.rejects(apri(true, 'test.seconda').avvia(), /corrisponde/);
      await assert.rejects(apri(false).avvia(), /corrisponde/);
      assert.deepEqual(readFileSync(file), prima);
      const giusta = apri(true, 'test.prima');
      await giusta.avvia();
      assert(giusta.pronta());
      await giusta.ferma();
    } finally {
      await sala.ferma();
      pulisci();
    }
  },
);
test(
  'Lounge · volume spostato, nessun fold automatico e ripresa soltanto dal file originale',
  {
    skip: !isBuiltin('node:sqlite') || process.platform === 'win32',
  },
  async () => {
    const { file, pulisci } = area();
    const vecchio = file + '.salvato',
      a = giocatore(),
      b = giocatore();
    let ora = 1_000_000;
    const apri = (ripresa: boolean) =>
      new Lounge({
        ora: () => ora,
        archivio: allenamento(file, () => ora, { ripresa, etichetta: 'l1-privata' }),
      });
    const sala = apri(false),
      dopo = apri(true);
    try {
      await sala.avvia();
      for (const p of [a, b]) sala.presenza(p.id, true);
      const id = await sala.invia(a, {
        richiesta: richiesta(),
        tipo: 'crea',
        regole: { ...base, numero: 4, privata: true, variante: 'omaha' },
        importo: 3050,
      });
      await sala.invia(b, {
        richiesta: richiesta(),
        id,
        tipo: 'siedi',
        codice: sala.vista(a.id)!.codice,
        importo: 4950,
      });
      for (const p of [a, b]) await sala.invia(p, { richiesta: richiesta(), id, tipo: 'pronto' });
      await sala.invia(a, { richiesta: richiesta(), id, tipo: 'inizia' });
      const prima = [sala.vista(a.id), sala.vista(b.id)];
      assert(prima[0]?.mano?.handId);
      renameSync(file, vecchio);
      // Anche una copia completa, con la stessa etichetta, non è il file aperto.
      const salvo = readFileSync(vecchio);
      writeFileSync(file, salvo, { mode: 0o600 });
      assert(!sala.pronta());
      ora += 90_000;
      await sala.aggiorna();
      assert.equal(sala.vista(a.id)?.versione, prima[0].versione);
      await assert.rejects(sala.invia(a, { tipo: 'esci', richiesta: richiesta(), id }), /pausa/);
      assert.deepEqual(readFileSync(file), salvo);
      assert.deepEqual(readFileSync(vecchio), salvo);
      rmSync(file);
      renameSync(vecchio, file);
      assert(!sala.pronta());
      await sala.ferma();
      await dopo.avvia();
      for (const p of [a, b]) dopo.presenza(p.id, true);
      assert.deepEqual(
        JSON.parse(JSON.stringify([dopo.vista(a.id), dopo.vista(b.id)])),
        JSON.parse(JSON.stringify(prima)),
      );
    } finally {
      await sala.ferma();
      await dopo.ferma();
      pulisci();
    }
  },
);

test('Lounge · verifica del volume separata dalla disponibilità del poker classico', sqlite, async () => {
  const { file, pulisci } = area();
  const match = await banco(undefined, { percorso: file, etichetta: 'l1-locale' });
  const stato = async (via: string, codice: number) => {
    const risposta = await fetch(match.url + '/readyz' + via);
    assert.equal(risposta.status, codice);
    assert.deepEqual(await risposta.json(), { pronto: codice === 200 });
  };
  try {
    await match.avvia();
    await stato('/lounge', 200);
    renameSync(file, file + '.originale');
    await stato('/lounge', 503);
    await stato('', 200);
    assert.equal(existsSync(file), false);
    await match.ferma();
    renameSync(file + '.originale', file);
    await match.avvia();
    await stato('/lounge', 200);
  } finally {
    await match.fine();
    pulisci();
  }
});

test('Lounge · archivio Journey, diritto iniziale e ripresa con catalogo ridotto', sqlite, async () => {
  const { file, pulisci } = area();
  const host = giocatore();
  const sala = new Lounge({ archivio: allenamento(file), viaggio: true });
  const dopo = new Lounge({ archivio: allenamento(file, Date.now, { ripresa: true }) });
  const arena = 'gold-coast';
  const crea = {
    tipo: 'crea' as const,
    regole: { ...base, arena },
    richiesta: richiesta(),
    importo: base.minimo,
  };
  try {
    await sala.avvia();
    sala.presenza(host.id, true);
    await assert.rejects(
      sala.invia(host, crea, undefined, async () => ({ xp: 0, possedute: new Set<string>(), titolare: false, completi: true })),
      /Raggiungi il livello/,
    );
    const id = await sala.invia(host, crea, undefined, async () => ({
      xp: soglie[arena].xp,
      possedute: new Set<string>(),
      titolare: false,
      completi: true,
    }));
    await sala.ferma();
    await dopo.avvia();
    assert.equal(dopo.vista(host.id)?.id, id);
    assert.equal(dopo.vista(host.id)?.regole.arena, arena);
    dopo.presenza(host.id, true);
    await dopo.invia(host, { tipo: 'pronto', richiesta: richiesta(), id });
    const ospite = giocatore();
    dopo.presenza(ospite.id, true);
    assert(!dopo.elenco(ospite.id).catalogo.arene.includes(arena));
    await assert.rejects(dopo.invia(ospite, { ...crea, richiesta: richiesta() }), /Configurazione/);
  } finally {
    await sala.ferma();
    await dopo.ferma();
    pulisci();
  }
});
