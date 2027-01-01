import test from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { isBuiltin } from 'node:module';
import { Lounge, memoria } from '../lounge/servizio.js';
import { allenamento } from '../lounge/allenamento.js';
import type { Regole } from '../lounge/protocol.js';
import { catalogo } from '../lounge/regole.js';
import { base, richiesta, giocatore } from './lounge.test.js';

test('Lounge · 24 persone in otto partite sui quattro ID storici e tre banchi liberi', async () => {
  const t = catalogo(false).torneo;
  const regole: Regole[] = [
    base,
    {
      ...base,
      numero: 2,
      modo: 'sng',
      rientro: false,
      minimo: t.stack,
      massimo: t.stack,
      ante: 0,
      secondi: t.secondi,
      banca: false,
    },
    { ...base, numero: 3, variante: 'omaha' },
    { ...base, numero: 4, privata: true },
  ];
  let ora = 12_000;
  const lounge = new Lounge({ contemporanee: 2, ora: () => ora });
  const persone = Array.from({ length: 24 }, giocatore);
  for (const p of persone) lounge.presenza(p.id, true);
  const tavoli = await Promise.all(
    Array.from({ length: 8 }, async (_, i) => {
      const regola = { ...regole[i % 4]!, posti: 3, nome: 'Comitiva ' + i };
      const io = persone.slice(i * 3, i * 3 + 3);
      const id = await lounge.invia(io[0]!, {
        tipo: 'crea',
        regole: regola,
        richiesta: richiesta(),
        importo: regola.minimo,
      });
      const codice = lounge.vista(io[0]!.id)!.codice!;
      for (const p of io.slice(1))
        await lounge.invia(p, { tipo: 'siedi', id, richiesta: richiesta(), importo: regola.massimo, codice });
      for (const p of io) await lounge.invia(p, { tipo: 'pronto', id, richiesta: richiesta() });
      if (regola.modo !== 'sng') await lounge.invia(io[0]!, { tipo: 'inizia', id, richiesta: richiesta() });
      return { id, codice, io, regola };
    }),
  );
  assert.equal(new Set(tavoli.map((p) => p.codice)).size, 8);
  const visibile = lounge.elenco('passante').tavoli;
  assert.equal(visibile.length, 7);
  assert.deepEqual(visibile.slice(4),[{numero:5},{numero:6},{numero:7}]);
  assert.deepEqual(visibile[3], { numero: 4, riservata: true });
  assert.equal(visibile.flatMap((t) => t.altre ?? []).length, 3);
  assert(!visibile.some((t) => t.nuova));
  for (const { id, codice, io, regola } of tavoli) {
    assert(!JSON.stringify(visibile).includes(codice));
    if (regola.privata) {
      assert(!JSON.stringify(visibile).includes(id));
      assert(!JSON.stringify(visibile).includes(regola.nome));
      assert.throws(() => lounge.dettaglio('passante', { id }));
    }
    assert.equal(lounge.dettaglio('passante', { codice }).id, id);
    for (const p of io) {
      const mio = lounge.elenco(p.id).tavoli.find((b) => b.mio);
      assert.equal(mio?.sala?.id, id);
      const q = lounge.vista(p.id)!;
      assert.equal(q.mano!.players.length, 3);
      assert.equal(q.mano!.players.filter((a) => !!a.holeCards).length, 1);
      assert.equal(
        q.mano!.players.find((a) => a.playerId === p.id)?.holeCards?.length,
        regola.numero === 3 ? 4 : 2,
      );
      assert(q.mano!.players.every((a) => io.some((b) => a.playerId === b.id)));
    }
  }
  await assert.rejects(
    lounge.invia(giocatore(), { tipo: 'crea', regole: base, importo: 3000, richiesta: richiesta() }),
  );
  ora += 100_000;
  await lounge.aggiorna();
  for (const p of persone) assert(lounge.vista(p.id)!.versione >= 2);
  await lounge.ferma();
});
test(
  'Lounge · stanza secondaria attiva al riavvio e riduzione controllata della capienza',
  {
    skip: !isBuiltin('node:sqlite'),
  },
  async () => {
    const radice = mkdtempSync(join(tmpdir(), 'pz-sala-'));
    const crea = (contemporanee = 2) =>
      new Lounge({ contemporanee, archivio: allenamento(join(radice, 'partite.sqlite')) });
    const { DatabaseSync } = await import('node:sqlite');
    const revisione = () => {
      const db = new DatabaseSync(join(radice, 'partite.sqlite'), { readOnly: true });
      try {
        return db.prepare('PRAGMA user_version').get()?.user_version;
      } finally {
        db.close();
      }
    };
    const una = crea(),
      due = crea(),
      tre = crea();
    const a = giocatore(),
      b = giocatore(),
      c = giocatore();
    const regole = { ...base, privata: true, numero: 4 as const };
    const comando = () => ({ tipo: 'crea' as const, regole, importo: 3000, richiesta: richiesta() });
    try {
      await una.avvia();
      for (const p of [a, b]) una.presenza(p.id, true);
      const id1 = await una.invia(a, comando());
      // Un secondo gruppo può usare lo stesso ingresso senza visualizzare il primo.
      assert.deepEqual(una.elenco(b.id).tavoli[3], { numero: 4 });
      const id2 = await una.invia(b, comando());
      const code = una.vista(b.id)!.codice!;
      await una.ferma();
      assert.equal(revisione(), 2);
      await assert.rejects(crea(1).avvia(), /ridurre/);
      await due.avvia();
      for (const p of [a, b, c]) due.presenza(p.id, true);
      await due.invia(a, { tipo: 'esci', id: id1, richiesta: richiesta() });
      await assert.rejects(due.invia(b, comando()), /attuale/);
      assert.equal(due.dettaglio(c.id, { codice: code }).id, id2);
      await due.invia(c, { tipo: 'siedi', id: id2, richiesta: richiesta(), codice: code, importo: 4000 });
      const id3 = await due.invia(a, comando());
      assert.notEqual(id3, id1);
      await due.ferma();
      await tre.avvia();
      assert.equal(tre.vista(a.id)?.id, id3);
      assert.equal(tre.vista(b.id)?.id, id2);
      assert.equal(tre.vista(c.id)?.posti.length, 2);
      assert.equal(tre.vista(c.id)?.codice, code);
      for (const p of [b, c]) await tre.invia(p, { tipo: 'esci', id: id2, richiesta: richiesta() });
      await tre.ferma();
      assert.equal(revisione(), 1);
      const ridotta = crea(1);
      try {
        await ridotta.avvia();
        assert.equal(ridotta.vista(a.id)?.id, id3);
        assert.equal(ridotta.vista(c.id), null);
      } finally {
        await ridotta.ferma();
      }
    } finally {
      await una.ferma();
      await due.ferma();
      await tre.ferma();
      rmSync(radice, { recursive: true, force: true });
    }
  },
);
test('Lounge · un limite non valido o un archivio economico non può moltiplicare le partite', () => {
  for (const contemporanee of [0, 2.1, 9, NaN]) assert.throws(() => new Lounge({ contemporanee }));
  assert.throws(() => new Lounge({ contemporanee: 2, archivio: { ...memoria(), monete: true } }));
});

test('L1 · seconda sala fisica, mani e repliche leggibili anche dopo il riavvio', {
  skip: !isBuiltin('node:sqlite'),
}, async()=>{
  const radice=mkdtempSync(join(tmpdir(),'pz-sala-l1-'));
  const crea=()=>new Lounge({contemporanee:2,viaggio:true,archivio:allenamento(join(radice,'partite.sqlite'))});
  const gruppi=Array.from({length:3},()=>[giocatore(),giocatore()] as const);
  let sala=crea();
  const ids:string[]=[];
  try {
    await sala.avvia();
    for(const [i,[a,b]] of gruppi.entries()) {
      const n=i===0?1:5;
      for(const utente of [a,b])sala.presenza(utente.id,true);
      const r:Regole={...base,posti:2,numero:n,arena:'poker-lounge-'+n};
      const id=await sala.invia(a,{richiesta:richiesta(),tipo:'crea',regole:r,importo:r.minimo});
      ids.push(id);
      await sala.invia(b,{richiesta:richiesta(),tipo:'siedi',id,importo:r.massimo});
      for(const p of [a,b])await sala.invia(p,{richiesta:richiesta(),tipo:'pronto',id});
      await sala.invia(a,{richiesta:richiesta(),tipo:'inizia',id});
    }
    const prima=gruppi.map(([a])=>sala.vista(a.id)!.mano);
    assert(prima.every(h=>h?.handId));
    await sala.ferma();
    sala=crea();await sala.avvia();
    for(const [i,[a,b]] of gruppi.entries()){
      sala.presenza(a.id,true);sala.presenza(b.id,true);
      const q=sala.vista(a.id)!;
      assert.equal(q.id,ids[i]);
      assert.equal(q.mano!.handId,prima[i]!.handId);
      assert.deepEqual(q.mano!.players.map(p=>p.holeCards),prima[i]!.players.map(p=>p.holeCards));
      assert.equal(q.mano!.players.filter(p=>p.holeCards?.length).length,1);
    }
  }finally{await sala.ferma();rmSync(radice,{recursive:true,force:true});}
});
