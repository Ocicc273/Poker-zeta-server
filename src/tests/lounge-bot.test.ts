import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { base, richiesta, giocatore } from './lounge.test.js';
import { regole, catalogo } from '../lounge/regole.js';
import { Lounge, memoria } from '../lounge/servizio.js';
import { allenamento } from '../lounge/allenamento.js';
import type { Regole, Richiesta } from '../lounge/protocol.js';
import { ActionType } from '../engine/index.js';
import { BOT_THINK_MS } from '../game/bot-config.js';
import { avversariLocali } from '../config/avversari.js';

const privata: Regole = { ...base, numero: 4, privata: true, bot: 2 };

test('Bot · niente saldi, partite pubbliche o gare. L’host conserva almeno un posto', () => {
  assert.equal(avversariLocali({ PZ_LOUNGE_7: 'practice' }), false);
  assert.throws(() => avversariLocali({ PZ_LOUNGE_7: 'economia-test', PZ_LOUNGE_BOT_7: 'practice' }));
  assert.throws(() => avversariLocali({ PZ_LOUNGE_7: 'practice', PZ_LOUNGE_BOT_7: '1' }));
  assert.equal(avversariLocali({ PZ_LOUNGE_7: 'practice', PZ_LOUNGE_BOT_7: 'practice' }), true);
  assert.throws(() => new Lounge({ archivio: { ...memoria(), monete: true }, automatici: true }));
  assert.equal(catalogo(false).massimoBot, undefined);
  assert.equal(catalogo(true, false, true).massimoBot, undefined);
  assert.throws(() => regole(privata, false));
  assert.throws(() => regole(privata, true, false, true));
  for (const patch of [
    { bot: 0 },
    { bot: '2' },
    { bot: 2.5 },
    { bot: 6 },
    { posti: 2 },
    { numero: 1 },
    { privata: false },
    { modo: 'sng' },
    { modo: 'torneo' },
    { valuta: 'z_coins' },
  ]) {
    assert.throws(() => regole({ ...privata, ...patch } as Regole, false, false, true));
  }
});
for (const variante of ['omaha', 'holdem'] as const)
  test('Bot · ' + variante + ' e persistenza delle carte, nessuna nuova mano senza persone', async () => {
    let t = 1000;
    const dir = await mkdtemp(join(tmpdir(), 'lounge-bot-'));
    const ora = () => t;
    const apri = (automatici: boolean) =>
      new Lounge({ automatici, ora, archivio: allenamento(join(dir, 'tavoli.sqlite'), ora) });
    let sala = apri(true);
    try {
      await sala.avvia();
      const host = giocatore(),
        bot = variante === 'omaha' ? 5 : 1;
      const persone = sala.elenco(host.id).catalogo.massimoBot;
      assert.equal(persone, 7);
      sala.presenza(host.id, true);
      const invia = (q: object) => sala.invia(host, { richiesta: richiesta(), ...q } as Richiesta);
      const vista = () => sala.vista(host.id)!;
      const id = await invia({ tipo: 'crea', importo: 3550, regole: { ...privata, bot, variante } });
      const posti = vista().posti;
      assert.equal(posti.length, bot + 1);
      assert.deepEqual([...sala.promemoria(id).keys()], [host.id]);
      assert.equal(posti[0]?.stack,3550);
      assert(posti.slice(1).every(p=>p.bot && p.stack>=privata.minimo && p.stack<=privata.massimo));
      if(privata.minimo!==privata.massimo) assert(new Set(posti.map(p=>p.stack)).size>1);
      const gettoniIniziali=posti.reduce((somma,p)=>somma+p.stack,0);
      const b = posti[1]!;
      assert(b.bot && b.connesso && b.pronto && !b.riserva);
      assert.throws(() => sala.vista(b.id));
      assert.throws(() => sala.presenza(b.id, true));
      await assert.rejects(sala.invia(b, { tipo: 'esci', id, richiesta: richiesta() }));
      await invia({ tipo: 'pronto', id });
      await invia({ tipo: 'inizia', id });
      const mano = vista().mano!;
      assert.equal(mano.players.filter((p) => p.isBot).length, bot);
      assert(
        mano.players.every((p) =>
          p.isBot ? p.holeCards === null : p.holeCards?.length === (variante === 'omaha' ? 4 : 2),
        ),
      );
      if (mano.isYourTurn)
        await invia({
          tipo: 'azione',
          id,
          mano: mano.handId,
          versione: vista().versione,
          azione: ActionType.Call,
        });
      const primo = vista().mano!;
      assert(!primo.isYourTurn && !primo.isHandComplete);
      assert.equal(primo.turnMillisLeft, BOT_THINK_MS);
      await sala.ferma();
      t += 4000;
      sala = apri(false);
      await sala.avvia();
      assert.equal(sala.elenco(host.id).catalogo.massimoBot, undefined);
      assert.deepEqual(vista().mano, primo);
      t += BOT_THINK_MS - 1;
      await sala.aggiorna();
      assert.equal(vista().mano!.log.length, primo.log.length);
      t++;
      await sala.aggiorna();
      assert.equal(vista().mano!.log.length, primo.log.length + 1);
      for (let i = 0; i < 60 && !vista().mano!.isHandComplete; i++) {
        const m = vista().mano!;
        t += m.turnMillisLeft!;
        await sala.aggiorna();
      }
      assert(vista().mano!.isHandComplete);
      assert.equal(
        vista().posti.reduce((sum, p) => sum + p.stack, 0),
        gettoniIniziali,
      );
      t += 7000;
      await sala.aggiorna();
      assert.equal(vista().mano!.handId, mano.handId);
      assert.equal(vista().partenza, undefined);
      t += 121000;
      await sala.aggiorna();
      assert(!sala.ha(host.id) && !sala.ha(b.id));
      assert.equal(sala.vista(host.id), null);
    } finally {
      await sala.ferma();
      await rm(dir, { recursive: true, force: true });
    }
  });
test('Bot · partite parallele, l’host passa soltanto a una persona e chiude con l’ultima', async () => {
  const sala = new Lounge({ contemporanee: 2, automatici: true });
  await sala.avvia();
  const a = giocatore(),
    b = giocatore(),
    c = giocatore();
  for (const p of [a, b, c]) sala.presenza(p.id, true);
  const crea = (p: typeof a) =>
    sala.invia(p, { tipo: 'crea', richiesta: richiesta(), regole: privata, importo: 3850 });
  const [id, altro] = await Promise.all([crea(a), crea(c)]);
  const bot = sala.vista(a.id)!.posti[1]!.id;
  assert.notEqual(sala.vista(c.id)!.posti[1]!.id, bot);
  await sala.invia(b, {
    tipo: 'siedi',
    id,
    codice: sala.vista(a.id)!.codice,
    richiesta: richiesta(),
    importo: 4700,
  });
  await sala.invia(a, { tipo: 'esci', id, richiesta: richiesta() });
  assert.equal(sala.vista(b.id)!.host, b.id);
  assert.equal(sala.vista(b.id)!.posti.find((p) => p.id === b.id)!.stack, 4700);
  await sala.invia(b, { tipo: 'esci', id, richiesta: richiesta() });
  assert(!sala.ha(bot));
  assert.equal(sala.vista(c.id)!.id, altro);
  await sala.ferma();
});

test('Invitati · posto della CPU riservato, annullato e ripreso su disco fino al cambio mano', async () => {
  let t = 1000;
  const dir = await mkdtemp(join(tmpdir(), 'lz-subentro-'));
  const ora = () => t;
  const apri = () => new Lounge({ automatici: true, ora, archivio: allenamento(join(dir, 'tavoli.sqlite'), ora) });
  let sala = apri();
  try {
    await sala.avvia();
    const [host, nuovo, altro, estraneo] = [giocatore(),giocatore(),giocatore(),giocatore()] as const;
    const agisci = (io:typeof host, q:object)=>sala.invia(io,{richiesta:richiesta(),...q} as Richiesta);
    for(const io of [host,nuovo,altro,estraneo]) sala.presenza(io.id,true);
    const id=await agisci(host,{tipo:'crea',importo:3550,regole:{...privata,bot:5,soloInvitati:true}});
    const vista = () => sala.vista(host.id)!;
    const codice=vista().codice!;
    const accedi={tipo:'siedi',id,codice,importo:4150};
    assert.equal(vista().presenti,6);
    await assert.rejects(agisci(estraneo,accedi),/invito/i);
    await agisci(host,{tipo:'autorizza',id,per:altro.id});
    await agisci(altro,{...accedi,importo:3200});
    assert.equal(vista().posti.filter(p=>p.bot).length,4);
    assert.equal(sala.vista(altro.id)?.subentro,undefined);
    for (const io of [host,altro]) await agisci(io,{tipo:'pronto',id});
    await agisci(host,{tipo:'inizia',id});
    const mano = vista().mano!;
    const prenota=async()=>{
      await agisci(host,{tipo:'autorizza',id,per:nuovo.id});
      const q = {...accedi,richiesta:richiesta()};
      const primo=agisci(nuovo,q);
      await assert.rejects(agisci(nuovo,q),/già in corso/);
      assert.equal(await primo,id);
      assert.equal(await agisci(nuovo,q),id);
      const s=sala.vista(nuovo.id)!;
      assert.equal(s.subentro?.stack,4150);
      assert.equal(s.mano?.players.some(p=>p.playerId===nuovo.id),false);
      assert(s.mano?.players.every(p=>p.holeCards === null));
      assert(vista().posti.find(p=>p.posto===s.subentro!.posto)?.bot);
      assert.equal(vista().presenti,6);
      assert.equal(vista().cpuDisponibili,3);
      assert.equal(vista().mano?.handId,mano.handId);
      assert.equal(vista().subentro,undefined);
      assert.deepEqual(vista().mano?.players,mano.players);
      await assert.rejects(agisci(nuovo,{tipo:'crea',regole:privata,importo:4150}),/chiudi/i);
    };
    await prenota();
    await agisci(nuovo,{tipo:'esci',id});
    assert(!sala.ha(nuovo.id));
    assert.equal(vista().cpuDisponibili,4);
    await prenota();
    await agisci(nuovo,{tipo:'pronto',id});
    const attesa=sala.vista(nuovo.id)!.subentro!;
    assert(attesa.pronto);
    await sala.ferma();
    t+=500;
    sala=apri();
    await sala.avvia();
    for(const io of [host,nuovo,altro]) sala.presenza(io.id,true);
    assert.deepEqual(sala.vista(nuovo.id)?.subentro,attesa);
    for(let i=0;i<80 && !vista().mano!.isHandComplete;i++) {
      t+=vista().mano!.turnMillisLeft!+1;
      await sala.aggiorna();
    }
    assert(vista().mano!.isHandComplete);
    const arriva=sala.vista(nuovo.id)!;
    assert.equal(arriva.subentro,undefined);
    const posto=arriva.posti.find(p=>p.id===nuovo.id)!;
    assert.equal(posto.stack,4150);
    assert.equal(posto.posto,attesa.posto);
    assert.equal(posto.bot,undefined);
    assert.equal(arriva.mano?.players.find(p=>p.playerId===nuovo.id)?.holeCardCount,0);
    t+=7000;
    await sala.aggiorna();
    const dopo=sala.vista(nuovo.id)!.mano!;
    assert.notEqual(dopo.handId,mano.handId);
    assert.equal(dopo.players.find(p=>p.playerId===nuovo.id)?.holeCards?.length,2);
    assert(dopo.players.filter(p=>p.playerId!==nuovo.id).every(p=>p.holeCards===null));
  } finally {
    await sala.ferma();
    await rm(dir,{recursive:true,force:true});
  }
});
