// Seconda serie dei virtuali: quote diverse per ogni gara, mai oltre il valore equo.
import assert from 'node:assert/strict'
import {garaPZ,lavagna,risultatoPZ,forma} from './virtuali.js'
const periodo=180000,primo=Math.floor(Date.parse('2030-01-01T00:00:00Z')/periodo)
const vecchio=Math.floor(Date.parse('2026-12-30T00:00:00Z')/periodo)
const N=9000,quote=[new Set<number>(),new Set<number>(),new Set<number>()]
const conto=new Map<string,{n:number;resa:number;vinte:number;attese:number;varianza:number}>()
for(let n=0;n<N;n++)for(const tipo of [0,1,2]){
 const id='vp1:'+tipo+':'+(primo+n),prima=garaPZ(id,0,'seme')!,righe=lavagna(prima)
 // Prima della partenza nessun indizio sull'esito, e lo stesso listino con ogni seme.
 assert(!prima.ordine&&!prima.gol&&!prima.reti&&!prima.diretta)
 if(n<20)assert.deepEqual(righe,lavagna(garaPZ(id,0,'altro')!))
 assert.equal(new Set(righe.map(r=>r.id)).size,righe.length)
 quote[tipo].add(righe[0].quota)
 const fine=garaPZ(id,prima.inizio+periodo,'seme')!
 assert.equal(fine.stato,'Terminato')
 if(tipo)assert.deepEqual([...fine.ordine!].sort(),[0,1,2,3])
 for(const r of righe){
  assert(Number.isSafeInteger(r.quota)&&r.quota>=1010)
  assert(r.quota/1000*r.probabilita<=1.0000001||r.quota===1010,'quota oltre il valore equo '+r.id)
  const v=risultatoPZ(fine,r.id)
  assert(v===2||v===-2)
  const k=(tipo?'corsa/':'calcio/')+r.gruppo,c=conto.get(k)??{n:0,resa:0,vinte:0,attese:0,varianza:0}
  c.n++;c.attese+=r.probabilita;c.varianza+=r.probabilita*(1-r.probabilita)
  if(v===2){c.vinte++;c.resa+=r.quota/1000}
  conto.set(k,c)
 }
}
for(const [k,c] of conto){
 console.log(k,'resa',(c.resa/c.n).toFixed(3),'vinte',c.vinte,'attese',Math.round(c.attese))
 assert(Math.abs(c.resa/c.n-.99)<.06,'resa anomala '+k)
}
assert(quote.every(q=>q.size>=3),'quote tutte uguali')
// Chi è favorito vince quanto promette: il controllo per singolo corridore.
const fasce=new Map<number,{n:number;v:number}>()
for(let n=0;n<N;n++){const id='vp1:1:'+(primo+n),f=forma(id),e=garaPZ(id,Infinity,'seme')!
 f.forEach((p,i)=>{const c=fasce.get(p)??{n:0,v:0};c.n++;if(e.ordine![0]===i)c.v++;fasce.set(p,c)})}
for(const [p,c] of fasce)assert(Math.abs(c.v/c.n-p)<4.5*Math.sqrt(p*(1-p)/c.n),'forma '+p)
// Le schedine già aperte con la prima serie conservano quote ed esiti.
const v=garaPZ('vp1:1:'+vecchio,0,'seme')!
assert(!v.forma&&lavagna(v).every(r=>r.quota===(r.id[6]==='1'?4000:2000)))
console.log('Seconda serie OK')
