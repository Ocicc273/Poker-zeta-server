import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {randomUUID} from 'node:crypto'
import {mkdtempSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {servizio,calcola} from './servizio.js'
import {matrice,prezza,esito,stima,backtest} from './modello.js'
import {prenota,normalizza,scegli,sincronizzatore,type Evento,type KV} from './api.js'

export async function verifica(){
 const g=86400000,t0=Date.UTC(2034,1,1)
 for(const x of [.16,1.3,4.5])for(const y of [.16,1.6,4.5]){
   const m=matrice(x,y);assert(Math.abs(1-m.p.flat().reduce((s,z)=>s+z,0))<1e-12)
 }
 const gare=Array.from({length:80},(_,i)=>({id:String(i),inizio:t0-(81-i)*g,casa:'A',ospite:'B',a:i%4,b:i%3,h:0,k:0}))
 const t=stima(gare,'A','B',t0)!
 assert.deepEqual(t,stima([...gare,{...gare[0],inizio:t0,a:90}],'A','B',t0))
 const p=prezza(t),pr=(id:string)=>p.find(x=>x.id===id)!.probabilita
 assert(Math.abs(pr('F:1')+pr('F:X')+pr('F:2')-1)<1e-10)
 assert(Math.abs(pr('C:F_1:O_T_0.5')-pr('F:1'))<1e-10)
 assert.equal(p.length,new Set(p.map(x=>x.id)).size)
 assert.equal(esito('R:1:0',{a:1,b:0}),2)
 assert.equal(esito('D:1',{a:1,b:1}),0)
 assert.equal(esito('H:1:-1',{a:1,b:1}),-1)
 assert.equal(esito('H:1:1',{a:0,b:0}),1)
 assert.equal(esito('PT:F:X',{a:3,b:1}),null)
 assert.equal(esito('PF:X:1',{a:2,b:1,h:1,k:1}),2)
 assert.equal(calcola(4,[{quota:2000,esito:-1},{quota:2000,esito:1}]).lordo,3)
 assert(backtest(gare)!.n>20)
 const C=scegli([{country:{name:'Italy'},league:{name:'Serie A',id:987},seasons:[{current:true,year:2033}]}])[0]
 const r=normalizza({league:{id:987,season:2033},fixture:{id:1,timestamp:t0/1000,status:{short:'PEN'}},teams:{home:{name:'A'},away:{name:'B'}},goals:{home:4,away:2},score:{fulltime:{home:1,away:1}}},C,t0+g)
 assert.equal(r!.gol!.a,1)
 const cache=new Map(),kv:KV={get:x=>cache.get(x),put:(x,y)=>cache.set(x,y),salva:async()=>{}}
 const giorno=(i:number)=>{
  for(const [voce,n] of Object.entries({calendari:20,statistiche:15,risultati:40,mirate:10,diagnostica:5}))for(let j=0;j<n;j++)prenota(kv,t0+i*g,'test',voce)
  assert.equal(kv.get('budget').usate,90)
  assert.throws(()=>prenota(kv,t0+i*g,'test','risultati'))
 }
 for(let i=0;i<30;i++)giorno(i)
 let chiamate=0
 cache.clear()
 const mock=async()=>{chiamate++;return Response.json({response:{subscription:{plan:'free',active:true},requests:{limit_day:100,current:90}}})}
 const ciclo=sincronizzatore(kv,()=>[],'solo-fixture',mock)
 await Promise.all(Array.from({length:10},()=>ciclo()))
 assert.equal(chiamate,1)
 // Un solo rinnovo dopo il cambio di trasporto, nessuna richiesta per utente, neanche dopo riapertura.
 cache.clear()
 kv.put('stato',{msg:'Chiave rifiutata',errore:true,prossimo:Date.now()+3600000})
 kv.put('profiloHTTP','api-sports-v3-diretto')
 let tentativi=0
 const rifiuto:typeof fetch=async(_input,init)=>{
   tentativi++
   assert.deepEqual(Object.keys(init!.headers!),['x-apisports-key'])
   return Response.json({errors:{token:'invalid key'},response:[]})
 }
 for(let i=0;i<2;i++)await sincronizzatore(kv,()=>[],'solo-fixture',rifiuto)()
 assert.equal(tentativi,1)
 assert.equal(kv.get('stato').msg,'Chiave rifiutata')
 assert.equal(kv.get('budget').voci.diagnostica,1)
 cache.clear()
 const dir=mkdtempSync(join(tmpdir(),'prova-pz4-'))
 let db=new DatabaseSync(join(dir,'fixture.sqlite'))
 try{
  db.exec('CREATE TABLE prova_credito(utente TEXT PRIMARY KEY,saldo INTEGER,revisione INTEGER);CREATE TABLE l2_ricevute(u TEXT,k TEXT,g TEXT,t INTEGER,d INTEGER,a INTEGER,s INTEGER,n TEXT, PRIMARY KEY(u,k))')
  const prepara=db.prepare('INSERT INTO prova_credito VALUES(?,?,0)')
  for(let i=0;i<1000;i++)prepara.run(String(i),100)
  let adesso=t0
  const c={leggi:(u:string)=>Number(db.prepare('SELECT saldo FROM prova_credito WHERE utente=?').get(u)?.saldo),pausa:(u:string)=>u==='1'?t0+100:0}
  const apri=()=>servizio(db,c,async()=>{},'privato','fixture',()=>adesso)
  let s=apri()
  const calendario:Evento[]=[]
  for(let i=0;i<20;i++){
   const gioco={lega:i,stagione:2033,campionato:'Prova '+i,paese:'TEST',letto:t0,casa:'A',ospite:'B'}
   for(const g of gare)calendario.push({...gioco,id:i+'-'+g.id,inizio:g.inizio,stato:'Terminato',gol:g})
   calendario.push({...gioco,inizio:t0+g,id:'p'+i,stato:'Programmato'})
  }
  s.k.put('eventi',calendario);s.k.put('stato',{msg:'fixture',ultimo:t0,prossimo:t0+g})
  const richiesta=(u:string,d:any={})=>s.consulta(u,{pz:1,...d}) as Promise<any>
  await assert.rejects(richiesta('0',{azione:'diagnostica'}))
  const v=await richiesta('0')
  const righe=v.eventi.filter((x:any)=>x.mercati?.length).map((x:any)=>({evento:x.id,inizio:x.inizio,versione:x.versione,mercato:'F:1',quota:x.mercati.find((x:any)=>x.id==='F:1').quota}))
  assert.equal(righe.length,20)
  const base={azione:'calcola',id:randomUUID(),posta:2,righe:righe.slice(0,1)}
  assert((await richiesta('1',base)).errore)
  assert((await richiesta('0',{...base,righe:[righe[0],righe[0]]})).errore)
  assert((await richiesta('0',{...base,righe:[{...righe[0],quota:9000}]})).errore)
  assert((await richiesta('0',{...base,righe:righe.slice(0,11)})).errore)
  assert((await richiesta('0',{...base,righe:righe.slice(0,10)})).preventivo)
  adesso+=200
  let aperture=0
  for(let i=0;i<1000;i++){
   const u=String(i)
   for(let j=0;j<10;j++){assert.equal((await richiesta(u)).saldo,100);aperture++}
   const d={...base,id:randomUUID(),righe:i%2?[righe[i%20],righe[(i+1)%20]]:[righe[i%20]]}
   const preventivo=(await richiesta(u,d)).preventivo
   const ordine={...d,azione:'conferma',consenso:true,lordo:preventivo.lordo}
   for(let j=0;j<2;j++)assert.equal((await richiesta(u,ordine)).saldo,98)
  }
  assert(!s.k.get('budget'))
  db.close();db=new DatabaseSync(join(dir,'fixture.sqlite'));s=apri()
  adesso+=g+6000000
  assert((await richiesta('0',base)).errore)
  const lista=s.k.get('eventi') as Evento[]
  for(const e of lista.filter(x=>x.id.startsWith('p'))){
   e.stato=e.id==='p0'?'Annullato':e.id==='p1'?'Rinviato':'Terminato'
   if(e.stato==='Terminato')e.gol={...gare[0],a:0,b:1}
  }
  s.k.put('eventi',lista)
  s.aggiornaSchede()
  assert.equal(c.leggi('0'),100);assert.equal(c.leggi('2'),98)
  for(const e of lista.filter(x=>x.id.startsWith('p')&&x.gol)){e.gol!.a=2;e.verificato=adesso}
  adesso+=4*g
  s.aggiornaSchede();s.aggiornaSchede()
  assert(c.leggi('2')>100)
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM l2_ricevute').get()?.n,2000)
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM pz4_schede WHERE aperta=1').get()?.n,0)
  console.info('PZ4 test OK',aperture,1000,20,30,p.length,2000)
 }finally{db.close();rmSync(dir,{recursive:true,force:true})}
}

await verifica()
