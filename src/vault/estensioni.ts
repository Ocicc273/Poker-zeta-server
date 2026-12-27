import {randomInt} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'
// Estensione solo per il nodo di prova, con lo stesso registro, pausa e versione della simulazione individuale.
// Il mazzo continuo del tavolo individuale ammette la ripetizione della stessa carta.
const tagli=[2,4,6,10,20,50,100,500,1000,2500,5000,10000,25000,50000]
const linee=['00000','11111','22222','01210','21012','00100','22122','11011','11211','01110','21112','10101','12121','01010','21212','00122','22100','10001','12221','21010']
export const premi=[[28,74,215],[18,39,112],[11,28,72],[8,19,54],[6,14,41],[15,34,90]]
export function eclipse(rulli:number[],posta:number){
 if(!Number.isSafeInteger(posta)||posta<100||posta>10000||posta%20||rulli.length!==15||!rulli.every(x=>Number.isInteger(x)&&x>=0&&x<8))throw Error('Spin non valido')
 const scatter=rulli.filter(x=>x===6).length
 const bonus=posta*(scatter>=5?10:scatter===4?4:scatter===3?2:0)
 const vinte=[]
 for(const [indice,percorso] of linee.entries()){
   let migliore
   for(const [simbolo,tab] of premi.entries()){
     let n=0
     for(const r of percorso){
       const x=rulli[3*n+Number(r)]
       if(x!==7&&x!==simbolo)break
       n++
     }
     if(n>=3){
       const premio=tab[n-3]*(posta/20)
       if(!migliore||migliore.premio<premio)migliore={indice,lunghezza:n,simbolo,premio}
     }
   }
   if(migliore)vinte.push(migliore)
 }
 return {punto:'lost',tema:'eclisse',posta,rulli,libro:{linee:vinte,scatter,bonus},premio:vinte.reduce((a,l)=>a+l.premio,bonus)}
}
export function laterali(a:number,b:number,c:number,pp:number,tre:number){
 const s=(n:number)=>Math.floor(n/13),v=(n:number)=>n%13
 const [x,y,z]=[v(a),v(b),v(c)].sort((a,b)=>a-b)
 const colore=s(a)===s(b)&&s(b)===s(c),tris=x===z
 const scala=(y===x+1&&z===y+1)||(x===0&&y===11&&z===12)
 const coppia=v(a)!==v(b)?0:a===b?26:s(a)%2===s(b)%2?13:7
 const combinazione=tris&&colore?101:scala&&colore?41:tris?31:scala?11:colore?6:0
 return {pp,tre,pari:pp*coppia,trio:tre*combinazione}
}
function naturale(a:number,b:number){return a%13===0&&b%13>=9||b%13===0&&a%13>=9}
type Canale={richiesta:(u:string,d:any)=>any}
export function innesta(canale:Canale,db:DatabaseSync,estrai=(n:number)=>randomInt(n),tempo=Date.now){
 const leggi=canale.richiesta.bind(canale)
 const gia=db.prepare('SELECT causale FROM l2_ricevute WHERE utente=? AND operazione=?')
 const registra=db.prepare('INSERT INTO l2_ricevute VALUES (?,?,?,?,?,?,?,?)')
 const conto=db.prepare('UPDATE prova_credito SET saldo=saldo-?+?,revisione=revisione+1 WHERE utente=? AND saldo=? AND saldo>=?')
 const salva=db.prepare('INSERT OR REPLACE INTO l2_sessioni VALUES(?,?)')
 canale.richiesta=(u,m)=>{
  const slot=m?.tipo==='eclisse',bj=m?.tipo==='laterali'
  if(!slot&&!bj)return leggi(u,m)
  const {chiave,versione,posta,pp=0,tre=0}=m
  const no=(motivo:string)=>({ok:false,motivo})
  if(Object.keys(m).some(k=>!['chiave','tipo','versione','posta',...(bj?['pp','tre']:[])].includes(k))||
    !Number.isSafeInteger(versione)||!Number.isSafeInteger(posta)||typeof chiave!=='string'||
    !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(chiave))return no('dati')
  if(slot?(posta%20!==0||posta<100||posta>10000):(!tagli.includes(posta)||![pp,tre].every(x=>[0,2,4,6].includes(x))||pp+tre===0))return no('dati')
  const nota=JSON.stringify([m.tipo,versione,posta,pp,tre])
  const prima=leggi(u,{tipo:'leggi'}),s=prima.stato,ora=tempo()
  if(!prima.ok||!s)return no('servizio')
  const vecchia=gia.get(u,chiave)
  if(vecchia)return vecchia.causale===nota?prima:no('dati')
  if(versione!==s.versione)return {...prima,ok:false,motivo:'aggiorna'}
  if(s.fine||ora<s.iniziata||ora>=s.scade)return no('pausa')
  const ultima=s.turni.at(-1)
  if(s.bancoFinoA||ultima?.premio===null)return no('turno')
  if(ultima&&ora-ultima.data<2200)return no('attesa')
  const costo=posta+pp+tre,precedente=s.punti
  if(precedente<costo||!Number.isSafeInteger(precedente+posta*225+pp*26+tre*101))return no('credito')
  if(s.turni.length>=12)s.turni.shift()
  let premio=0
  if(slot){
    const rulli=Array.from({length:15},()=>{let x=estrai(20);return [2,2,3,4,4,3,1,1].findIndex(n=>(x-=n)<0)})
    const t=eclipse(rulli,posta)
    premio=t.premio;s.turni.push({...t,data:ora})
  }else{
    const a=estrai(52),b=estrai(52),c=estrai(52)
    const lati=laterali(a,b,c,pp,tre)
    premio=lati.pari+lati.trio
    const mano={punto:'blackjack',data:ora,posta,tue:[a,b],banco:[c],esito:'in corso',premio:null as number|null,lati}
    if(naturale(a,b)){
      const d=estrai(52),pari=naturale(c,d)
      mano.banco.push(d);mano.esito=pari?'parità':'blackjack';mano.premio=pari?posta:5*posta/2
      s.bancoFinoA=ora+1220
    }
    s.turni.push(mano)
  }
  s.punti=precedente-costo+premio;s.versione++
  db.exec('BEGIN IMMEDIATE')
  try{
    if(conto.run(costo,premio,u,precedente,costo).changes!==1)throw Error('Saldo cambiato')
    registra.run(u,chiave,slot?'Zeta Eclipse':'Blackjack · laterali',ora,costo,premio,s.punti,nota)
    salva.run(u,JSON.stringify(s));db.exec('COMMIT')
  }catch{db.exec('ROLLBACK');return no('aggiorna')}
  // La vista nativa oscura l'esito finché non termina la rotazione del banco.
  return leggi(u,{tipo:'leggi'})
 }
 return ()=>db.close()
}
