// Il maxischermo della sala: sempre la gara del servizio, mai un esito in anticipo.
import test from 'node:test'
import assert from 'node:assert/strict'
import {palinsesto,tabellone} from './virtuali.js'

const da=Date.parse('2030-03-01T10:00:00Z'),seme='seme-di-prova'
const foto=(t:number,s=seme)=>tabellone(palinsesto(t,s).eventi,t)
const campi=['casa','corridori','id','inizio','ospite','stato','tipo']

test('Tabellone · due ore di rotazione, una gara al minuto e nessun esito futuro',()=>{
 const viste=new Set<string>()
 for(let t=da;t<da+7200000;t+=1000){
  const {ora,eventi}=foto(t)
  assert.equal(ora,t)
  const corse=eventi.filter(e=>e.stato==='In corso'),chiuse=eventi.filter(e=>e.stato==='Terminato'),attese=eventi.filter(e=>e.stato==='Programmato')
  assert(corse.length<=1&&chiuse.length===1&&attese.length===5)
  for(const e of attese){
   assert(e.inizio>t)
   assert.deepEqual(Object.keys(e).sort().filter(k=>!campi.includes(k)),[],'campo di troppo prima del via')
  }
  assert(attese.every((e,i)=>!i||e.inizio-attese[i-1].inizio===60000))
  // La gara in corso è quella partita all'ultimo minuto, con la sequenza e la sua fine.
  for(const e of corse){
   assert.equal(e.inizio,Math.floor(t/60000)*60000)
   assert(e.diretta&&e.diretta.fine>t&&!e.gol&&!e.ordine&&!e.reti)
   viste.add(e.id)
  }
  if(!corse.length)assert.equal(chiuse[0].inizio,Math.floor(t/60000)*60000,'fra le gare resta l’ultimo risultato')
  const u=chiuse[0]
  assert(u.tipo?u.ordine?.length===4:u.reti?.length===u.gol!.a+u.gol!.b)
 }
 assert.equal(viste.size,120)
})

test('Tabellone · prima del via il seme non trapela',()=>{
 for(let i=0;i<30;i++){
  const t=da+i*60000-1,a=foto(t).eventi.filter(e=>e.stato==='Programmato'),b=foto(t,'altro').eventi.filter(e=>e.stato==='Programmato')
  assert.deepEqual(a,b)
 }
})

test('Tabellone · chi entra al secondo dodici riceve la stessa gara, con il suo via',()=>{
 for(let i=0;i<6;i++){
  const a=foto(da+i*60000).eventi.find(e=>e.stato==='In corso')!,b=foto(da+i*60000+12000).eventi.find(e=>e.stato==='In corso')!
  assert.deepEqual(a,b)
  assert.equal(a.inizio,da+i*60000)
 }
})
