import {test} from "node:test";
import {strict as assert} from "node:assert";
import {mkdtempSync, writeFileSync, rmSync, mkdirSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {brotliDecompressSync} from "node:zlib";
import {IncomingMessage,ServerResponse} from "node:http";
import {Socket} from "node:net";
import {accettaBr, risorseR3} from "./risorse.js";

test("R3 · Brotli solo sul codice statico richiesto, sempre separato dai dati di gioco", async () => {
  for (const accept of ["gzip, br", "br;q=1.00, zstd", "br; q=0.25"]) assert.ok(accettaBr(accept));
  for (const accept of [undefined, "*", "gzip, br;q=0", "br ;q=0.000", "br;q=-1", "bro", "identity"]) assert.ok(!accettaBr(accept));
  const r = mkdtempSync(join(tmpdir(),"risorsa-r3-"));
  const file = join(r,"pz6/main.js");
  const contenuto = "function gioco() {}\n".repeat(256);
  const codice = "a".repeat(64);
  try {
    mkdirSync(join(r,"pz6"));
    writeFileSync(file,contenuto);
    writeFileSync(join(r,"pz6/SHA256SUMS.txt"),codice+"  corpo.bin\n"+codice+"  main.js\n"+codice+"  models/arenas/journey/macao/soundscape.mp3\n");
    const invia = risorseR3(r);
    async function esegui(url:string, headers:Record<string,string>, metodo="GET") {
      const req = new IncomingMessage(new Socket());
      req.method = metodo;
      req.url = url;
      req.headers = headers;
      const res = new ServerResponse(req);
      res.setHeader("Cache-Control", "private, no-store");
      let dati:Buffer|undefined;
      res.end = ((b?:Buffer) => {dati = b;return res}) as typeof res.end;
      const inviato = await invia(req,res,url.split("?")[0],file,contenuto.length);
      return {res, dati, inviato};
    }
    const accetto = {"accept-encoding":"br"};
    const risultati = await Promise.all(["/pz6/main.js","/pz6/main.js"].map(p=>esegui(p,accetto)));
    for (const {res,dati,inviato} of risultati) {
      assert.ok(inviato && dati && dati.length < contenuto.length);
      assert.equal(res.getHeader("Cache-Control"),"private, no-store");
      assert.equal(res.getHeader("Vary"),"Accept-Encoding");
      assert.equal(res.getHeader("Content-Encoding"),"br");
      assert.equal(brotliDecompressSync(dati).toString(),contenuto);
    }
    const soloTesta = await esegui("/pz6/main.js",accetto,"HEAD");
    assert.ok(soloTesta.inviato && !soloTesta.dati);
    assert.equal(soloTesta.res.getHeader("Content-Length"),risultati[0].dati!.byteLength);
    assert.ok(!(await esegui("/pz6/main.js",{})).inviato);
    assert.ok(!(await esegui("/pz6/main.js",{...accetto,range:"bytes=0-5"})).inviato);
    assert.ok(!(await esegui("/visita/ospite.json",accetto)).inviato);
    const header = (x:string)=>({"if-none-match":x});
    assert.ok(!(await esegui("/pz6/main.js",header("*"))).inviato);
    const piazza = "/pz6/models/arenas/journey/macao/soundscape.mp3";
    const registrazione = await esegui(piazza, accetto);
    const impronta = '"'+codice+'"';
    assert.equal(registrazione.res.getHeader("ETag"),impronta);
    assert.equal(registrazione.res.getHeader("Cache-Control"),"private, no-cache");
    assert.equal((await esegui(piazza,header(impronta))).res.statusCode,304);
    const vecchio = {range:"bytes=150-","if-range":'"r10"'};
    assert.equal((await esegui(piazza,vecchio)).res.getHeader("ETag"),impronta);
    assert.equal(vecchio.range,undefined);
    const valido = {range:"bytes=150-","if-range":impronta};
    assert.equal((await esegui(piazza,valido)).res.getHeader("Cache-Control"),"private, no-cache");
    assert.equal(valido.range,"bytes=150-");
    const r11 = "/pz6/main.js?v=pz6-r11";
    const prima = await esegui(r11, accetto);
    const tag = 'W/"'+codice+'"';
    assert.equal(prima.res.getHeader("ETag"),tag);
    assert.equal(prima.res.getHeader("Cache-Control"),"private, no-cache");
    assert.equal((await esegui(r11,header(tag))).res.statusCode,304);
    assert.equal((await esegui(r11,header('W/"diversa"'))).res.statusCode,200);
    assert.equal((await esegui(r11,{...header(tag),range:"bytes=0-5"})).res.statusCode,200);
    assert.equal((await esegui("/visita/scheda?v=pz6-r11",header(tag))).res.getHeader("ETag"),undefined);
    const nuovo=await esegui("/pz6/corpo.bin",header('"vecchio"'));
    assert.ok(!nuovo.inviato);
    assert.equal(nuovo.res.getHeader("ETag"),'"'+codice+'"');
    assert.equal(nuovo.res.getHeader("Cache-Control"),"private, no-cache");
    const cached=await esegui("/pz6/corpo.bin",header('"vecchio", W/"'+codice+'"'));
    assert.ok(cached.inviato && !cached.dati);
    assert.equal(cached.res.statusCode,304);
    assert.ok(!(await esegui("/pz6/corpo-diverso.bin",header("*"))).inviato);
  } finally {rmSync(r,{recursive:true,force:true})}
});
