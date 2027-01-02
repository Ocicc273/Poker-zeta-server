import {calendarioProva,fonteProva,garaProva,listinoProva} from './calendario-r3.js'
import {garaPZ,fontePZ,risultatoPZ,lavagna,palinsesto,tabellone,type EventoPZ} from './virtuali.js'
import {alternativa,listinoOA} from './alternativa.js'
import {riserva} from './scelta.js'
import { DatabaseSync } from 'node:sqlite'
import {createHmac,createHash,randomBytes} from 'node:crypto'
import {VERSIONE,stima,prezza,esito,type Gara,type Riga} from './modello.js'
import {sincronizzatore,type Evento,type KV} from './api.js'
import {codificato} from '../messaggi.js'

type RigaPresa={evento:string;inizio:number;quota:number;mercato:string;versione:string}
type Selezione=RigaPresa & {titolo:string;nome:string;gruppo:string;esito?:number;stato?:string}
type Schedina={id:string;ora:number;righe:Selezione[];posta:number;quota:number;lordo:number;finale?:number;chiusa?:number}
type Cassa={leggi:(u:string)=>number;pausa:(u:string)=>number}
// Con il portafoglio ufficiale la posta si prenota prima di accettare la schedina
// e i movimenti passano dal conto del banco, sulla stessa connessione SQLite.
export type Portafoglio=Cassa & {
 movimento:(u:string,key:string,gioco:string,costo:number,ritorno:number,nota:string,ora:number,
  giro:{voce:string;famiglia:string;esposto:number;dati:unknown})=>number
 esegui:<T>(u:string,fn:()=>T)=>Promise<T>
}
type Ufficiale={conto:Portafoglio;importi:readonly number[];seme:string}
const ora=3600000
function hash(x:unknown){return createHash('sha256').update(JSON.stringify(x)).digest('hex').slice(0,20)}
export function calcola(post:number,righe:{quota:number;esito?:number}[]){
 let n=1n,d=1n
 for(const x of righe){
  const q=BigInt(x.quota),e=x.esito??2
  n*=e===2?2n*q:e===1?q+1000n:e===0?2000n:e===-1?1000n:0n
  d*=2000n
 }
 // Le frazioni delle linee asiatiche restano razionali fino all'unico arrotondamento finale.
 const lordo=Number((BigInt(post)*n+d/2n)/d),quota=Number((1000n*n+d/2n)/d)
 if(!Number.isSafeInteger(quota)||lordo>10000000)throw Error('Ritorno massimo 10.000.000 ZC.')
 return {lordo,quota}
}
export function servizio(db:DatabaseSync,cassa:Cassa,salva:()=>Promise<void>,admin:string,chiave:string,tempo=Date.now,soloCache=false,calendario=false,ufficiale?:Ufficiale){
 if(calendario&&(!soloCache||chiave||admin))throw Error('Calendario di test solo nel nodo isolato.')
 // Gli esiti del calendario di collaudo si ricavano dal codice: mai con le Z Coins vere.
 if(calendario&&ufficiale)throw Error('Il calendario di collaudo non può usare il portafoglio.')
 const importi=ufficiale?.importi??[2,4,6]
 db.exec(`CREATE TABLE IF NOT EXISTS pz4_dati(k TEXT PRIMARY KEY,d TEXT NOT NULL) STRICT;
 CREATE TABLE IF NOT EXISTS pz4_schede(u TEXT NOT NULL,id TEXT NOT NULL,d TEXT NOT NULL,aperta INTEGER NOT NULL,PRIMARY KEY(u,id)) STRICT;
 CREATE INDEX IF NOT EXISTS pz4_attesa ON pz4_schede(aperta);
 CREATE TABLE IF NOT EXISTS pz4_revisioni(v TEXT PRIMARY KEY,d TEXT NOT NULL) STRICT;`)
 const get=db.prepare('SELECT d FROM pz4_dati WHERE k=?'),set=db.prepare('INSERT OR REPLACE INTO pz4_dati VALUES(?,?)')
 const memo=new Map<string,any>()
 const k:KV={get(key){if(!memo.has(key))memo.set(key,JSON.parse(String(get.get(key)?.d??'null')));return memo.get(key)},
  put(key,v){set.run(key,JSON.stringify(v));memo.set(key,v)},salva}
 const seed=ufficiale?.seme??k.get('vp1-seme')??randomBytes(32).toString('hex')
 if(!ufficiale&&!k.get('vp1-seme'))k.put('vp1-seme',seed)
 let turno=-1,cal:ReturnType<typeof palinsesto>|undefined
 function virtuali(t:number){
  if(!cal||t>=cal.scadenza||Math.floor(t/60000)!==turno){cal=palinsesto(t,seed);turno=Math.floor(t/60000)}
  return cal
 }
 // Filtra prima della paginazione, incluse le ricevute precedenti alla R3.
 const famiglia="(substr(json_extract(d,'$.righe[0].evento'),1,4)='vp1:')"
 const storico=db.prepare("SELECT d FROM pz4_schede WHERE u=? AND "+famiglia+"=? ORDER BY json_extract(d,'$.ora') DESC,rowid DESC LIMIT 25 OFFSET ?")
 const voci=db.prepare(`WITH libro(utente,chiave,gioco,istante,addebito,accredito,saldo,causale)
   AS (SELECT * FROM l2_ricevute)
   SELECT istante,addebito,accredito,saldo FROM libro
   WHERE utente=? AND chiave IN (?,?) ORDER BY istante`)
 const pendenti=db.prepare('SELECT u,d FROM pz4_schede WHERE aperta=1')
 const una=db.prepare('SELECT d FROM pz4_schede WHERE u=? AND id=?')
 const chiudi=db.prepare('UPDATE pz4_schede SET d=?,aperta=0 WHERE u=? AND id=? AND aperta=1')
 const scrivi=db.prepare('INSERT INTO pz4_schede VALUES(?,?,?,1)')
 const saldo=ufficiale?undefined:db.prepare('UPDATE prova_credito SET saldo=saldo-?+?,revisione=revisione+1 WHERE utente=? AND saldo>=? AND saldo<=? RETURNING saldo')
 const libro=db.prepare('INSERT INTO l2_ricevute VALUES (?,?,?,?,?,?,?,?)')
 const versione=db.prepare('INSERT OR IGNORE INTO pz4_revisioni VALUES(?,?)')
 const attese=()=>[...new Set(pendenti.all().flatMap(r=>(JSON.parse(String(r.d)) as Schedina).righe.map(g=>g.evento).filter(id=>!id.startsWith('vp1:'))))]
 const aut=sincronizzatore(k,attese,chiave)
 const oa=alternativa(k,soloCache?'':riserva(),attese)
 const riservata=()=>process.env.PZ_SPORT_SOURCE==='odds-api'||!chiave||!!k.get('restrizione')||!!k.get('stato')?.errore
 function transazione(fn:()=>void){
  db.exec('BEGIN IMMEDIATE')
  try{fn();db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}
 }
 function movimento(u:string,key:string,costo:number,ritorno:number,adesso:number,scheda:Schedina){
  if(ufficiale||!saldo){
   const virtuale=scheda.righe[0].evento.startsWith('vp1:')
   ufficiale!.conto.movimento(u,'pz4/'+key,'pronostici',costo,ritorno,
    (virtuale?'Virtual Play':'Zeta Bet')+' · '+scheda.righe.map(g=>g.titolo+' · '+g.nome+(g.stato?' · '+g.stato:'')).join(' / ').slice(0,300),adesso,
    {voce:scheda.id,famiglia:virtuale?'virtual':'scommesse',esposto:scheda.finale===undefined?scheda.posta:0,dati:scheda})
   return
  }
  const s=saldo.get(costo,ritorno,u,costo,Number.MAX_SAFE_INTEGER-ritorno)
  if(!s)throw Error('Saldo insufficiente.')
  libro.run(u,'pz4/'+key,'pronostici',adesso,costo,ritorno,s.saldo,'PZ Odds · Z Coins di prova')
 }
 function eventi():Evento[]{return k.get('eventi')??[]}
 function archiviate():Evento[]{return k.get('oaGare')??[]}
 function mercato(t=tempo()){return calendario?calendarioProva(t):riservata()?archiviate():eventi()}
 function valido(e:Evento,t:number){
   if(e.fonte===fontePZ)return e.inizio>t&&e.inizio<=t+720000
   if(calendario)return e.fonte===fonteProva && e.inizio>t && e.stato==='Programmato'
   if(soloCache)return false
   const stato=k.get('stato')
   if(e.fonte==='The Odds API')return riservata()&&!k.get('oa')?.errore&&listinoOA(e,t).length===3
   return !riservata()&&!!chiave&&!!stato&&!stato.errore&&!k.get('restrizione')&&e.stato==='Programmato'&&e.inizio>t&&e.letto+7*ora>t&&e.inizio<=t+7*24*ora
 }
 const listini=new Map<string,{v:string;d:string;righe:Riga[]}>()
 let precedenti:Evento[]=[]
 function prezzi(e:Evento,t:number){
   if(!valido(e,t))return
   if(e.fonte===fontePZ){
     const righe=lavagna(e as EventoPZ),d=JSON.stringify({tipo:"vp1",id:e.id,righe}),v=hash(d)
     return {v,d,righe}
   }
   if(calendario){
     const righe=listinoProva(e),d=JSON.stringify({tipo:'r3c',id:e.id,inizio:e.inizio,righe})
     return {v:hash(d),d,righe}
   }
   if(e.esterno){
     const righe=listinoOA(e,t),d=JSON.stringify({id:e.id,inizio:e.inizio,fonte:e.fonte,quote:e.esterno})
     const v=hash(d)
     listini.set(e.id,{v,d,righe})
     return {v,d,righe}
   }
   if(precedenti!==eventi()){listini.clear();precedenti=eventi()}
   if(listini.has(e.id))return listini.get(e.id)
   const partite=eventi().filter(x=>x.lega===e.lega&&x.gol).map(x=>x.gol!)
   const dati=stima(partite,e.casa,e.ospite,e.inizio)
   if(!dati||dati.affidabilita===0)return
   const fonte={motore:VERSIONE,id:e.id,casa:e.casa,ospite:e.ospite,inizio:e.inizio,dati,letto:e.letto,
     gare:partite.filter(x=>dati.dati.includes(x.id)).map(g=>[g.id,g.inizio,g.casa,g.ospite,g.a,g.b,g.h,g.k])}
   const v=hash(fonte),d=JSON.stringify({...fonte,generata:t}),righe=prezza(dati)
   const r={v,d,righe}
   listini.set(e.id,r)
   return r
 }
 function aggiornaSchede(){
  const oraMs=tempo(),m=new Map([...eventi(),...archiviate()].map(e=>[e.id,e]))
  let modifiche=0
  for(const p of pendenti.all()){
   const u=String(p.u),s=JSON.parse(String(p.d)) as Schedina
   let cambiata=false
   for(const g of s.righe){
    const e=(calendario?garaProva(g.evento,oraMs):m.get(g.evento))??garaPZ(g.evento,oraMs,seed)
    const annullata=e?.stato==='Annullato'||(e?.stato==='Programmato'&&e.inizio!==g.inizio)
    const v=annullata?0:e?.fonte===fontePZ?risultatoPZ(e as EventoPZ,g.mercato):e?.verificato&&e.gol?esito(g.mercato,e.gol):null
    const es=v??(oraMs>=g.inizio+72*ora?0:undefined)
    const stato=es===undefined?e?.stato==='Terminato'?'In verifica':e?.stato??'In verifica':['Persa','Metà persa','Rimborso','Metà vinta','Vinta'][es+2]
    if(g.esito!==es||g.stato!==stato){g.esito=es;g.stato=stato;cambiata=true}
   }
   if(s.righe.every(g=>g.esito!==undefined)){
    s.finale=calcola(s.posta,s.righe).lordo;s.chiusa=oraMs
    transazione(()=>{if(chiudi.run(JSON.stringify(s),u,s.id).changes===1)movimento(u,'esito/'+s.id,0,s.finale!,oraMs,s)})
    modifiche++
   }else if(cambiata){db.prepare('UPDATE pz4_schede SET d=? WHERE u=? AND id=? AND aperta=1').run(JSON.stringify(s),u,s.id);modifiche++}
  }
  return modifiche
 }
 function ordine(u:string,d:any,t:number){
   const disponibili=d.virtuali===true?virtuali(t).eventi:mercato(t)
   const r:RigaPresa[]=d.righe
   if(!Array.isArray(r)||!r.length||r.length>10||new Set(r.map(x=>x?.evento)).size!==r.length||
      !importi.includes(d.posta)||typeof d.id!=='string'||!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(d.id))throw Error('Seleziona da 1 a 10 incontri distinti e un importo valido.')
   const prima=una.get(u,d.id)
   if(prima){
     const registrata=JSON.parse(String(prima.d)) as Schedina
     if(registrata.righe[0].evento.startsWith("vp1:")!==(d.virtuali===true)||registrata.posta!==d.posta||r.length!==registrata.righe.length||r.some((x,i)=>{
      const g=registrata.righe[i];return !x||g.evento!==x.evento||g.mercato!==x.mercato||x.quota!==g.quota||x.inizio!==g.inizio||x.versione!==g.versione
     }))throw Error('Codice già utilizzato.')
     return {ricevuta:registrata}
   }
   if(cassa.pausa(u)>t)throw Error('Pausa attiva.')
   if(d.posta>cassa.leggi(u))throw Error('Saldo insufficiente.')
   const righe=r.map(x=>{
     const e=disponibili.find(g=>g.id===x?.evento)
     if(!e||!valido(e,t)||e.inizio!==x.inizio)throw Error('Evento sospeso, iniziato o spostato.')
     const p=prezzi(e,t),q=p?.righe.find(z=>z.id===x.mercato)
     if(!p||!q||x.versione!==p.v||q.quota!==x.quota)throw Error('Coefficiente cambiato. Seleziona nuovamente.')
     return {evento:e.id,inizio:e.inizio,titolo:e.casa+' – '+e.ospite,mercato:q.id,nome:q.nome,gruppo:q.gruppo,versione:p.v,quota:q.quota}
   })
   const s:Schedina={id:d.id,ora:t,posta:d.posta,righe,...calcola(d.posta,righe)}
   if(d.azione==='calcola')return {preventivo:s}
   if(d.consenso!==true||d.lordo!==s.lordo)throw Error('Rivedi la schedina.')
   transazione(()=>{
    if(righe.some(g=>!valido(disponibili.find(e=>e.id===g.evento)!,tempo())))throw Error('Evento chiuso.')
    for(const g of righe)versione.run(g.versione,prezzi(disponibili.find(e=>e.id===g.evento)!,t)!.d)
    scrivi.run(u,d.id,JSON.stringify(s));movimento(u,d.id,s.posta,0,t,s)
   })
   return {ricevuta:s}
 }
 async function consulta(u:string,d:any){
  const t=tempo(),azione=d?.azione
  if(calendario && d?.sala !== (d?.virtuali===true?'virtual':'sport'))throw Error('Sala incompatibile.')
  const vp=d?.virtuali===true?virtuali(t):undefined
  const chi=hash([vp?'vp1':'bozza',u]),stato=k.get('stato'),arch=k.get('archivio')
  const base={motore:VERSIONE,ora:t,account:chi,saldo:cassa.leggi(u),pausa:cassa.pausa(u),amministratore:!!admin&&u===admin,
   fonte:chiave?stato?.msg??'Sincronizzazione in corso':'API-Football non configurata',ultimo:stato?.ultimo,
   anni:k.get('restrizione'),eventi:[] as any[],storico:[] as Schedina[]}
  if(!soloCache&&riservata()){
    const oa=k.get('oa')
    base.fonte='The Odds API · '+(oa?.msg??(riserva()?'Verifica in corso':'non configurata'))+' · API-Football · '+base.fonte
    base.ultimo=oa?.ultimoSync??base.ultimo
  }
  if(soloCache)base.fonte=ufficiale?"Partite reali non ancora collegate":"Collaudo · solo archivio. Aggiornamenti e pronostici esterni in pausa."
  if(calendario){base.fonte=fonteProva+' · fonti esterne sospese';base.ultimo=t;base.anni=undefined}
  if(d?.pz!==1)return {...base,simulato:false,statoFonte:'senza-quote',errore:'Ricarica la preview per aprire il PZ Odds Engine.',codice:'ODDS_RICARICA',disponibili:[]}
  if(azione==='diagnostica'){
   if(!base.amministratore)throw Error('Accesso riservato')
   return {...base,diagnostica:{alternativa:k.get('oa'),piano:k.get('piano'),consumo:k.get('budget'),stato,leghe:k.get('leghe'),archivio:arch?.report,
    cache:eventi().length,attesa:pendenti.all().length,attive:[...new Set(mercato().filter(e=>valido(e,t)).map(e=>e.lega))],
    sospesi:'Sequenza reti, cartellini, angoli, tiri, giocatori e marcatori richiedono dati e modelli dedicati.'}}
  }
  if(vp){
   base.fonte="Simulazione PZ · eventi interni, nessun fornitore esterno"
   base.ultimo=t;base.anni=undefined
  }
  if((vp||calendario)&&aggiornaSchede()){await salva();base.saldo=cassa.leggi(u)}
  let risposta={};
  if(azione==='calcola'||azione==='conferma'){
   try{risposta=ufficiale&&azione==='conferma'?await ufficiale.conto.esegui(u,()=>ordine(u,d,tempo())):ordine(u,d,t)}catch(e){
    const msg=e instanceof Error?e.message:''
    // Il codice è ciò che il client traduce. Una frase senza codice è un guasto interno e non esce.
    const codice=codificato(msg).codice
    risposta=codice?{errore:msg,codice}:{errore:'Operazione non confermata.',codice:'ODDS_NON_CONFERMATA'}
   }
   if(azione==='conferma')await salva()
   base.saldo=cassa.leggi(u)
  }
  const pagina=Number.isSafeInteger(d?.pagina)&&d.pagina>=0&&d.pagina<100000?d.pagina:0
  base.storico=storico.all(u,Number(!!vp),pagina*25).map(r=>{
    const s=JSON.parse(String(r.d)) as Schedina
    return {...s,movimenti:voci.all(u,'pz4/'+s.id,'pz4/esito/'+s.id)}
  })
  const lista=(vp?.eventi??mercato(t)).filter(e=>e.inizio>=t-7*24*ora&&e.inizio<=t+7*24*ora).sort((a,b)=>a.inizio-b.inizio)
  for(const e of lista){
    const q=prezzi(e,t)
    const {esterno,...pubblico}=e
    base.eventi.push({...pubblico,aggiornato:esterno?.aggiornato,scade:q?(esterno?.scade??(vp?e.inizio:Math.min(e.inizio,e.letto+7*ora))):undefined,versione:q?.v,altri:!!q&&q.righe.some(x=>!/^F:[1X2]$/.test(x.id)),mercati:q?.righe.filter(x=>vp||calendario||d?.evento===e.id||/^F:[1X2]$/.test(x.id)).map(({id,nome,quota,gruppo})=>({id,nome,quota,gruppo}))})
  }
  if(vp)return {...base,...risposta,classifiche:vp.classifica}
  if(calendario)return {...base,...risposta,collaudo:true,simulato:true}
  let analisi, classifica
  if(arch?.partite?.length){
   const gare=arch.partite as Gara[]
   const campione=gare.find(p=>p.id===d?.passata)
   if(campione){
    const tasso=stima(gare,campione.casa,campione.ospite,campione.inizio)
    if(tasso)analisi={partita:campione,campione:tasso.campione,righe:prezza(tasso).map(({id,gruppo,nome,quota})=>({id,gruppo,nome,quota}))}
   }
   const squadre=new Map<string,number>()
   for(const p of gare)for(const [team,diff] of [[p.casa,p.a-p.b],[p.ospite,p.b-p.a]] as const)
     squadre.set(team,(squadre.get(team)??0)+(diff>0?3:diff===0?1:0))
   classifica=[...squadre.entries()].sort((a,b)=>b[1]-a[1])
  }
  const archivio=arch?{analisi,classifica,anno:arch.anno,nome:arch.nome,n:arch.partite.length,ultime:[...arch.partite].sort((a:Gara,b:Gara)=>b.inizio-a.inizio).slice(0,12),report:arch.report}:undefined
  return {...base,...risposta,archivio}
 }
 async function ciclo(){
   try{if(!soloCache){await aut();await oa(tempo(),riservata())}}finally{if(aggiornaSchede())await salva()}
 }
 // Solo lettura: nessun conto aperto, nessuna schedina liquidata da chi guarda.
 const sala=()=>{const t=tempo();return tabellone(virtuali(t).eventi,t)}
 return {consulta,sala,ciclo,k,aggiornaSchede}
}
export function collega(sport:{consulta:unknown;sala?:unknown;aggiorna:()=>Promise<void>},cassa:Cassa,volume:{file:string;chiave:string},salva:()=>Promise<void>,soloCache=false){
 const id=process.env.PZ_ADMIN_USER_ID?.toLowerCase()
 const admin=id&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id)?createHmac('sha256',volume.chiave).update('pz7/persona/'+id).digest('hex').slice(0,32).replace(/^(........)(....)(....)(....)(.*)$/,'$1-$2-$3-$4-$5'):''
 const db=new DatabaseSync(volume.file)
 const s=servizio(db,cassa,salva,admin,process.env.API_FOOTBALL_KEY?.trim()??'',Date.now,soloCache)
 const precedente=sport.aggiorna.bind(sport)
 sport.consulta=s.consulta
 sport.sala=s.sala
 let inCorso:Promise<void>|undefined
 sport.aggiorna=()=>inCorso??=Promise.all([soloCache?undefined:precedente(),s.ciclo()]).then(()=>{}).finally(()=>{inCorso=undefined})
 return async()=>{await inCorso?.catch(()=>{});db.close()}
}
