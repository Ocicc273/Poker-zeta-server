import type {Evento} from './api.js'
import {esito,listino,matrice,type Riga} from './modello.js'

// Calendario sportivo di collaudo, solo sul database separato. Gli ID sono
// ricostruibili anche a distanza di giorni, senza dipendere da un timer vivo.
// Non confluisce nell'archivio sportivo esterno né nel palinsesto dei Virtual.
export const fonteProva='Calendario di collaudo PZ'
const tornei=[
 ['Coppa dei Porti','Levante','Corallo','Laguna','Faro','Marina','Molo'],
 ['Torneo delle Vette','Monte Blu','Aquila','Rocca','Stella','Alpina','Valle'],
 ['Lega dei Parchi','Cedro','Quercia','Prato','Olmo','Pino','Salice']
] as const
const minuto=60_000
const righe=listino(false,false).filter(r=>/^(F:|[OU]:T:[123]\.5|G:)/.test(r.id))
const modelli=new Map<number,Riga[]>()
// Valori di prova pubblici e stabili per coppia di squadre. Il listino usa
// la stessa distribuzione dell'Engine, nessuna statistica attribuita a terzi.
export function listinoProva(e:Evento):Riga[]{
 const m=Number(e.id.split('/')[1])%9
 const vecchio=modelli.get(m)
 if(vecchio)return vecchio
 const {p}=matrice(1.15+.17*(m%3),.86+.22*Math.floor(m/3))
 const q=righe.map(r=>{
   let prob=0
   p.forEach((v,a)=>v.forEach((x,b)=>{if(esito(r.id,{a,b})===2)prob+=x}))
   return {...r,gruppo:r.id.startsWith('F:')&&r.id.length>3?'Doppia chance':r.gruppo,
     quota:Math.round(1000/prob),probabilita:prob,rimborso:0}
 })
 modelli.set(m,q);return q
}
export function garaProva(id:string,t:number):Evento|undefined{
 if(!/^r3c\/[1-9]\d{0,9}$/.test(id))return
 const i=Number(id.slice(4)), j=i%3, inizio=i*minuto
 const [campionato,...squadre]=tornei[j]
 const turno=Math.floor(i/3), a=turno%6,b=(a+1+Math.floor(turno/6)%5)%6
 const casa=squadre[a], ospite=squadre[b]
 const trascorso=t-inizio
 const stato=trascorso<0?'Programmato':i%9===1?'Annullato':trascorso<25000?'In corso':'Terminato'
 const base={id,inizio,casa,ospite}
 return {...base,fonte:fonteProva,campionato,paese:'Collaudo',lega:99001+j,
  stagione:new Date(inizio).getUTCFullYear(),stato,letto:Math.min(inizio,t),
  ...(stato==='Terminato'?{gol:{...base,a:(turno*7+j)%4,b:Math.floor(i/7)%3},verificato:inizio+25000}:{})}
}
export function calendarioProva(t:number):Evento[]{
 const n=Math.floor(t/minuto)
 return Array.from({length:25},(_,k)=>garaProva('r3c/'+(n-9+k),t)!)
}
