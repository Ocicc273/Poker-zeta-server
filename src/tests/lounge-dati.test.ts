import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { Avviso } from '../lounge/regole.js';
import { ActionType } from '../engine/index.js';
import { Lounge, type Archivio, type Scrittura } from '../lounge/servizio.js';
import { ambiente, base } from './lounge.test.js';

test(
  'Lounge · PostgreSQL isolato, atomicità, ripetizione dopo timeout, ripartenza e chiusura',
  { skip: !process.env.PGLITE_MODULE },
  async () => {
    const { PGlite } = await import(pathToFileURL(process.env.PGLITE_MODULE!).href);
    const db = new PGlite();
    try {
      await db.exec(`create role anon; create role authenticated; create role service_role;
      create table public.wallets(user_id uuid primary key,z_coins bigint not null check(z_coins>=0));
      create table public.wallet_transactions(id bigserial primary key,user_id uuid,currency text,amount bigint,reason text);`);
      await db.exec(readFileSync(new URL('../../staging/lounge.sql', import.meta.url), 'utf8'));
      let nodo = randomUUID(),
        perdi = true;
      const esegui = async (azione: string, dati: unknown, owner = nodo) => {
        return (
          await db.query('select public.pz_lounge_7($1,$2,$3::jsonb) r', [
            azione,
            owner,
            JSON.stringify(dati),
          ])
        ).rows[0].r;
      };
      let ultimo!: Scrittura;
      const arch: Archivio = {
        monete: true,
        apri: () => esegui('apri', {}),
        async salva(v) {
          ultimo = structuredClone(v);
          try {
            await esegui('salva', v);
          } catch (err) {
            throw new Avviso((err as Error).message);
          }
          if (perdi) {
            perdi = false;
            throw Error('Risposta persa');
          }
        },
      };
      const { persone: p, invia, v, sala, passa } = ambiente(arch);
      const saldo = async (i: number) =>
        Number((await db.query('select z_coins from wallets where user_id=$1', [p[i]!.id])).rows[0].z_coins);
      for (const persona of p) await db.query('insert into wallets values ($1,5000)', [persona.id]);
      await db.exec('set role authenticated');
      await assert.rejects(esegui('apri', {}), /permission denied/);
      await assert.rejects(db.exec('select * from pz_lounge.banchi'), /permission denied/);
      await db.exec('reset role');
      await sala.avvia();
      const crea = {
        tipo: 'crea',
        regole: { ...base, valuta: 'z_coins' },
        importo: 2600,
        richiesta: randomUUID(),
      };
      await assert.rejects(invia(0, crea), /Conferma/);
      assert.equal(await saldo(0), 2400);
      assert(sala.ha(p[0]!.id));
      const originale = structuredClone(ultimo);
      await passa(200);
      const id = await invia(0, crea);
      assert.equal(await saldo(0), 2400);
      assert.equal(v(0).id, id);
      await assert.rejects(invia(1, { tipo: 'siedi', id, importo: 7500 }), /saldo/);
      assert.equal(v(0).posti.length, 1);
      assert.equal(await saldo(1), 5000);
      await assert.rejects(esegui('salva', { ...ultimo, autore: p[0]!.id }), /ingresso/);
      await invia(1, { tipo: 'siedi', id, importo: 3500 });
      for (const i of [0, 1]) await invia(i, { tipo: 'pronto', id });
      await invia(0, { tipo: 'inizia', id });
      const h = v(0);
      const obsoleto = nodo;
      nodo = randomUUID();
      const b = new Lounge({ ora: () => 4000, archivio: arch });
      await b.avvia();
      await assert.rejects(esegui('salva', ultimo, obsoleto), /processo scaduto/);
      b.presenza(p[0]!.id, true);
      assert.deepEqual(b.vista(p[0]!.id)!.mano!.players[0]!.holeCards, h.mano!.players[0]!.holeCards);
      await b.invia(p[0]!, { tipo: 'esci', richiesta: randomUUID(), id });
      assert.equal(await saldo(0), 2400);
      await b.invia(p[0]!, {
        tipo: 'azione',
        richiesta: randomUUID(),
        id,
        mano: h.mano!.handId!,
        versione: h.versione,
        azione: ActionType.Fold,
      });
      assert.equal(await saldo(0), 4940);
      await b.invia(p[1]!, { tipo: 'esci', richiesta: randomUUID(), id });
      assert.equal(await saldo(1), 5060);
      assert.equal(await esegui('salva', ultimo), true);
      assert.equal(await saldo(1), 5060);
      await assert.rejects(esegui('salva', originale), /ripetizione/);
      assert.equal((await db.query('select * from wallet_transactions')).rows.length, 4);
      assert.equal((await db.query('select * from pz_lounge.posti')).rows.length, 0);
      assert.deepEqual(await arch.apri(), []);
      // Il gioco a fiches non tocca il wallet neppure con l'archivio abilitato.
      const demo = await b.invia(p[0]!, {
        tipo: 'crea',
        regole: base,
        importo: 10000,
        richiesta: randomUUID(),
      });
      await b.invia(p[0]!, { tipo: 'esci', id: demo, richiesta: randomUUID() });
      assert.equal((await db.query('select * from wallet_transactions')).rows.length, 4);
    } finally {
      await db.close();
    }
  },
);
