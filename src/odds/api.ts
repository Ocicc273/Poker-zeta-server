// Solo il pianificatore può chiamare il provider. Nessuna rotta HTTP usa questo modulo per interrogare la rete.
import { backtest, type Gara } from './modello.js'
export type KV={get:(k:string)=>any;put:(k:string,v:unknown)=>void;salva:()=>Promise<void>}
const ora=3600000, giorno=24*ora
const priorita=[
 'Italy|Serie A,Serie B,Coppa Italia','England|Premier League,Championship,FA Cup',
 'Spain|La Liga,Copa del Rey','Germany|Bundesliga,DFB Pokal','France|Ligue 1',
 'World|UEFA Champions League,UEFA Europa League,UEFA Europa Conference League,UEFA Conference League',
 'Netherlands|Eredivisie','Portugal|Primeira Liga,Liga Portugal','Turkey|Süper Lig,Super Lig',
 'Scotland|Premiership','Saudi-Arabia|Pro League','USA|Major League Soccer',
 'Brazil|Serie A','Argentina|Liga Profesional Argentina,Primera División',
 'World|CONMEBOL Libertadores,World Cup,Euro Championship,UEFA Nations League,World Cup - Qualification'
]
const nomi=priorita.flatMap(v=>{const [paese,serie]=v.split('|');return serie.split(',').map(nome=>paese+'|'+nome)})
export function scegli(catalogo:any[]){
 return catalogo.flatMap(c=>{
  const paese=c.country?.name,nome=c.league?.name,id=c.league?.id
  const ordine=nomi.findIndex(n=>n===paese+'|'+nome||(n.endsWith('Qualification')&&(paese+'|'+nome).startsWith(n)))
  const s=c.seasons?.find((x:any)=>x.current)
  if(ordine<0||!s||!Number.isInteger(id)||!Number.isInteger(s.year))return []
  return [{id,nome,paese,ordine,stagione:s.year,fine:s.end,stat:!!s.coverage?.fixtures?.statistics_fixtures,classifica:!!s.coverage?.standings}]
 }).sort((a,b)=>a.ordine-b.ordine)
}
type Lega=ReturnType<typeof scegli>[number]
export type Evento={id:string;lega:number;stagione:number;campionato:string;paese:string;casa:string;ospite:string;inizio:number;stato:string;letto:number;verificato?:number;gol?:Gara;live?:string;fonte?:string;esterno?:{origine:string;aggiornato:number;scade:number;prezzi:number[]}}
export function normalizza(g:any,c:Lega,letto:number,prima?:Evento):Evento|null{
 const f=g.fixture,t=g.teams
 if(g.league?.id!==c.id||g.league?.season!==c.stagione||!Number.isSafeInteger(f?.id)||!Number.isSafeInteger(f.timestamp)||!t?.home?.name||!t.away?.name)return null
 const cod=f.status?.short
 const stato=cod==='NS'?'Programmato':['FT','AET','PEN'].includes(cod)?'Terminato':cod==='PST'?'Rinviato':cod==='CANC'?'Annullato':['SUSP','INT'].includes(cod)?'Sospeso':['1H','2H','HT','ET','BT','P','LIVE'].includes(cod)?'In corso':'In verifica'
 const e:Evento={id:String(f.id),lega:c.id,stagione:c.stagione,campionato:c.nome,paese:c.paese,casa:t.home.name,ospite:t.away.name,inizio:f.timestamp*1000,stato,letto}
 const valid=(x:any)=>[x?.home,x?.away].every(g=>Number.isSafeInteger(g)&&g>=0)
 // score.fulltime è il risultato dei tempi regolamentari inclusi i recuperi. Mai usare goals per liquidare.
 const z=g.score?.fulltime,h=g.score?.halftime
 if(stato==='In corso'&&valid(g.goals))e.live=g.goals.home+' – '+g.goals.away
 if(stato==='Terminato'&&valid(z)&&letto>=e.inizio+90*60000){
  e.gol={id:e.id,inizio:e.inizio,casa:e.casa,ospite:e.ospite,a:z.home,b:z.away}
  if(valid(h)&&h.home<=z.home&&h.away<=z.away){e.gol.h=h.home;e.gol.k=h.away}
  if(prima?.gol&&JSON.stringify(prima.gol)===JSON.stringify(e.gol))e.verificato=prima.verificato??(letto-prima.letto>=1800000?letto:undefined)
 }else if(stato==='Terminato')e.stato='In verifica'
 return e
}
export function prenota(k:KV,adesso:number,endpoint:string,voce:string){
 const data=new Date(adesso).toISOString().slice(0,10)
 const vecchio=k.get('budget')
 const b=vecchio?.data===data?vecchio:{data,usate:0,residue:100,voci:{},endpoint:{}}
 const base:Record<string,number>={calendari:20,statistiche:15,risultati:40,mirate:10,diagnostica:5}
 const limite=base[voce]??0
 // I risultati possono prendere in prestito 10 richieste non impegnate, con tetto aggregato invariato.
 if(!limite||b.usate>=90||b.residue<=10||(b.voci[voce]??0)>=limite+(voce==='risultati'?10:0))throw Error('Budget sospeso')
 b.usate++;b.residue--;b.voci[voce]=(b.voci[voce]??0)+1;b.endpoint[endpoint]=(b.endpoint[endpoint]??0)+1
 k.put('budget',b)
 return b
}
export function sincronizzatore(k:KV,pendenti:()=>string[],chiave:string,richiedi=fetch){
 let attivo=false
 async function get(path:string,voce:string){
  const b=prenota(k,Date.now(),path.split('?')[0],voce)
  await k.salva()
  const r=await richiedi(new URL(path,'https://v3.football.api-sports.io/').href,{headers:{'x-apisports-key':chiave.trim()},signal:AbortSignal.timeout(12000),redirect:'error'})
  const rimaste=r.headers.get('x-ratelimit-requests-remaining')
  if(rimaste!==null&&Number.isInteger(Number(rimaste)))b.residue=Math.min(b.residue,Number(rimaste))
  k.put('budget',b)
  if(!r.ok)throw Error(r.status===429?'Limite per minuto':r.status===401?'Chiave rifiutata':r.status===403?'Accesso non autorizzato':'HTTP '+r.status)
  const v=await r.json()
  if(richiedi===fetch)console.info("PZ4 fonte",path.split('?')[0],r.status,b.residue,Object.keys(v.errors??{}).length)
  if(Object.keys(v.errors??{}).length){
   const msg=Object.values(v.errors).map(String).join(' '),anni=msg.match(/\b20\d\d\b/g)?.map(Number)
   const categorie=[
     [/too many|rate.?limit|per minute/i,'Limite per minuto'],
     [/quota|daily|per day|for the day/i,'Limite giornaliero'],
     [/whitelist|not authorized|forbidden|blocked|not allowed|ip address|suspended/i,'Accesso non autorizzato'],
     [/missing|not sent|not provided/i,'Autenticazione mancante'],
     [/invalid.{0,30}(?:key|token)|(?:key|token).{0,30}(?:invalid|not valid|incorrect)|invalid key/i,'Chiave rifiutata'],
     [/endpoint|parameter|field|invalid request/i,'Parametro rifiutato'],
     [/plan|subscription/i,'Restrizione del piano'],
     [/internal|temporary|maintenance|server|timeout/i,'Servizio indisponibile']
   ] as const
   const categoria=categorie.find(([re])=>re.test(msg))?.[1]??'Fonte sospesa'
   if(richiedi===fetch)console.info("PZ4 motivo",categoria,Array.isArray(v.response)?'lista':typeof v.response)
   if(/plan|season/i.test(msg)&&anni?.length&&path.startsWith('fixtures?league=')){
    if(richiedi===fetch)console.info('PZ5 stagioni',Math.min(...anni),Math.max(...anni))
    k.put('restrizione',{min:Math.min(...anni),max:Math.max(...anni),letto:Date.now()})
    throw Error('Stagione esclusa')
   }
   throw Error(categoria)
  }
  return v.response
 }
 async function lavoro(oraMs:number){
  const stato=k.get('piano')
  if(!stato||!stato.free||oraMs>=stato.letto+giorno){
    const p=await get('status','diagnostica')
    const free=String(p.subscription?.plan).toLowerCase()==='free'&&['true','1'].includes(String(p.subscription?.active).toLowerCase())
    if(richiedi===fetch)console.info("PZ4 piano",free,typeof p.subscription?.active,Number(p.requests?.limit_day))
    const limite=Number(p.requests?.limit_day),residuo=limite-Number(p.requests?.current)
    const b=k.get('budget');b.residue=Number.isFinite(residuo)?Math.min(b.residue,residuo):0;k.put('budget',b)
    k.put('piano',{free,letto:oraMs,limite})
  }
  if(!k.get('piano').free)throw Error('Piano non abilitato')
  let leghe:Lega[]=k.get('leghe')??[]
  if(!leghe.length||oraMs-k.get('catalogo')>=7*giorno){
   leghe=scegli(await get('leagues?current=true','calendari'))
   k.put('leghe',leghe);console.info('PZ4 catalogo',leghe.map(c=>c.id).join(','));k.put('catalogo',oraMs)
  }
  if(!leghe.length)throw Error('Catalogo vuoto')
  const principale=leghe.find(x=>x.nome==='Serie A'&&x.paese==='Italy')
  if(!principale)throw Error('Serie A assente')
  const limite=k.get('restrizione')
  if(!limite||oraMs-limite.letto>=7*giorno){
   if(!k.get('sonda')||oraMs-k.get('sonda')>=7*giorno){
     try{
      const es=await get('fixtures?league='+principale.id+'&season='+principale.stagione,'calendari')
      if(!es.length)throw Error('Calendario vuoto')
      k.put('restrizione',null);k.put('sonda',oraMs);salvaGare(es,[principale],oraMs)
     }catch(e){if(!(e instanceof Error&&e.message==='Stagione esclusa'))throw e}
   }
  }
  const restr=k.get('restrizione')
  if(restr&&principale.stagione>restr.max){
    // Mai proporre il passato come calendario attivo.
    const archivio=k.get('archivio')
    if(!archivio||archivio.anno!==restr.max){
     const c={...principale,stagione:restr.max}
     const es=await get('fixtures?league='+c.id+'&season='+c.stagione,'statistiche')
     const partite=es.map((g:any)=>normalizza(g,c,oraMs)).flatMap((e:Evento|null)=>e?.gol?[e.gol]:[]) as Gara[]
     if(!partite.length)throw Error('Archivio assente')
     const report=backtest(partite)
     k.put('archivio',{anno:c.stagione,nome:c.nome,partite,report})
    }
    const a=k.get('archivio')
    if(!a.verifica){
      const stats=await get('fixtures/statistics?fixture='+a.partite.at(-1).id,'statistiche')
      a.verifica={squadre:stats.length,campi:stats[0]?.statistics?.length??0}
      k.put('archivio',a)
    }
    return {msg:'Stagione corrente esclusa dal piano Free. Archivio consultabile, pronostici sospesi.',intervallo:giorno}
  }
  const inAttesa=pendenti()
  const note:Evento[]=k.get('eventi')??[]
  const scadute=note.filter(e=>inAttesa.includes(e.id)&&!e.verificato&&e.inizio<oraMs&&oraMs-e.letto>=30*60000)
  if(scadute.length&&(k.get("budget")?.voci?.risultati??0)<50){
    const ids=scadute.slice(0,20).map(e=>e.id)
    salvaGare(await get('fixtures?ids='+ids.join('-'),'risultati'),leghe,oraMs)
  }
  // Una richiesta aggregata per giorno, mai per apertura. Rotazione progressiva.
  const date=Array.from({length:8},(_,i)=>new Date(oraMs+(i-1)*giorno).toISOString().slice(0,10))
  for(let i=0;i<date.length;i++){
    const d=date[i]
    if((k.get('budget')?.voci?.calendari??0)>=20)break
    if(oraMs-(k.get('data:'+d)??0)<(i<3?6:24)*ora)continue
    salvaGare(await get('fixtures?date='+d,'calendari'),leghe,oraMs)
    k.put('data:'+d,oraMs);break
  }
  for(const lega of leghe){
    if((k.get('budget')?.voci?.statistiche??0)>=15)break
    if(!k.get('eventi')?.some((x:Evento)=>x.lega===lega.id&&x.stato==='Programmato'))continue
    if(oraMs-(k.get('stats:'+lega.id)??0)<2*giorno)continue
    const es=await get('fixtures?league='+lega.id+'&season='+lega.stagione+'&status=FT','statistiche')
    salvaGare(es,[lega],oraMs);k.put('stats:'+lega.id,oraMs);break
  }
  return {msg:'API-Football · solo tempi regolamentari',intervallo:30*60000}
 }
 function salvaGare(es:any[],leghe:Lega[],letto:number){
  const eventi:Evento[]=k.get('eventi')??[]
  const m=new Map(eventi.map(e=>[e.id,e]))
  for(const g of es){
   const l=leghe.find(x=>x.id===g.league?.id)
   if(!l)continue
   const e=normalizza(g,l,letto,m.get(String(g.fixture?.id)))
   if(e)m.set(e.id,e)
  }
  k.put('eventi',[...m.values()].filter(e=>e.inizio>letto-550*giorno))
 }
 return async function aggiorna(){
   const now=Date.now()
   const passato=k.get('stato')
   if(attivo||!chiave)return
   // Una sola riconvalida del trasporto diretto. I deploy successivi rispettano la scadenza salvata.
   const profilo='pz5-verifica-singola'
   const nuovo=k.get('profiloHTTP')!==profilo
   if(now<(passato?.prossimo??0)&&!(nuovo&&passato.errore&&!/giornaliero|Budget|429/.test(passato.msg)))return
   if(nuovo&&passato?.errore)k.put('piano',null)
   k.put('profiloHTTP',profilo)
   attivo=true
   try{
    let stato:{msg:string;intervallo:number;errore?:boolean}
    try{stato=await lavoro(now)}catch(e){
     const msg=e instanceof Error&&/^(HTTP \d{3}|Budget sospeso|Stagione esclusa|Piano non abilitato|Catalogo vuoto|Serie A assente|Archivio assente|Fonte sospesa|Limite per minuto|Limite giornaliero|Accesso non autorizzato|Autenticazione mancante|Chiave rifiutata|Parametro rifiutato|Restrizione del piano|Servizio indisponibile|Calendario vuoto)$/.test(e.message)?e.message:'Rete non disponibile'
     if(richiedi===fetch)console.info("PZ4 avviso",msg,e instanceof TypeError?"tipo":e instanceof SyntaxError?"formato":e instanceof Error&&e.name==="TimeoutError"?"timeout":"risposta")
     stato={msg,errore:true,intervallo:/giornaliero|Budget/.test(msg)?giorno:/Chiave|Autenticazione|autorizzato|HTTP 40[13]/.test(msg)?6*ora:2*ora}
    }
    const a=k.get('archivio')
    k.put('stato',{...stato,ultimo:now,prossimo:now+stato.intervallo})
    await k.salva()
    if(richiedi===fetch)console.info('PZ4 sync',k.get('budget')?.usate,k.get('budget')?.residue,k.get('leghe')?.length,a?.anno,a?.partite.length,a?.report?.n,a?.report?.brier,a?.report?.logLoss,a?.verifica?.squadre,a?.verifica?.campi,stato.errore?'sospeso':'ok')
   }finally{attivo=false}
 }
}
