import {DatabaseSync} from "node:sqlite"
import {randomUUID} from "node:crypto"
import {test} from "node:test"
import assert from "node:assert/strict"
import {servizio} from "./servizio.js"
import {fonteProva} from "./calendario-r3.js"
const ora0=Date.parse('2026-03-29T00:55:30Z')
function ambiente(){
 const db=new DatabaseSync(":memory:")
 db.exec("CREATE TABLE prova_credito(utente TEXT PRIMARY KEY,saldo INTEGER,revisione INTEGER);CREATE TABLE l2_ricevute(u TEXT,k TEXT,g TEXT,t INTEGER,d INTEGER,a INTEGER,s INTEGER,n TEXT, PRIMARY KEY(u,k));INSERT INTO prova_credito VALUES ('test',27536,0)")
 let tempo=ora0
 const c={leggi:()=>Number(db.prepare("SELECT saldo FROM prova_credito").get()?.saldo),pausa:()=>0}
 const avvia=(prova=true)=>servizio(db,c,async()=>{},'','',()=>tempo,true,prova)
 let s=avvia()
 const invia=async(d:object={})=>s.consulta('test',{azione:'lista',pz:1,virtuali:false,sala:'virtuali' in d && d.virtuali?'virtual':'sport',...d}) as Promise<any>
 return {invia,db,leggi:c.leggi,ora:(t:number)=>{tempo=t},riapri:()=>{s=avvia()},avvia}
}
const partita=(e:any)=>{
 const q=e.mercati[0]
 return {evento:e.id,mercato:q.id,quota:q.quota,versione:e.versione,inizio:e.inizio}
}
test('Singola, multipla, rimborso, ricevute, storico separato e riapertura con scadenza superata',async()=>{
 const {invia,leggi,db,ora,riapri}=ambiente()
 const v=await invia()
 assert(v.collaudo && v.simulato && v.eventi.every((e:any)=>e.fonte===fonteProva))
 const future=v.eventi.filter((e:any)=>!!e.versione)
 assert.equal(future.length,15)
 assert.equal(new Set(future.map((e:any)=>e.lega)).size,3)
 for(const gara of future){
   assert(!gara.gol && gara.scade===gara.inizio)
   assert(gara.mercati.some((m:any)=>m.id==="F:1X")&&gara.mercati.some((m:any)=>m.id==="O:T:2.5"))
 }
 const annullata=future.find((e:any)=>Number(e.id.slice(4))%9===1)
 const singola=[partita(annullata)], multipla=future.filter((e:any)=>e!==annullata).slice(0,3).map(partita)
 let ultimo:any
 for(const righe of [singola,multipla]){
   const richiesta={id:randomUUID(),posta:4,righe,azione:"calcola"}
   const q=await invia(richiesta)
   assert(q.preventivo)
   const m={...richiesta,azione:'conferma',lordo:q.preventivo.lordo,consenso:true}
   const [a,b]=await Promise.all([invia(m),invia(m)])
   assert.equal(a.ricevuta.id,b.ricevuta.id)
   assert(a.storico[0].movimenti[0].addebito===4)
   assert((await invia({...m,virtuali:true})).errore)
   ultimo=m
 }
 assert.equal(leggi(),27528)
 assert.equal((await invia({virtuali:true})).storico.length,0)
 riapri()
 ora(ora0+90*60*1000)
 const r=await invia(ultimo)
 assert.equal(r.storico[1].finale,4)
 assert.equal(r.storico[1].righe[0].stato,'Rimborso')
 assert.equal(r.storico[0].movimenti.length,2)
 assert.equal(r.saldo,r.storico[0].finale+27532)
 assert.equal(leggi(),r.saldo)
 assert.equal(db.prepare('SELECT count(*) n FROM l2_ricevute').get()?.n,4)
 db.close()
})
test('Nessuna scorciatoia tra fonti, nessun addebito su quota mutata o confine di scadenza',async()=>{
 const {invia,leggi,db,ora,avvia}=ambiente()
 const soloCache=avvia(false)
 assert.equal((await soloCache.consulta('test',{pz:1}) as any).eventi.length,0)
 await assert.rejects(invia({sala:"virtual"}),/Sala incompatibile/)
 const evento=(await invia()).eventi.find((e:any)=>e.versione)
 const primo=partita(evento)
 const secondo=partita((await invia({virtuali:true})).eventi.find((e:any)=>e.versione))
 const m={id:randomUUID(),posta:2,azione:"calcola"}
 for(const righe of [[{...primo,quota:primo.quota+2}],[{...primo,inizio:primo.inizio+1}],[primo,secondo],[primo,primo]]){
   assert((await invia({...m,righe})).errore)
 }
 const prev=await invia({...m,righe:[primo]})
 ora(primo.inizio)
 assert((await invia({...m,righe:[primo],azione:"conferma",consenso:true,lordo:prev.preventivo.lordo})).errore)
 assert.equal(leggi(),27536)
 db.close()
})
