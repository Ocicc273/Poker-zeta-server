import {createHash,createHmac} from 'node:crypto'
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
const listinoCalcio=([casa,ospite]:number[])=>prezza({casa,ospite,campione:0,affidabilita:0,primaFrazione:null,dati:[]}).filter(q=>/^(F:|P:|G:|R:|[UMO]:T:)/.test(q.id))
const calcio=listinoCalcio(ritmo)

// Seconda serie: squadre e corridori hanno forze diverse e quote diverse.
// Entra da un turno futuro rispetto al rilascio, così nessuna schedina già
// accettata con le vecchie probabilità cambia esito a metà strada.
const secondaSerie=Math.floor(Date.parse('2027-01-01T12:30:00Z')/periodo)
const nuova=(turno:number)=>turno>=secondaSerie
const turnoDi=(id:string)=>Number(id.split(':')[2])
const forza:Record<string,number>={'Nexus FC':1.22,Titani:1.13,Aurora:1.05,Cobalto:.96,Orbite:.88,Fenici:.79}
export const ritmi=(casa:string,ospite:string)=>[ritmo[0]*forza[casa]/forza[ospite],ritmo[1]*forza[ospite]/forza[casa]]
// La forma del giorno è pubblica: nasce dal solo identificativo, mai dal seme
// che decide la gara. Chi la legge conosce le quote, non l'ordine di arrivo.
const griglie=[[40,27,19,14],[34,28,22,16],[46,24,17,13],[30,27,23,20]]
export function forma(id:string){
 const h=createHash('sha256').update('pz-forma/'+id).digest(),v=[...griglie[h[0]%4]]
 for(let j=3;j>0;j--){const k=h[j]%(j+1);[v[j],v[k]]=[v[k],v[j]]}
 return v.map(x=>x/100)
}
// Quota equa arrotondata per difetto al centesimo.
const equa=(p:number)=>Math.max(1010,Math.floor(100/p+1e-9)*10)
function listinoCorsa(e:EventoPZ):Riga[]{
 const p=e.forma!,nomi=e.corridori!,righe:Riga[]=[]
 const coppia=(i:number,j:number)=>p[i]*p[j]/(1-p[i])
 const primiTre=(i:number)=>1-[0,1,2,3].reduce((s,a)=>s+[0,1,2,3].reduce((t,b)=>{
  if(a===b||a===i||b===i)return t
  const c=6-a-b-i
  return t+coppia(a,b)*p[c]/(1-p[a]-p[b])
 },0),0)
 const metti=(id:string,gruppo:string,nome:string,v:number)=>righe.push({id,gruppo,nome,quota:equa(v),probabilita:v,rimborso:0})
 for(const [i,nome] of nomi.entries()){
  metti('Corsa:1:'+i,'Esito',nome+' · 1°',p[i])
  metti('Corsa:2:'+i,'Esito',nome+' · top 2',p[i]+[0,1,2,3].reduce((s,j)=>j===i?s:s+coppia(j,i),0))
 }
 for(const [i,nome] of nomi.entries())metti('Corsa:3:'+i,'Podio',nome+' · top 3',primiTre(i))
 for(const [i,a] of nomi.entries())for(const [j,b] of nomi.entries())if(i!==j)metti('Ordine:'+i+':'+j,'Accoppiata',a+' → '+b,coppia(i,j))
 return righe
}
const pronti=new Map<string,Riga[]>()
function listinoPartita(casa:string,ospite:string){
 const k=casa+'/'+ospite
 let v=pronti.get(k)
 if(!v)pronti.set(k,v=listinoCalcio(ritmi(casa,ospite)).map(q=>({...q,quota:equa(q.probabilita)})).filter(q=>q.probabilita>=.005))
 return v
}
// La sequenza per il renderer esiste soltanto a mercato chiuso.
// Non anticipa la classifica o il regolamento delle ricevute.
export type Diretta={fine:number;ordine?:number[];reti?:number[]}
export type EventoPZ=Evento & {tipo:number;diretta?:Diretta;corridori?:string[];forma?:number[];ordine?:number[];reti?:number[]}
export function lavagna(e:EventoPZ):Riga[]{
 if(nuova(turnoDi(e.id)))return e.tipo?listinoCorsa(e):listinoPartita(e.casa,e.ospite)
 if(!e.tipo)return calcio
 return e.corridori!.flatMap((nome,i)=>[1,2].map(n=>({nome:nome+(n===1?' · 1°':' · top 2'),gruppo:'Esito',id:'Corsa:'+n+':'+i,quota:4000/n,probabilita:n/4,rimborso:0})))
}
export function risultatoPZ(e:EventoPZ,id:string){
 if(e.ordine){
  const [tipo,top,i]=id.split(':')
  if(tipo==='Ordine')return e.ordine[0]===Number(top)&&e.ordine[1]===Number(i)?2:-2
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
 const casa=tipo?'Gran premio':nomi[0][inverti?b:a],ospite=tipo?(nuova(turno)?'Corsa '+(turno%480+1):'Serie '+turno):nomi[0][inverti?a:b]
 const e:EventoPZ={id,tipo,lega:-200-tipo,paese:'ZETA',stagione:Math.floor(turno/30),campionato:tornei[tipo],casa,ospite,inizio,stato:inizio>t?'Programmato':'Terminato',letto:t,fonte:fontePZ}
 if(tipo)e.corridori=nomi[tipo]
 const seconda=nuova(turno)
 if(tipo&&seconda)e.forma=forma(id)
 if(t<inizio)return e
 let i=0
 const rand=()=>createHmac('sha256',seed).update(id+'/'+i++).digest().readUInt32LE()/4294967296
 if(tipo){
  const v=e.ordine=[0,1,2,3]
  if(e.forma){
   // Un posto alla volta: chi resta in gara conserva il peso della propria forma.
   for(let j=0;j<3;j++){
    let x=rand()*v.slice(j).reduce((s,i)=>s+e.forma![i],0),k=j
    while(k<3&&(x-=e.forma[v[k]])>=0)k++
    v.splice(j,0,v.splice(k,1)[0])
   }
  }else for(let j=3;j>0;j--){const k=Math.floor(rand()*(j+1));[v[j],v[k]]=[v[k],v[j]]}
  e.live=v.map(i=>nomi[tipo][i]).join(' · ')
 }else{
  const medie=seconda?ritmi(casa,ospite):ritmo
  const reti=(media:number)=>{let n=0,p=rand();while(p>Math.exp(-media)){p*=rand();n++}return n}
  e.gol={id,casa,ospite,inizio,a:reti(medie[0]),b:reti(medie[1])}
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
// Ciò che il maxischermo mostra a chiunque sia nella sala: la gara in corso,
// l'ultima conclusa e le prossime partenze. Niente quote, conti o schedine,
// e delle gare future soltanto orario e partecipanti.
export type EventoSala=Pick<EventoPZ,'id'|'tipo'|'casa'|'ospite'|'inizio'|'stato'|'corridori'|'diretta'|'ordine'|'reti'>&{gol?:{a:number;b:number}}
export function tabellone(eventi:EventoPZ[],t:number){
 const riga=({id,tipo,casa,ospite,inizio,stato,corridori,diretta,ordine,reti,gol}:EventoPZ):EventoSala=>({
  id,tipo,casa,ospite,inizio,stato,...(corridori&&{corridori}),
  ...(stato==='In corso'&&{diretta}),
  ...(stato==='Terminato'&&{...(ordine&&{ordine}),...(gol&&{reti,gol:{a:gol.a,b:gol.b}})}),
 })
 const inFila=[...eventi].sort((a,b)=>a.inizio-b.inizio)
 const chiuse=inFila.filter(e=>e.stato==='Terminato'),corse=inFila.filter(e=>e.stato==='In corso')
 const attese=inFila.filter(e=>e.stato==='Programmato'&&e.inizio>t)
 return {ora:t,eventi:[...chiuse.slice(-1),...corse,...attese.slice(0,5)].map(riga)}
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
