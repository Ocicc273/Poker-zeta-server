// PZ Odds Engine. Soltanto dati calcistici precedenti all'incontro.
// Nessuna dipendenza dal conto, dall'utente, dalla rete o dall'orologio.
export type Esito = {a:number;b:number;h?:number;k?:number;prima?:number;ultima?:number}
export type Gara = Esito & {id:string;inizio:number;casa:string;ospite:string}
export type Tasso = {casa:number;ospite:number;campione:number;affidabilita:number;primaFrazione:number|null;dati:string[]}
export type Riga = {id:string;gruppo:string;nome:string;quota:number;probabilita:number;rimborso:number}
export const VERSIONE='PZ Odds Engine 1.0'
const giorno=86400000
function limite(x:number,min:number,max:number){return Math.max(min,Math.min(x,max))}
export function stima(partite:Gara[],casa:string,ospite:string,ora:number){
  const elenco=partite.filter(p=>p.inizio+3*3600000<ora&&p.inizio>ora-540*giorno)
    .sort((a,b)=>a.inizio-b.inizio||a.id.localeCompare(b.id))
  const club=()=>({elo:1500,n:0,per:0,contro:0,locali:0,giocate:0})
  const m=new Map<string,ReturnType<typeof club>>()
  function leggi(k:string){if(!m.has(k))m.set(k,club());return m.get(k)!}
  let casaGol=0,fuoriGol=0,peso=0,gol1=0,gol=0,tempi=0
  for(const p of elenco){
    const c=leggi(p.casa),o=leggi(p.ospite)
    // Elo neutro. L'effetto campo viene introdotto una volta, nelle medie distinte.
    const delta=22*((p.a===p.b ? .5:p.a>p.b?1:0)-1/(1+10**((o.elo-c.elo)/400)))
    c.elo+=delta;o.elo-=delta
    const w=2**(-(ora-p.inizio)/(110*giorno))
    casaGol+=w*p.a;fuoriGol+=w*p.b;peso+=w
    c.locali+=w
    for(const [x,a,b] of [[c,p.a,p.b],[o,p.b,p.a]] as const){
      x.n+=w;x.per+=w*a;x.contro+=w*b;x.giocate++
    }
    if(p.h!==undefined&&p.k!==undefined){tempi++;gol1+=w*(p.h+p.k);gol+=w*(p.a+p.b)}
  }
  if(elenco.length<30||peso<8||Math.min(casaGol,fuoriGol)<1)return null
  const C=leggi(casa),O=leggi(ospite),mc=casaGol/peso,mo=fuoriGol/peso
  if(!C.n&&!O.n)return null
  function coeff(k:string){
    const x=leggi(k),g=x.n-x.locali
    return [(x.per+6)/(x.locali*mc+g*mo+6),(x.contro+6)/(g*mc+x.locali*mo+6)]
  }
  const [ac,dc]=coeff(casa),[ao,dof]=coeff(ospite)
  // Miscela fra stimatori, non prodotto di correzioni di forma correlate.
  const e=limite((C.elo-O.elo)/800,-.45,.45)
  return {casa:limite(mc*(.82*ac*dof+.18*Math.exp(e)),.16,4.5),
    ospite:limite(mo*(.82*ao*dc+.18*Math.exp(-e)),.16,4.5),
    campione:elenco.length,affidabilita:Math.min(1,Math.min(C.n,O.n)/12),
    primaFrazione:tempi>=30&&tempi>=.9*elenco.length&&gol>10?limite(gol1/gol,.22,.7):null,
    dati:elenco.map(p=>p.id)}
}
function poisson(l:number){
  if(!(l>0&&l<=4.5))throw Error('Intensità non valida')
  const v=[Math.exp(-l)]
  for(let i=1;i<=27;i++)v.push(v[i-1]*l/i)
  return v
}
export function matrice(a:number,b:number){
 const casa=poisson(a),ospite=poisson(b)
 const p=casa.map(x=>ospite.map(y=>x*y))
 const massa=p.flat().reduce((s,x)=>s+x,0)
 if(Math.abs(1-massa)>1e-10)throw Error('Coda non trascurabile')
 return {p:p.map(r=>r.map(x=>x/massa)),residuo:Math.max(0,1-massa)}
}
function segno(a:number,b:number){return a===b?'X':a>b?'1':'2'}
function chance(a:number,b:number){return segno(a,b)}
// 2 = vincita, -2 = perdita, 0 = rimborso, ±1 = metà rimborsata.
export function esito(id:string,s:Esito):number|null{
 const [m,f,v]=id.split(':')
 const {a,b,h,k}=s,tot=a+b,r=segno(a,b)
 const ok=(x:boolean)=>x?2:-2
 if(m==='C'){const p=esito(f.replaceAll('_',':'),s),q=esito(v.replaceAll('_',':'),s);return p===null||q===null?null:ok(p===2&&q===2)}
 if(m==='F')return ok(f.includes(r))
 if(m==='D')return r==='X'?0:ok(r===f)
 if(m==='R')return ok(a===Number(f)&&b===Number(v))
 if(m==='P')return ok(tot%2===Number(f))
 if(m==='G')return ok((a*b>0)===(f==='S'))
 if(m==='U'||m==='O'){const t=f==='A'?a:f==='B'?b:tot;return ok(m==='U'?t<Number(v):t>Number(v))}
 if(m==='M'){const t=f==='A'?a:f==='B'?b:tot;return ok(t>=Number(v[0])&&t<=Number(v[1]))}
 if(m==='V')return ok(f==='1'?a>b&&!b:b>a&&!a)
 if(m==='Z')return ok((f==='1'?b:a)===0)
 if(m==='E')return ok(chance(a+Number(v),b)===f)
 if(m==='H'){
   const q=Number(v),d=4*(f==='1'?a-b:b-a)
   return Math.sign(d+q-Math.abs(q%2))+Math.sign(d+q+Math.abs(q%2))
 }
 if(m==='primo'||m==='ultimo'){
   const z=m==='primo'?s.prima:s.ultima
   return z===undefined?null:ok(z===Number(f))
 }
 if(h===undefined||k===undefined)return null
 if(m==='PF')return ok(segno(h,k)===f&&r===v)
 if(m==='T')return ok(segno(h+k,tot-h-k)===f)
 if(m==='PT'||m==='ST'){
   const x=m==='PT'?h:a-h,y=m==='PT'?k:b-k
   return f==='F'?ok(segno(x,y)===v):f==='G'?ok((x*y>0)===(v==='S')):ok(f==='U'?x+y<Number(v):x+y>Number(v))
 }
 return null
}
const segni=['1','X','2'],doppi=['1X','12','X2'],soglie=[.5,1.5,2.5,3.5,4.5,5.5,6.5]
const intervalli=['12','13','14','23','24','25','34','35','46']
export function listino(tempi:boolean,sequenza:boolean){
 const righe:{id:string;gruppo:string;nome:string}[]=[]
 function piu(id:string,gruppo:string,nome:string){righe.push({id,gruppo,nome})}
 for(const f of [...segni,...doppi]){
   piu('F:'+f,'Esito',f)
   const combina=(id:string,n:string)=>piu('C:F_'+f+':'+id,'Combinazioni',f+' + '+n)
   for(const g of ['S','N'])combina('G_'+g,g==='S'?'Gol':'No gol')
   for(const l of soglie)for(const m of ['O','U'])combina(m+'_T_'+l,m+' '+l)
   if(f==='1'||f==='2'){
     piu('D:'+f,'Esito',f+' · pari rimborsato')
     piu('V:'+f,'Squadre',f+' vince a zero')
     piu('Z:'+f,'Squadre',f+' porta inviolata')
     for(const v of intervalli)combina('M_T_'+v,'Multigol '+v[0]+'–'+v[1])
   }
 }
 for(const i of [0,1]){piu('P:'+i,'Esito',i?'Dispari':'Pari');piu(i?'G:S':'G:N','Esito',i?'Gol':'No gol')}
 for(let a=0;a<=6;a++)for(let b=0;b<=6;b++)piu('R:'+a+':'+b,'Esatto',a+' – '+b)
 for(const f of ['T','A','B']){
   const squadra=f==='A'?'Casa':f==='B'?'Ospite':'Totale'
   for(const l of soglie)for(const m of ['O','U']){
     const titolo=(m==='O'?'Over ':'Under ')+l
     piu(m+':'+f+':'+l,squadra,f!=='T'&&l===.5?(m==='O'?'Segna':'Non segna'):titolo)
     if(f==='T')for(const g of ['S','N'])piu('C:G_'+g+':'+m+'_T_'+l,'Combinazioni',(g==='S'?'Gol':'No gol')+' + '+titolo)
   }
   for(const r of intervalli)piu('M:'+f+':'+r,squadra,'Multigol '+r[0]+'–'+r[1])
 }
 for(let q=-10;q<=10;q++){
  if(q%4===0)for(const f of segni)piu('E:'+f+':'+q/4,'Handicap europeo',f+' · casa '+q/4)
  for(const f of ['1','2'])piu('H:'+f+':'+q,'Handicap asiatico',f+' · '+q/4)
 }
 if(sequenza)for(const g of ['primo','ultimo'])for(const i of [0,1,2])piu(g+':'+i,'Ordine gol',g+' · '+['nessuno','casa','ospite'][i])
 if(tempi){
  for(const f of segni){
   piu('T:'+f,'Tempi','Più reti · '+(f==='X'?'pari':f==='1'?'1°':'2°'))
   for(const v of segni)piu('PF:'+f+':'+v,'Parziale / finale',f+'/'+v)
  }
  for(const m of ['PT','ST']){
    for(const f of segni)piu(m+':F:'+f,m,m+' '+f)
    for(const g of ['S','N'])piu(m+':G:'+g,m,m+(g==='S'?' Gol':' No gol'))
    for(const l of soglie)for(const v of ['O','U'])piu(m+':'+v+':'+l,m,m+' '+v+' '+l)
  }
 }
 return righe
}

// Integrare l'esito sullo stesso spazio campionario mantiene la correlazione.
// w/l includono frazioni di posta. Coefficiente equo = 1+l/w, millesimi.
function campioni(a:number,b:number){
 const {p}=matrice(a,b)
 return p.flatMap((r,i)=>r.map((v,j)=>({s:{a:i,b:j},v}))).filter(x=>x.v>1e-14)
}
export function prezza(t:Tasso,sequenza=false){
 const griglia=campioni(t.casa,t.ospite)
 const f=t.primaFrazione
 const pt=f?campioni(t.casa*f,t.ospite*f):[],st=f?campioni(t.casa*(1-f),t.ospite*(1-f)):[]
 const parziali=new Map<string,number>()
 for(const x of pt)for(const y of st){
   const h=x.s.a,k=x.s.b,a=h+y.s.a,b=k+y.s.b
   for(const id of ['PF:'+segno(h,k)+':'+segno(a,b),'T:'+segno(h+k,y.s.a+y.s.b)])
     parziali.set(id,(parziali.get(id)??0)+x.v*y.v)
 }
 const righe:Riga[]=[]
 for(const r of listino(!!f,sequenza)){
  let w=0,l=0
  if(parziali.has(r.id)){w=parziali.get(r.id)!;l=1-w}
  else if(/^(primo|ultimo):/.test(r.id)){
   const zero=Math.exp(-t.casa-t.ospite),c=(1-zero)*t.casa/(t.casa+t.ospite)
   w=[zero,c,1-zero-c][Number(r.id.at(-1))];l=1-w
  }else {
   const primo=r.id.startsWith('PT:'),secondo=r.id.startsWith('ST:')
   for(const {s,v} of primo?pt:secondo?st:griglia){
    const e=esito(r.id,primo?{...s,h:s.a,k:s.b}:secondo?{...s,h:0,k:0}:s)
    if(e===null)throw Error('Dati insufficienti')
    if(e>0)w+=v*e/2
    if(e<0)l-=v*e/2
   }
  }
  const quota=Math.floor(1000*(1+l/w)+1e-6) // Mai a favore di chi gioca: si arrotonda per difetto.
  if(w>0&&quota>1000&&quota<=1000000)righe.push({...r,quota,probabilita:w,rimborso:Math.max(0,1-w-l)})
 }
 return righe
}
export function backtest(gare:Gara[]){
 let n=0,brier=0,log=0
 const classi=Array.from({length:10},()=>({n:0,previste:0,osservate:0}))
 const ord=[...gare].sort((a,b)=>a.inizio-b.inizio)
 for(const x of ord){
   const t=stima(ord,x.casa,x.ospite,x.inizio)
   if(!t)continue
   const p=[0,0,0],risultato=segni.indexOf(segno(x.a,x.b))
   for(const {s,v} of campioni(t.casa,t.ospite))p[segni.indexOf(segno(s.a,s.b))]+=v
   for(let i=0;i<3;i++){
    const y=Number(i===risultato),c=classi[Math.min(9,Math.floor(p[i]*10))]
    c.n++;c.previste+=p[i];c.osservate+=y;brier+=(p[i]-y)**2
   }
   log-=Math.log(Math.max(p[risultato],1e-15));n++
 }
 return n?{n,brier:brier/n,logLoss:log/n,classi:classi.filter(c=>c.n).map(c=>({n:c.n,p:c.previste/c.n,y:c.osservate/c.n}))}:null
}
