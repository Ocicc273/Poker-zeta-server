// Solo per il controllo iniziale nell'istanza Render di prova. Mai registrare la risposta del provider.
export async function verificaFootball() {
  const chiave=process.env.API_FOOTBALL_KEY?.trim()
  if(!chiave) return console.info("PZ4 assente")
  let rimasti=0
  async function get(percorso:string) {
    const nome=percorso.split("?")[0]
    const r=await fetch("https://v3.football.api-sports.io/"+percorso, {
      headers:{"x-apisports-key":chiave!},signal:AbortSignal.timeout(10500),redirect:"error"
    })
    const v=await r.json()
    const limite=r.headers.get("x-ratelimit-requests-remaining")
    if(limite!==null)rimasti=Number(limite)
    const errori=Object.keys(v.errors??{}).length>0
    const messaggio=errori?JSON.stringify(v.errors):""
    const anni=messaggio.match(/\b20\d\d\b/g)?.slice(0,4)
    console.info("PZ4 richiesta",nome,r.status,rimasti,errori?(/season|plan/i.test(messaggio)?"piano":/key|access/i.test(messaggio)?"accesso":"errore"):"ok",anni?.join("-")??"")
    if(!r.ok||errori)throw Error()
    return v.response
  }
  try{
    const stato=await get("status")
    const libero=String(stato.subscription?.plan).toLowerCase()==="free"
    const limite=Number(stato.requests?.limit_day),usati=Number(stato.requests?.current)
    rimasti=limite-usati
    console.info("PZ4 piano",libero?"free":"altro",!!stato.subscription?.active,limite,usati)
    if(!libero||!stato.subscription.active||!(rimasti>14)||usati>=86)return
    const campionati=await get("leagues?current=true")
    for(const c of campionati){
      if(c.country?.name!=="Italy"||c.league?.name!=="Serie A")continue
      const id=Number(c.league.id)
      for(const s of c.seasons){
        if(!s.current||!(rimasti>12))continue
        const anno=Number(s.year)
        if(!Number.isInteger(anno)||!Number.isInteger(id))continue
        console.info("PZ4 SerieA",id,anno,!!s.coverage?.fixtures?.statistics_fixtures,!!s.coverage?.standings)
        const eventi=await get("fixtures?league="+id+"&season="+anno)
        let finiti=0,prossimi=0,esempio=0
        for(const e of eventi){
          if(e.fixture.status.short==="FT"){finiti++;esempio=Number(e.fixture.id)}
          if(e.fixture.status.short==="NS"&&e.fixture.timestamp*1000>Date.now())prossimi++
        }
        console.info("PZ4 incontri",eventi.length,finiti,prossimi)
        if(esempio>0&&s.coverage?.fixtures?.statistics_fixtures&&rimasti>11){
          const dati=await get("fixtures/statistics?fixture="+esempio)
          console.info("PZ4 statistiche",dati.length,Number(dati[0]?.statistics?.length??0))
        }
        return
      }
    }
    console.info("PZ4 SerieA non disponibile")
  }catch{console.info("PZ4 verifica sospesa")}
}
