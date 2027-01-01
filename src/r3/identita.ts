// Nessuna identità reale. Il cookie collega solo questo archivio di prova privata.
import {createHash,randomBytes,randomUUID} from 'node:crypto';
import type {DatabaseSync} from 'node:sqlite';
import type {IncomingMessage,ServerResponse} from 'node:http';

const casuale=()=>randomBytes(32).toString('hex');
const impronta=(v:string)=>createHash("sha256").update(v).digest("hex");
export function identita(db:DatabaseSync, sicuro:boolean){
 db.exec(`
 CREATE TABLE IF NOT EXISTS r3_accessi(hash TEXT PRIMARY KEY,id TEXT NOT NULL,scade INTEGER NOT NULL) STRICT;
 CREATE TABLE IF NOT EXISTS r3_ponti(hash TEXT PRIMARY KEY,id TEXT NOT NULL,scade INTEGER NOT NULL) STRICT;
 CREATE TABLE IF NOT EXISTS r3_identita(id TEXT PRIMARY KEY,scope TEXT NOT NULL,alias TEXT UNIQUE NOT NULL,scade INTEGER) STRICT;
 CREATE TABLE IF NOT EXISTS r3_pass(hash TEXT PRIMARY KEY,id TEXT NOT NULL,scade INTEGER NOT NULL) STRICT;
 `);
 const persona=db.prepare('SELECT id,scope,alias,scade IS NULL permanente FROM r3_identita WHERE id=? AND (scade IS NULL OR scade>?)');
 const cookie=sicuro?'__Host-pz6r3':'pz6r3';
 function nuovo(permanente:boolean,t:number) {
   const id=randomUUID();
   db.prepare('INSERT INTO r3_identita VALUES(?,?,?,?)').run(id,casuale(),randomBytes(6).toString("hex").toUpperCase(),permanente?null:t+8*3600_000);
   return id;
 }
 function apri(req:IncomingMessage,res:ServerResponse,t:number,scelta:unknown) {
   if(scelta===null) return nuovo(false,t);
   if(!scelta||typeof scelta!=="object"||Object.keys(scelta).length!==1||!("profilo" in scelta))throw Error();
   const codice=scelta.profilo;
   const dispositivo=req.headers.cookie?.split(/;\s*/).find(k=>k.startsWith(cookie+"="))?.slice(cookie.length+1);
   const id=dispositivo&&/^[a-f0-9]{64}$/.test(dispositivo)
    ?db.prepare('SELECT id FROM r3_accessi WHERE hash=? AND scade>?').get(impronta(dispositivo),t)?.id:undefined;
   if(codice===true && typeof id==="string")return id;
   let u:string;
   if(codice===true) u=nuovo(true,t);
   else {
     if(typeof codice!=="string"||!/^[a-f0-9]{24}$/.test(codice))throw Error();
     const ingresso=db.prepare("DELETE FROM r3_ponti WHERE hash=? AND scade>? RETURNING id").get(impronta(codice),t);
     if(!ingresso)throw Error();
     u=String(ingresso.id);
   }
   const chiave=casuale();
   db.prepare('INSERT INTO r3_accessi VALUES(?,?,?)').run(impronta(chiave),u,t+30*86400_000);
   res.setHeader("Set-Cookie",cookie+"="+chiave+"; Path=/; Max-Age=2592000; HttpOnly; SameSite=Strict"+(sicuro?"; Secure":""));
   return u;
 }
 function dati(id:string,t:number) {
   const row=persona.get(id,t);
   if(!row)throw Error();
   return {id,scope:String(row.scope),alias:String(row.alias),permanente:!!row.permanente};
 }
 function collega(id:string,t:number) {
   if(!dati(id,t).permanente)throw Error();
   db.prepare('DELETE FROM r3_ponti WHERE id=? OR scade<=?').run(id,t);
   const codice=randomBytes(12).toString("hex");
   db.prepare('INSERT INTO r3_ponti VALUES(?,?,?)').run(impronta(codice),id,t+120000);
   return {codice,scade:t+120000};
 }
 function ritrova(pass:string,t:number) {
   if(!pass)return;
   const row=db.prepare('SELECT id,scade FROM r3_pass WHERE hash=? AND scade>?').get(impronta(pass),t);
   if(row) return {...dati(String(row.id),t),scade:Number(row.scade),inizio:t,operazioni:0};
 }
 function autentica(pass:string,id:string,scade:number) {
   db.prepare('INSERT OR IGNORE INTO r3_pass VALUES(?,?,?)').run(impronta(pass),id,scade);
 }
 function contatto(alias:string,t:number) {
   if(typeof alias!=="string"||!/^([A-F0-9]{12})$/.test(alias))throw Error();
   const e=db.prepare("SELECT id FROM r3_identita WHERE alias=? AND (scade IS NULL OR scade>?)").get(alias,t);
   if(!e)throw Error();
   return {id:String(e.id)};
 }
 function termina(pass:string) { db.prepare('DELETE FROM r3_pass WHERE hash=?').run(impronta(pass)) }
 return {apri,dati,collega,ritrova,autentica,contatto,termina};
}
