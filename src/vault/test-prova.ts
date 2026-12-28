import {strict as assert} from 'node:assert'
import {randomUUID,randomBytes} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'
import {mkdtempSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {collaudo,laterali} from '../../staging/plaza-7.mjs'
import {eclipse,innesta} from './estensioni.js'

assert.equal(laterali(0,0,0,2,2).trio,202)
assert.equal(laterali(0,0,0,2,2).pari,52)
assert.equal(laterali(0,13,27,2,2).pari,14)
assert.equal(laterali(0,26,27,2,2).pari,26)
assert.equal(laterali(0,1,2,0,2).trio,82)
assert.equal(laterali(0,11,25,0,2).trio,22)
assert.equal(laterali(0,1,12,0,2).trio,12)
assert.equal(laterali(2,15,28,0,2).trio,62)
for(let i=0;i<20;i++){
 const v=eclipse(Array(15).fill(i%6),1000)
 assert.equal(v.libro.linee.length,20)
 assert.equal(new Set(v.libro.linee.map(x=>x.indice)).size,20)
}
assert.equal(eclipse(Array(15).fill(7),1000).premio,215000)
assert.equal(eclipse(Array(15).fill(6),1000).premio,10000)
assert.throws(()=>eclipse(Array(15).fill(7),110))
const dir=mkdtempSync(join(tmpdir(),'pz-extra-'))
const volume={file:join(dir,'plaza.sqlite'),chiave:randomBytes(48).toString('base64url'),ripresa:false}
const m=collaudo(['http://127.0.0.1'],volume,true)
let stop:(()=>void)|undefined
try{
 const gioco=m.chiudi.individuale!
 const db=new DatabaseSync(volume.file)
 stop=innesta(gioco,db)
 const prova=(u:string,tipo:string,d={})=>gioco.richiesta(u,{tipo,...d})
 const u=randomUUID(),saldo=prova(u,'leggi').stato.punti
 const p={posta:100,chiave:randomUUID(),versione:0,pp:37,tre:25}
 const a=prova(u,'laterali',p)
 assert(a.ok)
 const h=a.stato.turni[0]
 const conto=laterali(h.tue[0],h.tue[1],h.banco[0],37,25)
 assert.equal(a.stato.punti,saldo-162+conto.pari+conto.trio)
 assert.equal(prova(u,'laterali',p).stato.punti,a.stato.punti)
 assert(!prova(u,'laterali',{...p,pp:4}).ok)
 assert.equal(db.prepare('SELECT COUNT(*) AS n FROM l2_ricevute WHERE utente=? AND addebito=162').get(u)?.n,1)
 // Le distribuzioni controllate (naturale, split, colori) restano nel test
 // del motore sorgente. Questo test entra dal pacchetto reale di staging.
 const q=randomUUID(),x={posta:1000,chiave:randomUUID(),versione:0}
 const v=prova(q,'eclisse',x)
 assert(v.ok)
 assert.equal(v.stato.turni[0].rulli.length,15)
 assert.equal(prova(q,'eclisse',x).stato.punti,v.stato.punti)
 assert.equal(db.prepare('SELECT COUNT(*) AS n FROM l2_ricevute WHERE utente=? AND addebito=1000').get(q)?.n,1)
 assert(!prova(q,'eclisse',{...x,posta:-1000}).ok)
 assert(!prova(q,'eclisse',{...x,chiave:randomUUID()}).ok)
 console.info('PZ4 extra OK')
}finally{
 stop?.();await m.chiudi();rmSync(dir,{recursive:true,force:true})
}
