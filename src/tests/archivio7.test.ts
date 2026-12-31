import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { banco, attendi } from './partita-locale.js';
import { configurazione } from '../config/postgres7.js';

test('Archivio 7 · solo server PostgreSQL dedicato', () => {
  assert.throws(() =>
    configurazione('postgres://pz:abc@127.0.0.1/pz7_archivio_prove', false),
  );
  assert.throws(() =>
    configurazione('postgres://pz:abc@127.0.0.1/ufficiale', true),
  );
  assert.throws(() =>
    configurazione('postgres://pz:abc@localhost/pz7_archivio_prove', false),
  );
});
test('Archivio 7 · ripartenza, account separati, pass album, supporto e simulazione', async () => {
  const origin = 'https://prova.pz.invalid';
  const dir = mkdtempSync(join(tmpdir(), 'test7-'));
  const deposito = process.env.TEST_PG7;
  if (deposito && new URL(deposito).hostname !== '127.0.0.1')
    throw Error('Solo PostgreSQL locale.');
  const tester = randomUUID();
  const b = await banco(() => 0, {
    percorso: '',
    etichetta: '',
    soloAllenamento: origin,
    integrata: true,
    cartella: deposito ? undefined : dir,
    deposito,
    tester,
    vault: true,
  });
  const a = b.apri(randomUUID(), 'Sara', '2026-03-20T00:00:00Z'),
    d = b.apri();
  const scope = (id: string) =>
    createHash('sha256')
      .update('pz6.local:' + id)
      .digest('hex');
  async function invia(
    utente: typeof a,
    canale: string,
    azione: unknown,
    id?: string,
  ) {
    const res = await fetch(b.url + '/permesso/' + canale, {
      method: 'POST',
      headers: {
        origin,
        authorization: 'Bearer ' + utente.token,
        'content-type': 'application/json',
      },
      body: JSON.stringify(canale === 'album' ? scope(id ?? utente.id) : null),
    });
    if (id) {
      assert.equal(res.status, 403);
      return;
    }
    assert.equal(res.status, 200);
    const payload = await res.json();
    const Nodo = WebSocket as typeof WebSocket & {
      new (url: string, opt: { headers: { origin: string } }): WebSocket;
    };
    const ws = new Nodo(
      b.url.replace('http:', 'ws:') + '/socket.io/?EIO=4&transport=websocket',
      {
        headers: { origin },
      },
    );
    const p = '/' + canale + ',';
    let esito: any;
    ws.onmessage = (e) => {
      const x = String(e.data);
      if (x[0] === '0') ws.send('40' + p + JSON.stringify(payload));
      if (x.startsWith('40' + p))
        ws.send('42' + p + '1' + JSON.stringify(['richiesta', azione]));
      if (x.startsWith('43' + p))
        esito = JSON.parse(x.slice(x.indexOf('[')))[0];
    };
    try {
      await attendi(() => !!esito, canale);
      assert.equal(esito.ok, true);
      return esito;
    } finally {
      ws.close();
    }
  }
  try {
    await b.avvia();
    const servizi = (await (await fetch(b.url + '/readyz')).json()) as Record<
      string,
      boolean
    >;
    assert.ok(servizi.archivio && servizi.vault);
    async function abito(
      persona: typeof a,
      richiesta: unknown,
      status = 200,
      reparto = 'guardaroba',
    ) {
      const res = await fetch(b.url + '/permesso/' + reparto, {
        method: 'POST',
        headers: {
          origin,
          authorization: 'Bearer ' + persona.token,
          'content-type': 'application/json',
        },
        body: JSON.stringify(richiesta),
      });
      assert.equal(res.status, status);
      return res.ok ? res.json() : null;
    }
    const riservato = b.apri(tester);
    const dorso = (persona: typeof a, richiesta: unknown, status=200) =>
      abito(persona,richiesta,status,'dorso');
    const primoDorso = {dorSo:'royal-gold',versione:0};
    await dorso(a, primoDorso,403);
    await dorso(d,{dorso:'../royal-gold',versione:0},403);
    await dorso(d,{dorso:'neon-core',versione:0,per:tester},403);
    const nuovoDorso = {dorso:'royal-gold',versione:0};
    const scelto = {dorso:'royal-gold',versione:1};
    assert.deepEqual(await Promise.all([dorso(a,nuovoDorso),dorso(a,nuovoDorso)]),[scelto,scelto]);
    assert.deepEqual(await dorso(a,{dorso:null,versione:0}),{...scelto,conflitto:true});
    assert.deepEqual(await dorso(d,null),{dorso:null,versione:0});
    assert.equal((await dorso(riservato,{dorso:'championship',versione:0})).versione,1);
    const visiera = (persona: typeof a, richiesta: unknown, status=200) =>
      abito(persona,richiesta,status,'visiera');
    await visiera(a,{modello:'ocicc',indossata:true,versione:0,per:tester},403);
    await visiera(a,{modello:'../ocicc',indossata:true,versione:0},403);
    const conCasco = {modelli:['ocicc'],versione:1};
    assert.deepEqual(await visiera(a,{modello:'ocicc',indossata:true,versione:0}),conCasco);
    assert.equal((await visiera(a,{modello:'zena',indossata:true,versione:0})).conflitto,true);
    assert.deepEqual(await visiera(d,null),{modelli:[],versione:0});
    // Zena non è il personaggio scelto da d. La visiera non deve comparire al suo posto.
    assert.equal((await visiera(d,{modello:'zena',indossata:true,versione:0})).versione,1);

    const speciale = await abito(riservato, {
      modello: 'bouncer',
      versione: 0,
    });
    assert.ok(
      speciale.provaModelli.includes('onyx') &&
        speciale.provaModelli.length > 30,
    );
    assert.equal(speciale.modello, 'bouncer');
    assert.equal((await abito(a, null)).provaModelli, undefined);
    await abito(a, { modello: 'bouncer', versione: 0 }, 403);
    await abito(a, { modello: 'onyx', versione: 0 }, 403);
    await abito(d, { modello: 'ocicc', versione: 0 }, 403);
    assert.deepEqual(await abito(a, { modello: 'ocicc', versione: 0 }), {
      versione: 1,
      modello: 'ocicc',
    });
    assert.deepEqual(await abito(a, { modello: 'zena', versione: 0 }), {
      versione: 1,
      modello: 'ocicc',
      conflitto: true,
    });
    await invia(a, 'album', {}, d.id);
    const album = await invia(a, 'album', { azione: 'collega' });
    const oggi = Math.floor(Date.now() / 86400000);
    const voci = [['visita', oggi, [oggi]]];
    await invia(a, 'album', {
      azione: 'unisci',
      edizione: album.edizione,
      voci,
    });
    const giro={tipo:'orbita',posta:2,chiave:randomUUID(),versione:0};
    const sim = await abito(a,giro,200,'gioco');
    assert.equal(sim.ok,true);
    const quote=await abito(a,null,200,'pronostici');
    assert.equal(quote.saldo,sim.stato.punti);
    assert.ok(quote.simulato);
    const partita=quote.eventi.filter((e:{quote?:number[]})=>e.quote).at(-1);
    const schedina={evento:partita.id,inizio:partita.inizio,quota:partita.quote[0],segno:'1',posta:2,chiave:randomUUID()};
    const [primaCopia,secondaCopia]=await Promise.all([1,2].map(()=>abito(a,schedina,200,'pronostici')));
    assert.equal(primaCopia.saldo,quote.saldo-2);
    assert.equal(secondaCopia.saldo,primaCopia.saldo);
    assert.equal((await abito(d,null,200,'estratto')).registro.length,0);
    await invia(a, 'supporto', { azione: 'storico' });
    // Rientro prima della mano, stesso sorteggio e stessa partita.
    const SocketTest = WebSocket as typeof WebSocket & {
      new (url: string, opt: { headers: { origin: string } }): WebSocket;
    };
    async function twister(prima: boolean) {
      const ws = new SocketTest(
        b.url.replace('http:', 'ws:') +
          '/allenamento-7/socket.io/?EIO=4&transport=websocket',
        { headers: { origin } },
      );
      let esito: any;
      ws.onmessage = (e) => {
        const m = String(e.data);
        if (m.startsWith('0'))
          ws.send('40' + JSON.stringify({ token: a.token, twister: 2000 }));
        if (m.startsWith('42')) {
          const [k, v] = JSON.parse(m.slice(2));
          if (k === 'tw:stato' && Boolean(v.view.handId) !== prima) esito = v;
        }
      };
      try {
        await attendi(() => !!esito, 'Twister', 7200);
        return esito;
      } finally {
        ws.close();
      }
    }
    const wsList: WebSocket[] = [];
    const canale = (utente: typeof a, canale: string, opts: object) => {
      const prefix = canale ? '/' + canale + ',' : '';
      const dati: any[] = [];
      const s = new SocketTest(
        b.url.replace('http:', 'ws:') +
          (canale ? '' : '/allenamento-7') +
          '/socket.io/?EIO=4&transport=websocket',
        { headers: { origin } },
      );
      wsList.push(s);
      s.onmessage = (e) => {
        const m = String(e.data);
        if (m.startsWith('0'))
          s.send(
            '40' +
              prefix +
              JSON.stringify({
                ...opts,
                ...(!canale && { token: utente.token }),
              }),
          );
        if (m.startsWith('42' + prefix))
          dati.push(JSON.parse(m.slice(2 + prefix.length)));
      };
      return {
        s,
        dati,
        ultimo: () => (canale==='tavoli-l2'?dati.filter(d=>d[0]==='quadro').at(-1):dati.at(-1))?.[1],
        azione: (nome: string, d: object) =>
          s.send('42' + prefix + JSON.stringify([nome, d])),
      };
    };
    const amici = [a, d, riservato];
    try {
      const invito = { modo: 'invita', ingresso: 2000, banco: 8 };
      const vigila = canale(b.apri(), '', {});
      await attendi(()=>vigila.dati.some(q=>q[0]==='server:lounge-capabilities'),'Collegamento bacheca');
      vigila.azione('tw:bacheca',{});
      const sale = ()=>vigila.dati.filter(q=>q[0]==='tw:sale').at(-1)?.[1];
      await attendi(()=>sale()?.length===2,'Coppia Twister');
      assert.deepEqual(sale().map((q:{n:number})=>q.n),[8,9]);
      const h = canale(a, '', { tris: invito, tenuta: {dorso:'black-diamond',modello:'bouncer'} });
      await attendi(() => !!h.ultimo()?.codice, 'codice tris');
      await attendi(()=>sale()?.[0].stato==='Privato','Targa Twister');
      assert.deepEqual(sale()[0],{n:8,stato:'Privato'});
      const altro=canale(b.apri(),'',{tris:{modo:'coda',ingresso:2000,banco:9}});
      await attendi(()=>sale()?.[1].posti==='1/3','Seconda targa');
      const doppio=canale(b.apri(),'',{tris:{modo:'coda',ingresso:5000,banco:9}});
      await attendi(()=>doppio.dati.some(q=>q[0]==='tw:errore'),'Nessun cambio di quota');
      assert(!JSON.stringify(sale()).includes(h.ultimo().codice));
      altro.s.close();
      doppio.s.close();
      vigila.s.close();
      const entra = { ...invito, modo: 'entra', codice: h.ultimo().codice };
      const gioco = [
        h,
        ...amici.slice(1).map((u) => canale(u, '', { tris: entra })),
      ];
      await attendi(
        () => gioco.every((g) => !!g.ultimo()?.scala),
        'Tre giocatori',
      );
      assert.equal(new Set(gioco.map((g) => g.ultimo().quota)).size, 1);
      assert(gioco.every(g=>g.ultimo().banco===8));
      const round = h.ultimo().round;
      gioco[1].s.close();
      gioco[1] = canale(d, '', { tris: entra });
      await attendi(
        () => gioco.every((g) => !!g.ultimo()?.view?.handId),
        'Prima mano comune',
        7200,
      );
      assert.equal(
        new Set(gioco.map((g) => g.ultimo().view.yourPlayerId)).size,
        3,
      );
      for (const g of gioco) {
        const { view, round: r } = g.ultimo();
        assert.equal(round, r);
        assert.equal(view.players.filter((p: any) => p.isBot).length, 0);
        assert.equal(view.players.filter((p: any) => p.holeCards).length, 1);
        assert.deepEqual(view.players.map((p:any)=>p.tenuta),[
          {modello:'ocicc',dorso:'royal-gold',visiera:true},
          {modello:'giarack',dorso:null},
          {modello:'bouncer',dorso:'championship'}
        ]);
      }
      const indice = gioco.findIndex((g) => g.ultimo().view.isYourTurn);
      const iniziale=gioco[indice].ultimo();
      gioco[indice].s.close();
      await new Promise(resolve=>setTimeout(resolve,148));
      const attivo=gioco[indice]=canale(amici[indice], '', { tris: entra });
      await attendi(()=>!!attivo.ultimo()?.view?.isYourTurn,'Stesso turno dopo la riconnessione');
      assert.equal(attivo.ultimo().round,iniziale.round);
      assert.equal(attivo.ultimo().revisione,iniziale.revisione);
      assert.ok(attivo.ultimo().view.turnMillisLeft<iniziale.view.turnMillisLeft-90);
      assert.deepEqual(attivo.ultimo().view.players,iniziale.view.players);
      const prima = attivo.ultimo().revisione;
      const fold = attivo
        .ultimo()
        .view.availableActions.find(
          (a: any) => a.type.toLowerCase() === 'fold',
        );
      assert.ok(fold);
      attivo.azione('tw:azione', { tipo: fold.type, round, revisione: prima });
      await attendi(
        () => attivo.ultimo().revisione > prima,
        'Turno sincronizzato',
      );
      // A differenza della sola riapertura del socket, qui perdiamo
      // tutto il processo. PG17 rilegge l'archivio privato da zero.
      await attendi(
        () => gioco.every(c => c.ultimo().revisione > prima), 'Fold comunicato ai tre posti',
      );
      const primaDelRiavvio = gioco.map(c=>c.ultimo());
      for (const c of gioco) c.s.close();
      await b.ferma();
      await b.avvia();
      const ripresi = amici.map(u=>canale(u, '', { tris: entra }));
      await attendi(()=>ripresi.every(c=>!!c.ultimo()?.view),'Twister recuperato');
      for (const [i,c] of ripresi.entries()) {
        const ora = c.ultimo(), ex = primaDelRiavvio[i];
        assert.equal(ora.round,ex.round);
        assert.equal(ora.quota,ex.quota);
        assert.equal(ora.banco,8);
        assert.equal(ora.view.handId,ex.view.handId);
        assert.ok(ora.revisione > ex.revisione);
        assert.equal(ora.view.toActPlayerId,ex.view.toActPlayerId);
        assert.ok(ora.view.turnMillisLeft < ex.view.turnMillisLeft);
        assert.deepEqual(ora.view.players,ex.view.players);
        assert.equal(ora.view.players.filter((p:any)=>p.holeCards).length,1);
        assert.ok(!JSON.stringify(ora).includes('"deck"'));
        c.s.close();
      }
      for (const tavolo of ['roulette1', 'blackjack2']) {
        const sedi = await Promise.all(
          amici.map(async (u) =>
            canale(u, 'tavoli-l2', {
              ...(await abito(u, 'tavolo-z', 200, 'vault')),
              tavolo,
            }),
          ),
        );
        await attendi(
          () => sedi.every((v) => v.ultimo()?.posti?.length === 3),
          'Postazioni condivise',
        );
        for(const v of sedi) {
          const s=v.ultimo();
          assert.ok(!('mazzo' in s));
          assert.ok(s.posti.every((p:any)=>typeof p.modello==='string' && !('alias' in p)));
        }
        const prima = sedi[0].ultimo(),
          m = { tipo: 'Punta', chiave:randomUUID(),rev: prima.rev, zona: 'rosso', posta: 2 };
        sedi[0].azione('mossa', m);
        sedi[0].azione('mossa', m);
        await attendi(
          () => sedi[1].ultimo()?.fase === 'puntate',
          'Avvio tavolo',
        );
        assert.equal(
          sedi[0].ultimo().posti.find((p: any) => p.posto === prima.io).punti,
          prima.posti.find((p: any) => p.posto === prima.io).punti - 2,
        );
        sedi[0].s.close();
        sedi[0] = canale(a, 'tavoli-l2', {
          ...(await abito(a, 'tavolo-z', 200, 'vault')),
          tavolo,
        });
        await attendi(
          () => sedi[0].ultimo()?.io === prima.io,
          'Recupero posto',
        );
        if (tavolo.startsWith("roulette")) {
          await attendi(()=>sedi.every(v=>v.ultimo()?.fase==="ruota"),"Inizio rotazione",17000);
          const ruota=sedi[0].ultimo();
          assert.equal(ruota.scade-ruota.inizio,3000)
          assert.equal(ruota.uscito,undefined)
          assert.equal(ruota.posti.find((p:any)=>p.posto===prima.io).punti,prima.posti.find((p:any)=>p.posto===prima.io).punti-2)
          sedi[0].s.close();
          sedi[0] = canale(a, "tavoli-l2", {
            ...(await abito(a,"tavolo-z",200,"vault")),
            tavolo
          });
          await attendi(()=>sedi[0].ultimo()?.fase==="ruota","Recupero durante rotazione",2500)
          assert.equal(sedi[0].ultimo().bersaglio,ruota.bersaglio)
          assert.equal(sedi[0].ultimo().scade,ruota.scade)
        }
        await attendi(
          () =>
            sedi.every((v) =>
              ['turno', 'risultati'].includes(v.ultimo()?.fase),
            ),
          'Scadenza tavolo',
          21000,
        );
        if (
          tavolo.startsWith('blackjack') &&
          sedi[0].ultimo().fase === 'turno'
        ) {
          assert.equal(sedi[1].ultimo().banco.length,1);
          assert.equal(sedi[1].ultimo().gesto,sedi[0].ultimo().gesto);
          sedi[0].azione('mossa', { tipo: 'Stai',chiave:randomUUID(), rev: sedi[0].ultimo().rev });
          await attendi(
            () => sedi.every((v) => v.ultimo().fase === 'risultati'),
            'Esito blackjack', 9000,
          );
        }
        assert.deepEqual(sedi[0].ultimo().storico, sedi[2].ultimo().storico);
        assert.ok(sedi[1].ultimo().storico.length);
        sedi[2].azione('alzati', {});
        await attendi(() => sedi[0].ultimo()?.posti?.length === 2, 'Sedia liberata sulla fine mano');
        for (const g of sedi) g.s.close();
      }
    } finally {
      for (const s of wsList) s.close();
    }
    const intro = await twister(true),
      gioco = await twister(false);
    assert.equal(intro.view.players.length, 3);
    assert.ok(intro.attesa > 0 && intro.scala.includes(intro.quota));
    assert.equal(gioco.round, intro.round);
    assert.equal(gioco.quota, intro.quota);
    assert.equal(gioco.view.twisterMultiplier, intro.quota);
    const baseShop=await abito(a,null,200,'emporio');
    const ordine = {
      azione: 'compra',
      id: 'maze',
      prezzo: 10000,
      revisione: baseShop.revisione,
    };
    const shop = (d: unknown) => abito(a, d, 200, 'emporio');
    const saldo = (await shop(null)).saldo;
    const salotto=(who:typeof a,id:unknown='maze',status=200)=>abito(who,id,status,'salotto');
    assert.deepEqual(await salotto(a), { id:'maze', abilitato:false, prezzo:10000, saldo });
    await salotto(a,'__proto__',403);
    await salotto(a,{id:'maze',utente:d.id},403);
    const esiti = await Promise.all([shop(ordine), shop(ordine)]);
    assert.equal(esiti.filter((x) => x.errore).length, 1);
    const installati = await shop({
      azione: 'installa',
      posto: 2,
      id: 'maze',
      revisione: baseShop.revisione+1,
    });
    assert.equal(installati.saldo, saldo - 10000);
    assert.deepEqual(installati.posti, { maze: 2 });
    assert.deepEqual(
      (await abito(a, null, 200, 'interno')).scaffale,
      installati,
    );
    await b.ferma();
    await b.avvia();
    assert.deepEqual(await shop(null), installati);
    const riposto=await shop({azione:'installa',posto:0,id:'maze',revisione:installati.revisione});
    assert.equal(riposto.posti.maze,0);
    assert.deepEqual(await salotto(a), {id:'maze', abilitato:true, prezzo:10000, saldo:saldo-10000});
    assert.equal((await salotto(d)).abilitato,false);
    await b.ferma();
    await b.avvia();
    assert.equal((await salotto(a)).abilitato,true);
    assert.deepEqual(await shop(null),riposto);
    assert.deepEqual(await dorso(a,null),scelto);
    assert.deepEqual(await visiera(a,null),conCasco);
    assert.deepEqual(await dorso(d,null),{dorso:null,versione:0});
    assert.deepEqual(await dorso(a,{dorso:null,versione:1}),{dorso:null,versione:2});
    assert.deepEqual((await abito(d, null, 200, 'emporio')).posti, {});
    assert.deepEqual(await abito(a, null), { versione: 1, modello: 'ocicc' });
    assert.deepEqual(await abito(d, null), { versione: 0, modello: null });
    assert.deepEqual(
      (await invia(a, 'album', { azione: 'collega' })).voci,
      voci,
    );
    assert.deepEqual((await invia(d, 'album', { azione: 'collega' })).voci, []);
    assert.equal(
      (await abito(a,{tipo:'leggi'},200,'gioco')).stato.versione,
      sim.stato.versione,
    );
    const storico=await abito(a,null,200,'estratto');
    assert.equal(storico.registro.filter((m:{operazione:string})=>m.operazione===giro.chiave).length,1);
    assert.equal((await abito(a,giro,200,'gioco')).stato.punti,storico.saldo);
    assert.equal((await abito(a,null,200,'pronostici')).storico[0].chiave,schedina.chiave);
    assert.equal(storico.saldo,(await shop(null)).saldo);
    assert.equal(b.incassi.length + b.rientri.length, 0);
  } finally {
    await b.fine();
    rmSync(dir, { recursive: true, force: true });
  }
});
