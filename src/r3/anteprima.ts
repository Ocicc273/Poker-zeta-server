// Avvio esplicito, solo su loopback o sulla porta privata del proprietario.
// Nessuna configurazione di produzione, nessun accesso alle fonti sportive reali.
import {createServer} from "node:http";
import {createReadStream, statSync, existsSync, readFileSync, realpathSync, mkdirSync, lstatSync} from "node:fs";
import {risorseR3} from "./risorse.js";
import {impronta,proveDisponibili} from "./versione.js";
import {join,extname,resolve,sep} from "node:path";
import {pathToFileURL,fileURLToPath} from "node:url";
import {salaOspiti,origineVisita} from "../ospiti-prova.js";
const origine=process.env.PZ_R3_ORIGINE??"";
// Il secondo è il tunnel aperto dal proprietario sul proprio computer, per provare dal
// telefono. Ogni richiesta viene poi confrontata con questo solo indirizzo esatto.
const cloud=/^https:\/\/[0-9a-f]{32}--3000--preview\.chatgpt\.site$/.test(origine);
const tunnel=/^https:\/\/[a-z0-9]+(?:-[a-z0-9]+){2,7}\.trycloudflare\.com$/.test(origine);
if(!cloud&&!tunnel&&origine!=="http://127.0.0.1:4973")throw Error("Origine R3 non prevista");
if(process.env.RENDER || process.env.DATABASE_URL || process.env.PZ7_DATABASE_URL || process.env.PZ7_COLLAUDO || !process.env.PZ_R3_BUILD || !process.env.PZ_R3_DATI)throw Error("Usa solo l’ambiente privato R3");
process.umask(0o077);
const dati=resolve(process.env.PZ_R3_DATI), build=realpathSync(process.env.PZ_R3_BUILD);
// Windows non ha permessi POSIX: lì la cartella privata è quella dell'utente.
const posix=process.platform!=="win32";
if(!dati.endsWith(sep+"r3-privata") || dati.startsWith(build+sep))throw Error("Volume R3 non previsto");
mkdirSync(dati,{recursive:true,mode:0o700});
if(realpathSync(dati)!==dati || (posix&&(lstatSync(dati).mode&0o077)!==0))throw Error("Volume R3 non privato");
const db=join(dati,"prove.sqlite");
if(existsSync(db)&&lstatSync(db).isSymbolicLink())throw Error("Volume non valido");
const web=(await import(pathToFileURL(join(build,"server/index.mjs")).href)).default;
const radice=realpathSync(join(build,"public"));
const inviaRisorsa=risorseR3(radice);
const versione=impronta(radice,fileURLToPath(new URL("../../staging/plaza-7.mjs",import.meta.url)));
const visita=salaOspiti({origine,file:db,tavoli:join(dati,"partite.sqlite")});
await visita.avvia();
const tipi:Record<string,string>={pdf:"application/pdf",js:"text/javascript",mjs:"text/javascript",css:"text/css",html:"text/html",json:"application/json",woff2:"font/woff2",woff:"font/woff",ttf:"font/ttf",jpg:"image/jpeg",jpeg:"image/jpeg",webp:"image/webp",png:"image/png",svg:"image/svg+xml",ico:"image/x-icon",glb:"model/gltf-binary",mp3:"audio/mpeg",wav:"audio/wav",ogg:"audio/ogg",webm:"video/webm",mp4:"video/mp4",ktx2:"image/ktx2",wasm:"application/wasm",avif:"image/avif",txt:"text/plain",bin:"application/octet-stream",pzm:"application/octet-stream",pzg:"application/octet-stream",pzr:"application/octet-stream",pzs:"application/octet-stream",m4a:"audio/mp4"};
const server=createServer(async(req,res)=>{
  res.setHeader("X-Robots-Tag","noindex, nofollow, noarchive");
  res.setHeader("Referrer-Policy","no-referrer");
  res.setHeader("Cache-Control","private, no-store");
  res.setHeader("X-Content-Type-Options","nosniff");
  const stop=(s:number)=>{res.statusCode=s;res.end()};
  try {
    const url=new URL(req.url??"/",origine);
    if(url.origin!==origine)return stop(400);
    const chemin=decodeURIComponent(url.pathname);
    if(chemin.startsWith("/visita/"))return await visita.rispondi(req,res);
    if(!["GET","HEAD"].includes(req.method??""))return stop(405);
    if(chemin==="/"){res.writeHead(302,{Location:"/ospite"});return res.end()}
    if(chemin==="/readyz"){
      res.setHeader("Content-Type","application/json");
      return res.end(JSON.stringify({pronto:true,valuta:"fiches",servizio:"plaza-lounge-7",ospiti:true,fontiEsterne:false,versione:"PZ6 R11",revisione:versione.server??versione.codice,build:versione,prove:proveDisponibili(process.env.PZ_R3_PROVE),isolata:true,presenza:visita.presenzaPronta()}));
    }
    if(/^\/ospite\/?$/.test(chemin)){
      const rendered=await web.fetch(new Request(origine+"/ospite"),{},{waitUntil(){}});
      res.statusCode=rendered.status;
      res.setHeader("Content-Type","text/html; charset=utf-8");
      res.setHeader("Content-Security-Policy", "default-src 'self' blob: data:; connect-src 'self' "+origine.replace(/^http/,"ws")+" blob: data:; object-src 'none'; script-src 'self' 'unsafe-inline' blob:; style-src 'self' 'unsafe-inline'; frame-src 'self'; base-uri 'self'; form-action 'self'");
      return res.end(await rendered.text());
    }
    const ext=extname(chemin).slice(1).toLowerCase();
    if(chemin.includes("\\")||chemin.includes("\0")||chemin.includes("/.")||!Object.hasOwn(tipi,ext))return stop(404);
    const medioteca=process.env.PZ_R3_PROVE;
    // Unico allegato PDF del dossier in sola lettura.
    const dossier=chemin==="/prove/fondali-r6.pdf";
    if(ext==="pdf"&&(!dossier||!medioteca))return stop(404);
    const prova=medioteca&&chemin.startsWith("/prove/")&&/^\/prove\/[a-z0-9_-]+\.(?:mp4|webm|jpg|webp|html|png|pdf|mp3)$/.test(chemin);
    const dir=prova?realpathSync(medioteca!):radice;
    const file=join(dir,prova?chemin.slice(7):chemin);
    if(!existsSync(file)||!realpathSync(file).startsWith(dir+sep)||!statSync(file).isFile())return stop(404);
    res.setHeader("Content-Type",tipi[ext]+(["html","css","js","txt","mjs"].includes(ext)?"; charset=utf-8":""));
    if(ext==="html"){
      if(prova)res.setHeader("Content-Security-Policy","default-src 'none'; media-src 'self'; img-src 'self'; style-src 'unsafe-inline'");
      else if(chemin!=="/pz6/mondo.html")return stop(404);
      // Stessa politica a percorsi chiusi del documento World. Cambia solo l'origine della build.
      const html=readFileSync(file,"utf8").replaceAll(origineVisita,origine);
      return res.end(prova?html:html.replace('<html ', '<html data-pz-impronta="'+versione.manifesto+'" '));
    }
    if(["webp","glb","png","jpg","woff2","ktx2","mp3"].includes(ext))res.setHeader("Cache-Control","private, max-age=900");
    const {size}=statSync(file);
    if(!prova && await inviaRisorsa(req,res,chemin,file,size))return;
    const range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range??"");
    const start=range?Number(range[1]):0,end=range?.[2]?Math.min(Number(range[2]),size-1):size-1;
    if(range){
      if(start>end||start>=size)return stop(416);
      res.setHeader("Content-Range","bytes "+start+"-"+end+"/"+size);res.statusCode=206;
    }
    res.setHeader("Accept-Ranges","bytes");
    res.setHeader("Content-Length",end-start+1);
    if(req.method==="HEAD"||size===0)return res.end();
    const sorgente=createReadStream(file,{start,end});
    res.once("close",()=>sorgente.destroy());
    sorgente.on("error",()=>res.destroy()).pipe(res);
  }catch{if(res.headersSent)res.destroy();else stop(500)}
});
server.on("upgrade",(req,socket,head)=>{
 if(req.headers.origin!==origine){socket.destroy();return}
 if(req.url?.startsWith("/visita/presenza/")&&visita.presenza&&visita.presenzaPronta()){
   visita.presenza.emit("upgrade",req,socket,head);return;
 }
 if(!req.url?.startsWith("/visita/socket.io/")){socket.destroy();return}
 visita.canale.emit("upgrade",req,socket,head);
});
server.listen(cloud?3000:4973,cloud?"0.0.0.0":"127.0.0.1",()=>console.info("PZ6 R11 · sala privata pronta"));
let chiuso=false;
async function arresta(){
 if(chiuso)return;
 chiuso=true;
 server.close();
 await visita.ferma();
 server.closeAllConnections();
}
process.once("SIGINT",arresta);process.once("SIGTERM",arresta);
