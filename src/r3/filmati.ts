// Catalogo privato e separato dal palinsesto. Nessun caricamento via HTTP.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync, lstatSync, readdirSync, existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

type Disciplina = "calcio"|"ippica"|"corse";
export type Verbale = {
  evento: string; titolo:string; disciplina:Disciplina; terminato:number;
  esito:string; fonte:string; tratto:"integrale"|"estratto"; validoFino:number;
  ambito:"collaudo-privato"; corrispondenzaVerificata:true;
  sha256:string; documento:string;
};
const limite=32*1024*1024;
const hash=(d:Buffer)=>createHash("sha256").update(d).digest("hex");
const impronta=(t:unknown):t is string=>typeof t==="string"&&/^[a-f0-9]{64}$/.test(t);
const originale=(file:string,n:number)=>{
  const s=lstatSync(file);
  if(!s.isFile()||s.size<10||s.size>n)throw Error("File non valido per il collaudo");
  return readFileSync(file);
};
function scheda(q:Verbale,ora:number){
  const testo=(t:string)=>typeof t==="string"&&t.trim().length>0&&t.length<=100&&!/[\x00-\x1f<>\\/]/.test(t);
  if(!q||q.ambito!=="collaudo-privato"||q.corrispondenzaVerificata!==true||
    !/^storico-[a-z0-9-]{2,52}$/.test(q.evento)||!impronta(q.sha256)||!impronta(q.documento)||
    ![q.titolo,q.esito,q.fonte].every(testo)||!["calcio","ippica","corse"].includes(q.disciplina)||
    !["integrale","estratto"].includes(q.tratto)||!Number.isSafeInteger(q.terminato)||
    q.terminato<=0||q.terminato>=ora||!Number.isSafeInteger(q.validoFino)||q.validoFino<=ora)
    throw Error("Diritti, esito storico o corrispondenza non confermati");
  const {evento,titolo,disciplina,terminato,esito,fonte,tratto,validoFino}=q;
  return {evento,titolo,disciplina,terminato,esito,fonte,tratto,validoFino};
}
function accerta(dir:string){
  const s=lstatSync(dir);
  if(!s.isDirectory()||(s.mode & 0o077)!==0)throw Error("Serve una directory privata");
}
// L'operatore attesta diritti e corrispondenza, legandoli ai due file esatti.
// Il decoder in gioco riceve solo il video, mai i documenti.
export function importa(dir:string,verbale:string,mp4:string,diritti:string){
  const q=JSON.parse(originale(verbale,8192).toString()) as Verbale;
  const carta=scheda(q,Date.now());
  const file=originale(mp4,limite),licenza=originale(diritti,2*1024*1024);
  if(hash(file)!==q.sha256||hash(licenza)!==q.documento)throw Error("File diversi da quelli autorizzati");
  const p=spawnSync("ffprobe",["-v","error","-protocol_whitelist","pipe","-f","mov","-i","pipe:0","-show_streams","-show_format","-of","json"],{input:file,timeout:15000,maxBuffer:64000});
  if(p.status!==0)throw Error("MP4 illeggibile");
  const {streams,format}=JSON.parse(p.stdout.toString());
  const [v]=streams;
  if(streams.length!==1||v?.codec_name!=="h264"||v.pix_fmt!=="yuv420p"||!(v.width<=1920&&v.height<=1080&&v.width>=640&&v.height>=360)||
    !(Number(format.duration)>0&&Number(format.duration)<=240)||!(Number(v.nb_frames)>1)||file.toString("ascii",4,8)!=="ftyp")
    throw Error("Atteso H.264 4:2:0, senza audio, 360p–1080p, massimo 240 s");
  mkdirSync(dir,{mode:0o700,recursive:true});accerta(dir);
  const out=join(dir,carta.evento);
  mkdirSync(out,{mode:0o700}); // Non sovrascrive una clip già autorizzata.
  const flag={mode:0o600,flag:"wx"};
  writeFileSync(join(out,"titolo"),licenza,flag);
  writeFileSync(join(out,"ripresa.mp4"),file,flag);
  writeFileSync(join(out,"attestazione.json"),JSON.stringify({...carta,ambito:q.ambito,corrispondenzaVerificata:true,sha256:q.sha256,documento:q.documento}),flag);
  return carta;
}
export function filmoteca(dir:string){
  const cache=new Map<string,Verbale>();
  if(existsSync(dir)){
    accerta(dir);
    for(const id of readdirSync(dir).slice(0,128)){
      if(!/^storico-[a-z0-9-]{2,52}$/.test(id))continue;
      try{
        const base=join(dir,id);
        accerta(base);
        const q=JSON.parse(originale(join(base,"attestazione.json"),8192).toString()) as Verbale;
        scheda(q,Date.now());
        if(q.evento===id&&hash(originale(join(base,"titolo"),2*1024*1024))===q.documento&&
           hash(originale(join(base,"ripresa.mp4"),limite))===q.sha256)cache.set(id,q);
      }catch{ /* Un titolo non valido non disabilita i virtuali. */ }
    }
  }
  let aperti=0;
  return {
    indice:(ora:number)=>Array.from(cache.values()).filter(q=>q.validoFino>ora&&q.terminato<ora).map(q=>scheda(q,ora)),
    async leggi(evento:unknown,ora:number) {
      const q=typeof evento==="string"?cache.get(evento):undefined;
      if(!q||q.validoFino<=ora||q.terminato>=ora||aperti>=2)return;
      aperti++;
      try {
        const path=join(dir,q.evento,"ripresa.mp4");
        const s=lstatSync(path);if(!s.isFile()||s.size>limite)return;
        const dati=await readFile(path);
        if(hash(dati)===q.sha256&&Date.now()<q.validoFino)return dati;
      }finally{aperti--}
    }
  }
}
