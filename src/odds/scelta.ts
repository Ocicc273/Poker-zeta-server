// La chiave resta nella chiusura del processo di collaudo. Il vecchio lettore
// del bundle non deve avviare un secondo pianificatore sullo stesso conto.
let alternativa=''
export function prepara(v:NodeJS.ProcessEnv){
 alternativa=v.THE_ODDS_API_KEY?.trim()??''
 delete v.THE_ODDS_API_KEY
 console.info('PZ5 configurazione',!!v.API_FOOTBALL_KEY?.trim(),!!alternativa,v.PZ_SPORT_SOURCE==='odds-api'?'odds-api':'auto')
}
export const riserva=()=>alternativa
