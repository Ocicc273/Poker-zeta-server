import {DatabaseSync} from "node:sqlite"
import {randomUUID} from "node:crypto"
import assert from "node:assert/strict"
import {servizio} from "./servizio.js"
import {garaPZ} from "./virtuali.js"
const db=new DatabaseSync(":memory:")
db.exec("CREATE TABLE prova_credito(utente TEXT PRIMARY KEY,saldo INTEGER,revisione INTEGER);CREATE TABLE l2_ricevute(u TEXT,k TEXT,g TEXT,t INTEGER,d INTEGER,a INTEGER,s INTEGER,n TEXT, PRIMARY KEY(u,k));INSERT INTO prova_credito VALUES ('test',27536,0)")
let ora=Date.now()
const c={leggi:()=>Number(db.prepare("SELECT saldo FROM prova_credito").get()?.saldo),pausa:()=>0}
const apri=()=>servizio(db,c,async()=>{},'','',()=>ora)
async function test(){
 let s=apri()
 const apriLista=async(d:object={})=>s.consulta('test',{azione:'lista',pz:1,virtuali:true,...d}) as Promise<any>
 const v=await apriLista(),eventi=v.eventi.filter((x:any)=>x.stato==='Programmato').slice(0,3)
 assert.equal(new Set(eventi.map((e:any)=>e.tipo)).size,3)
 const righe=eventi.map((e:any)=>{
 assert(!e.ordine&&!e.gol&&!e.reti)
 const q=e.mercati[0]
 return {evento:e.id,mercato:q.id,quota:q.quota,versione:e.versione,inizio:e.inizio}
 })
 const richiesta={id:randomUUID(),posta:4,righe,azione:"calcola"}
 const q=await apriLista(richiesta)
 assert(q.preventivo)
 assert.equal(c.leggi(),27536)
 const m={...richiesta,azione:'conferma',lordo:q.preventivo.lordo,consenso:true}
 assert((await apriLista({...m,virtuali:false})).errore)
 await Promise.all([apriLista(m),apriLista(m)])
 assert.equal(c.leggi(),27532)
 s=apri()
 ora+=360000
 const r=await apriLista()
 assert.equal(r.storico.length,1)
 assert.equal(c.leggi(),27532+r.storico[0].finale)
 for(const x of righe){
  const g=garaPZ(x.evento,ora,s.k.get('vp1-seme'))!
  const finale=r.eventi.find((e:any)=>e.id===x.evento)
  assert.deepEqual(g.ordine??g.gol,finale.ordine??finale.gol)
 }
 assert((await apriLista({...m,id:randomUUID()})).errore)
 await apriLista(m)
 assert.equal(db.prepare('SELECT count(*) n FROM l2_ricevute').get()?.n,2)
 console.log('Virtuali OK',eventi.map((e:any)=>[e.tipo,e.mercati.length]))
}
test().catch(e=>{console.error(e);process.exitCode=1})
