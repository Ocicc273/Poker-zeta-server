import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { filmoteca, importa } from "./filmati.js";

test("Solo clip storiche coerenti e autorizzate, scadenza, file alterato e revoca",async (t)=>{
 const base=mkdtempSync(join(tmpdir(),"codifica-r3-"));
 try{
  const catalogo=join(base,"titoli");mkdirSync(catalogo,{mode:0o700});
  const mp4=join(base,"nero.mp4"),diritti=join(base,"documento"),json=join(base,"scheda.json");
  assert.deepEqual(filmoteca(catalogo).indice(Date.now()),[]);
  if(spawnSync("ffmpeg",["-version"]).status!==0){t.skip("ffmpeg assente");return}
  // Due fotogrammi piatti in una directory temporanea. Nessun evento e nessun dato di gioco.
  assert.equal(spawnSync("ffmpeg",["-v","error","-f","lavfi","-i","color=black:s=640x360:r=2:d=1","-c:v","libx264","-pix_fmt","yuv420p","-movflags","+faststart",mp4]).status,0);
  writeFileSync(diritti,"TEST DI TRASPORTO RISERVATO");
  const hash=(f:string)=>createHash("sha256").update(readFileSync(f)).digest("hex");
  const t0=Date.now();
  const q={evento:"storico-codifica",titolo:"Solo test",disciplina:"calcio",tratto:"estratto",esito:"nessun evento",fonte:"test",terminato:t0-1000,validoFino:t0+60000,ambito:"collaudo-privato",corrispondenzaVerificata:true,sha256:hash(mp4),documento:hash(diritti)};
  const salva=(d={})=>{writeFileSync(json,JSON.stringify({...q,...d}));return importa(catalogo,json,mp4,diritti)};
  for(const d of [{terminato:t0+300000},{validoFino:t0-5000},{evento:"../in-corso"},{documento:hash(mp4)},{sha256:hash(diritti)},{corrispondenzaVerificata:false}]){
   assert.throws(()=>salva(d));
  }
  const carta=salva();
  assert.throws(()=>salva());
  const f=filmoteca(catalogo);
  assert.deepEqual(f.indice(t0),[carta]);assert(!("documento" in carta));assert(!("mercati" in carta));
  assert.deepEqual(f.indice(q.validoFino),[]);
  assert.equal(await f.leggi(q.evento,q.validoFino),undefined);
  assert.equal(await f.leggi("..",t0),undefined);
  assert.deepEqual(await f.leggi(q.evento,t0),readFileSync(mp4));
  writeFileSync(join(catalogo,q.evento,"ripresa.mp4"),"nessun contenuto valido");
  assert.equal(await f.leggi(q.evento,t0),undefined);
  assert.deepEqual(filmoteca(catalogo).indice(t0),[]);
 }finally{rmSync(base,{recursive:true,force:true})}
});
