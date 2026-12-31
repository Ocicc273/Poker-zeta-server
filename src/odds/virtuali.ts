import {createHmac} from 'node:crypto'
import {prezza, type Riga,esito} from './modello.js'
import type {Evento} from './api.js'

// Un turno per disciplina ogni tre minuti. L'identità dipende solo dal turno UTC.
// Il seme privato dell'archivio rende ripetibile la gara dopo riavvii o sospensioni.
// Il calendario pubblico non contiene seme, ordine o gol di gare ancora aperte.
const periodo=180000
export const fontePZ='Simulazione PZ'
const tornei=['PZ Virtual Football','PZ Horse Racing','PZ Neon Racing']
const nomi=[
 ['Nexus FC','Orbite','Aurora','Cobalto','Titani','Fenici'],
 ['Sirocco','Dorata','Nembus','Meridiana'],
 ['Violet 09','Ion 17','Nova 27','Solar 05']]
const ritmo=[1.49,1.21]
const calcio=prezza({casa:ritmo[0],ospite:ritmo[1],campione:0,affidabilita:0,primaFrazione:null,dati:[]}).filter(q=>/^(F:|P:|G:|R:|[UMO]:T:)/.test(q.id))
// La sequenza per il renderer esiste soltanto a mercato chiuso.
// Non anticipa la classifica o il regolamento delle ricevute.
export type Diretta={fine:number;ordine?:number[];reti?:number[]}
export type EventoPZ=Evento & {tipo:number;diretta?:Diretta;corridori?:string[];ordine?:number[];reti?:number[]}
export function lavagna(e:EventoPZ):Riga[]{
 if(!e.tipo)return calcio
 return e.corridori!.flatMap((nome,i)=>[1,2].map(n=>({nome:nome+(n===1?' · 1°':' · top 2'),gruppo:'Esito',id:'Corsa:'+n+':'+i,quota:4000/n,probabilita:n/4,rimborso:0})))
}
export function risultatoPZ(e:EventoPZ,id:string){
 if(e.ordine){
  const [,top,i]=id.split(':')
  return e.ordine.slice(0,Number(top)).includes(Number(i))?2:-2
 }
 return e.gol?esito(id,e.gol):null
}
const giornate:number[][]=[]
const girone=[0,1,2,3,4,5]
for(let i=0;i<5;i++){
 for(let j=0;j<3;j++)giornate.push((i+j)%2?[girone[j],girone[5-j]]:[girone[5-j],girone[j]])
 girone.splice(1,0,girone.pop()!)
}
export function garaPZ(id:string,t:number,seed:string):EventoPZ|undefined{
 const m=/^vp1:([0-2]):([0-9]{6,10})$/.exec(id)
 if(!m)return
 const tipo=Number(m[1]),turno=Number(m[2]),inizio=turno*periodo+tipo*60000
 const [a,b]=giornate[turno%15]
 const inverti=turno%30>=15
 const casa=tipo?'Gran premio':nomi[0][inverti?b:a],ospite=tipo?'Serie '+turno:nomi[0][inverti?a:b]
 const e:EventoPZ={id,tipo,lega:-200-tipo,paese:'ZETA',stagione:Math.floor(turno/30),campionato:tornei[tipo],casa,ospite,inizio,stato:inizio>t?'Programmato':'Terminato',letto:t,fonte:fontePZ}
 if(tipo)e.corridori=nomi[tipo]
 if(t<inizio)return e
 let i=0
 const rand=()=>createHmac('sha256',seed).update(id+'/'+i++).digest().readUInt32LE()/4294967296
 if(tipo){
  const v=e.ordine=[0,1,2,3]
  for(let j=3;j>0;j--){const k=Math.floor(rand()*(j+1));[v[j],v[k]]=[v[k],v[j]]}
  e.live=v.map(i=>nomi[tipo][i]).join(' · ')
 }else{
  const reti=(media:number)=>{let n=0,p=rand();while(p>Math.exp(-media)){p*=rand();n++}return n}
  e.gol={id,casa,ospite,inizio,a:reti(ritmo[0]),b:reti(ritmo[1])}
  e.reti=Array.from({length:e.gol.a+e.gol.b},(_,j)=>({s:j<e.gol!.a?0:1,t:rand()})).sort((a,b)=>a.t-b.t).map(r=>r.s)
 }
 // Il clock è comune alle sale. Non si prolunga entrando tardi o
 // riavviando il server. Le durate sono quelle del World (replayPz).
 const fine=inizio+(tipo===1?45600:tipo===2?39600:4350*Math.max(6,e.reti?.length??0))
 if(t<fine){
   const {gol,live,ordine,reti,...inCorso}=e
   return {...inCorso,stato:"In corso",diretta:{fine,ordine,reti}}
 }
 e.verificato=fine
 return e
}
export function palinsesto(t:number,seed:string){
 const turno=Math.floor(t/periodo),eventi:EventoPZ[]=[]
 for(let n=turno-29;n<=turno+4;n++)for(let d=0;d<3;d++){
  const e=garaPZ('vp1:'+d+':'+n,t,seed)!
  if(e.inizio<=t+periodo*4)eventi.push(e)
 }
 const classifica=tornei.map((nome,i)=>{
   const squadre=nomi[i].map(nome=>({nome,punti:0,partite:0,vittorie:0}))
   for(const e of eventi.filter(e=>e.tipo===i&&e.verificato))for(const [k,s] of squadre.entries()){
    if(e.ordine){
     s.partite++;s.punti+=3-e.ordine.indexOf(k);if(k===e.ordine[0])s.vittorie++
    }else if(e.gol&&(e.casa===s.nome||e.ospite===s.nome)){
     const diff=(e.gol.a-e.gol.b)*(s.nome===e.casa?1:-1)
     s.partite++;s.punti+=diff===0?1:diff>0?3:0;if(diff>0)s.vittorie++
    }
   }
   return {nome,squadre:squadre.sort((a,b)=>b.punti-a.punti)}
 })
 const scadenza=eventi.reduce((t,e)=>Math.min(t,e.diretta?.fine??Infinity),Infinity)
 return {classifica,scadenza,eventi:eventi.filter(e=>e.inizio>t-4*periodo)}
}
