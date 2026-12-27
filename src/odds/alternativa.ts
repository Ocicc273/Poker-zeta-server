import type {Evento,KV} from './api.js'
import type {Riga} from './modello.js'

const minuto=60000, ora=60*minuto
// Gli identificativi devono comparire nel catalogo attivo del provider.
const serie=[
 ['italy_serie_a','Italia','Serie A'],['epl','Inghilterra','Premier League'],
 ['italy_serie_b','Italia','Serie B'],['efl_champ','Inghilterra','Championship'],
 ['spain_la_liga','Spagna','La Liga'],['germany_bundesliga','Germania','Bundesliga'],
 ['france_ligue_one','Francia','Ligue 1'],['netherlands_eredivisie','Paesi Bassi','Eredivisie'],
 ['portugal_primeira_liga','Portogallo','Liga Portugal'],['uefa_champs_league','UEFA','Champions League'],
 ['uefa_europa_league','UEFA','Europa League'],['uefa_europa_conference_league','UEFA','Conference League'],
 ['italy_coppa_italia','Italia','Coppa Italia'],['fa_cup','Inghilterra','FA Cup'],
 ['spain_copa_del_rey','Spagna','Copa del Rey'],['germany_dfb_pokal','Germania','DFB Pokal'],
] as const
const chiavi=serie.map(([id])=>'soccer_'+id)
export function calendarioOA(d:any,key:string,t:number):Evento|null{
 const i=chiavi.indexOf(key),inizio=Date.parse(d?.commence_time)
 if(i<0||!Number.isFinite(inizio)||d.sport_key!==key||!/^\w{1,100}$/.test(d.id)||!d.home_team||!d.away_team||d.home_team===d.away_team)return null
 const e:Evento={id:'oa:'+key+':'+d.id,lega:-100-i,stagione:new Date(inizio).getUTCFullYear(),campionato:serie[i][2],paese:serie[i][1],casa:d.home_team,ospite:d.away_team,inizio,stato:inizio>t?'Programmato':'In corso',letto:t,fonte:'The Odds API'}
 let data=0
 for(const b of d.bookmakers??[]){
  const q=b.markets?.find((m:any)=>m.key==='h2h')
  const a=Date.parse(q?.last_update??b.last_update)
  if(!q||!Number.isFinite(a)||a<=data||a>t+30000)continue
  const prezzi=[d.home_team,'Draw',d.away_team].map(n=>q.outcomes?.find((o:any)=>o.name===n)?.price)
  if(!prezzi.every(p=>Number.isFinite(p)&&p>1&&p<=1000))continue
  data=a
  e.esterno={origine:key,aggiornato:a,scade:Math.min(inizio,a+(inizio-t>6*ora?2*ora:15*minuto),inizio-6*ora>t?inizio-6*ora:inizio),prezzi:prezzi.map(p=>Math.round(p*1000))}
 }
 return e
}
export function listinoOA(e:Evento,t:number):Riga[]{
 const a=e.esterno
 if(!a||t>=a.scade||t>=e.inizio||e.stato!=='Programmato')return []
 return a.prezzi.map((quota,i)=>({id:'F:'+['1','X','2'][i],gruppo:'Esito',nome:['1','X','2'][i],quota,probabilita:1000/quota,rimborso:0}))
}
export function alternativa(k:KV,token:string,pendenti:()=>string[],trasporto=fetch){
 let inCorso=false
 return async (t:number,necessaria:boolean)=>{
  if(inCorso)return
  const vecchio=k.get('oa')??{}
  if(!token){if(necessaria&&!vecchio.msg)k.put('oa',{msg:'The Odds API non configurata'});return}
  const sospesi=new Set(pendenti().filter(x=>x.startsWith('oa:')))
  if((!necessaria&&!sospesi.size)||t<vecchio.prossimo)return
  inCorso=true
  const data=new Date(t).toISOString().slice(0,10),mese=data.slice(0,7)
  const b=vecchio.mese===mese?vecchio:{mese,usati:0,residui:500,prelievi:{},esiti:{},catalogo:[]}
  if(b.data!==data){b.data=data;b.oggi=0;b.liste=0}
  const configurato=Number(process.env.PZ7_LIMITE_ODDS??470)
  const limite=Number.isSafeInteger(configurato)?Math.min(configurato,470):470
  const gara:Evento[]=k.get('oaGare')??[]
  const m=new Map(gara.filter(x=>x.inizio>t-8*24*ora||sospesi.has(x.id)).map(x=>[x.id,x]))
  async function scarica(key:string,tipo:'sports'|'odds'|'scores'){
   const costo=tipo==='sports'?0:tipo==='scores'?2:1
   if(costo&&(b.usati+costo>limite||b.residui-costo<30||b.oggi+costo>16))throw Error('Riserva crediti raggiunta')
   const u=new URL('https://api.the-odds-api.com/v4/sports/'+(key?key+'/'+tipo:''))
   u.searchParams.set('apiKey',token)
   if(tipo==='odds'){u.searchParams.set('regions','eu');u.searchParams.set('markets','h2h');u.searchParams.set('oddsFormat','decimal')}
   if(tipo==='scores')u.searchParams.set('daysFrom','3')
   b.usati+=costo;b.residui-=costo;b.oggi+=costo;b.prossimo=t+30*minuto
   if(tipo==='odds'){b.liste++;b.prelievi[key]=t}
   if(tipo==='scores')b.esiti[key]=t
   k.put('oa',b);await k.salva()
   const r=await trasporto(u,{signal:AbortSignal.timeout(10000),redirect:'error'})
   const leggi=(x:string)=>{const a=r.headers.get('x-requests-'+x);return a&&/^\d+$/.test(a)?Number(a):undefined}
   const rimaste=leggi('remaining'),spese=leggi('used'),ultimo=leggi('last')
   if(rimaste!==undefined)b.residui=Math.min(b.residui,rimaste)
   if(spese!==undefined)b.usati=Math.max(b.usati,spese)
   b.ultimo=ultimo
   if(!r.ok)throw Error(r.status===401||r.status===403?'Accesso rifiutato':r.status===429?'Limite richieste':'Fonte offline')
   const lista=await r.json()
   if(!Array.isArray(lista))throw Error('Fonte offline')
   if(trasporto===fetch)console.info('PZ5 OA',tipo,key||'catalogo',r.status,lista.length,'costo',ultimo,'residui',rimaste)
   return lista
  }
  try{
   if(!b.aggiornato||t-b.aggiornato>24*ora){
    const sport=await scarica('','sports')
    b.catalogo=chiavi.filter(key=>sport.some(s=>s.key===key&&s.active===true&&!s.has_outrights));b.aggiornato=t
   }
   const gara=[...m.values()].find(e=>sospesi.has(e.id)&&!e.verificato&&e.inizio+110*minuto<t&&t-(b.esiti[e.id.split(':')[1]]??0)>=ora)
   if(gara){
    const key=gara.id.split(':')[1]
    for(const r of await scarica(key,'scores')){
     const e=m.get('oa:'+key+':'+r.id)
     if(!e||r.sport_key!==key||r.home_team!==e.casa||r.away_team!==e.ospite)continue
     const stato=String(r.status??'').toLowerCase()
     if(['canceled','cancelled','postponed'].includes(stato)||Date.parse(r.commence_time)!==e.inizio){if(Number.isFinite(Date.parse(r.commence_time))||stato)m.set(e.id,{...e,stato:'Annullato',letto:t});continue}
     const [a,b]=[e.casa,e.ospite].map(n=>r.scores?.find((x:any)=>x.name===n)?.score)
     if(!r.completed||![a,b].every(x=>/^\d{1,2}$/.test(String(x))))continue
     // Le coppe possono includere rigori. Il feed non espone il 90° separato.
     if(e.lega<=-109)continue
     const gol={id:e.id,inizio:e.inizio,casa:e.casa,ospite:e.ospite,a:Number(a),b:Number(b)}
     m.set(e.id,{...e,stato:'Terminato',gol,letto:t,verificato:e.gol?.a===gol.a&&e.gol.b===gol.b&&t-e.letto>=30*minuto?t:undefined})
    }
   }
   if(necessaria&&b.liste<12){
    const keys=(b.catalogo as string[]).filter(id=>t-(b.prelievi[id]??0)>= (id===chiavi[0]?2:12)*ora)
    const key=keys.includes(chiavi[0])?chiavi[0]:keys.sort((a,c)=>(b.prelievi[a]??0)-(b.prelievi[c]??0))[0]
    if(key){
     const rows=await scarica(key,'odds')
     for(const [id,e] of m)if(id.startsWith('oa:'+key+':')&&e.inizio>t)m.set(id,{...e,esterno:undefined,stato:'In verifica'})
     for(const row of rows){
      const e=calendarioOA(row,key,t)
      if(!e||e.inizio<t||m.get(e.id)?.verificato)continue
      if(e.lega<=-109)e.esterno=undefined
      m.set(e.id,e)
     }
    }
   }
   const prossimi=[...m.values()].filter(e=>e.inizio>t&&e.inizio<t+7*24*ora)
   const valide=prossimi.filter(e=>listinoOA(e,t).length)
   b.msg=!prossimi.length?'Nessun incontro nei prossimi sette giorni':!valide.length?'Calendario disponibile, quote sospese':valide.length+' incontri 1X2'
   b.errore=false;b.prossimo=t+(b.liste===1?10:60)*minuto
   if(trasporto===fetch)console.info('PZ5 OA stato',b.catalogo.length,prossimi.length,valide.length,b.usati,b.residui)
  }catch(e){
   const msg=e instanceof Error?e.message:''
   b.errore=true;b.msg=['Riserva crediti raggiunta','Accesso rifiutato','Limite richieste','Fonte offline'].includes(msg)?msg:'Fonte offline'
   b.prossimo=t+(b.msg==='Accesso rifiutato'?6:1)*ora
   if(trasporto===fetch)console.info('PZ5 OA sospesa',b.msg)
  }finally{b.ultimoSync=t;k.put('oaGare',[...m.values()]);k.put('oa',b);try{await k.salva()}finally{inCorso=false}}
 }
}
