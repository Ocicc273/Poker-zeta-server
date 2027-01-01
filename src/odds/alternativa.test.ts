import assert from 'node:assert/strict'
import {alternativa,listinoOA} from './alternativa.js'
import type {KV} from './api.js'
const cache=new Map(),kv:KV={get:x=>cache.get(x),put:(x,y)=>cache.set(x,y),salva:async()=>{}}
const key='soccer_italy_serie_a'
const t=Date.UTC(2032,3,16)
let calls=0
const esegui=alternativa(kv,'prova',()=>[],async uri=>{
 calls++
 const catalogo=String(uri).includes('sports/?')
 return Response.json(catalogo?[{key,active:true}]:[{sport_key:key,id:'test',home_team:'A',away_team:'B',commence_time:new Date(t+86400000).toISOString(),
 bookmakers:[{markets:[{key:'h2h',last_update:new Date(t).toISOString(),outcomes:[{name:'A',price:2},{name:'Draw',price:3},{name:'B',price:4}]}]}]}],{headers:{'x-requests-used':'14','x-requests-remaining':'486','x-requests-last':catalogo?'0':'1'}})
})
await Promise.all(Array.from({length:100},()=>esegui(t,true)))
assert.equal(calls,2)
const e=kv.get('oaGare')[0]
assert.deepEqual(listinoOA(e,t).map(x=>x.quota),[2000,3000,4000])
assert.equal(listinoOA(e,t+7200000).length,0)
kv.get('oa').usati=470
await esegui(t+10800000,true)
assert.equal(calls,2)
assert.equal(kv.get('oa').msg,'Riserva crediti raggiunta')
console.info('Fonte alternativa, scadenze, deduplica e riserva OK')
