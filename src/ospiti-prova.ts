import {filmoteca} from "./r3/filmati.js";
import {dirname,join} from "node:path";
import {existsSync} from "node:fs";
import {identita} from "./r3/identita.js";
import {CanaleLounge} from "./lounge/socket.js";
import {Lounge} from "./lounge/servizio.js";
import {allenamento} from "./lounge/allenamento.js";
// Solo su pz7-sala-prova-709c. Nessuna credenziale Supabase, nessuna replica
// dell'archivio utenti. La scheda del browser conserva solo un pass effimero.
import { randomBytes, randomUUID } from "node:crypto";
import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from "node:http";
import { DatabaseSync } from "node:sqlite";
import { Server } from "socket.io";
import { giochiVisita, retePrivata } from "../staging/plaza-7.mjs";
import { innesta } from "./vault/estensioni.js";
import { originePrincipale } from "./config/origini.js";
import { servizio } from "./odds/servizio.js";

export const origineVisita = originePrincipale;
const durata = 8 * 60 * 60 * 1000;
const nuovo = () => randomBytes(32).toString("hex");
type Visita = {
  permanente?:boolean; alias?:string;
  id: string;
  scope: string;
  scade: number;
  inizio: number;
  operazioni: number;
};

export function salaOspiti(
  r3?:{origine:string;file:string;tavoli:string},
  anteprime: readonly string[] = [origineVisita],
) {
  // La sala personale R3 resta legata a una sola origine.
  const ammesse = r3 ? [r3.origine] : anteprime;
  const origine = ammesse[0];
  const canale = createServer();
  const io = new Server(canale, {
    path: "/visita/socket.io",
    transports: ["websocket"],
    serveClient: false,
    maxHttpBufferSize: 16384,
    connectTimeout: 15000,
    allowRequest: (req, ok) =>
      ok(
        null,
        ammesse.includes(req.headers.origin ?? "") && io.engine.clientsCount < 96,
      ),
  });
  const db = new DatabaseSync(r3?.file ?? ":memory:");
  db.exec("PRAGMA max_page_count=8192");
  const { cassa, solo, chiudi, modelli, posto, scheda } = giochiVisita(io, db, !!r3);
  const utenti = r3 && identita(db,origine.startsWith("https:"));
  const rete=r3&&utenti&&retePrivata({
    db,origine,archivio:join(dirname(r3.file),"presenza.sqlite"),
    cerca:alias=>utenti.contatto(alias,Date.now()).id,
    nome:id=>{
      try{
        const u=utenti.dati(id,Date.now());
        return (u.permanente?"Profilo":"Ospite")+" "+id.slice(0,5).toUpperCase()
      }catch{return undefined}
    }
  });
  const tavoli = r3 && scheda && new Lounge({
    archivio:allenamento(r3.tavoli, Date.now, {ripresa:existsSync(r3.tavoli),etichetta:"pz-r3-privata"}),
    contemporanee:8, automatici:true, dorso:scheda.dorso, modello:scheda.modello, visiera:scheda.visiera
  });
  const lounge=tavoli && new CanaleLounge(tavoli);
  const chiudiDb = innesta(solo, db);
  const sport = servizio(db, cassa, async () => {}, "", "", Date.now, true, !!r3);
  const film=r3&&filmoteca(join(dirname(r3.file),"filmati"));
  const visite = new Map<string, Visita>();
  function ritrova(pass:string) {
    const v=visite.get(pass) ?? utenti?.ritrova(pass,Date.now());
    if(v && v.scade>Date.now()){
      if(!visite.has(pass))visite.set(pass,v);
      return v;
    }
  }
  if(lounge && tavoli && scheda) {
    const sala=tavoli;
    io.use((s,next)=>{
      const pass=s.handshake.auth?.visita;
      const v=typeof pass==="string"&&/^[a-f0-9]{64}$/.test(pass)&&ritrova(pass);
      if(!v || !sala.pronta()) return next(Error("Visita scaduta"));
      s.data.visita=v;
      next();
    });
    io.on("connection",s=>{
      const v=s.data.visita as Visita;
      const p=scheda.opera(v.id,!!v.permanente,{tipo:"leggi"});
      s.emit("server:lounge-capabilities",{attiva:true,promemoria:true,riscontro:true,allenamento:true});
      lounge.collega(s,{id:v.id,nome:p.nome,tenuta:{modello:p.modello,dorso:p.dorso.dorso,...(p.visiera.modelli.includes(p.modello)&&{visiera:true})}});
    });
    tavoli.ascolta(id=>{
      for(const utente of sala.promemoria(id).keys()){
        try {
          const q=sala.vista(utente);
          if(!q||q.id!==id)continue;
          if(q.host===utente&&q.regole.privata)scheda.attesta(utente,"amici");
          const h=q.mano;
          if(h?.isHandComplete&&h.handId&&h.yourPlayerId===utente&&h.players.some(p=>p.playerId===utente&&p.status!=="sitting-out"))
            scheda.condivisa(utente,q.regole.arena,id,h.handId);
        } catch { /* Una scheda di prova non deve interrompere il turno. */ }
      }
    });
  } else io.use((_s,next)=>next(Error("Solo tavoli di prova")));
  let fermo = false;
  const timer = setInterval(() => {
    const t = Date.now();
    for (const [k, v] of visite) {
      if (v.scade > t) continue;
      visite.delete(k);
      for(const s of io.sockets.sockets.values())if(s.data.visita===v)s.disconnect(true);
      for (const s of io.of("/tavoli-l2").sockets.values()) {
        if (s.data.id === v.id) s.disconnect(true);
      }
    }
    try {
      solo.manutenzione();
      sport.aggiornaSchede();
    } catch {
      console.warn("Manutenzione visite in attesa");
    }
  }, 15000);
  timer.unref();
  let tick = 0,
    richieste = 0,
    aperte = 0;
  async function rispondi(req: IncomingMessage, res: ServerResponse) {
    const fine = (codice: number, valore?: unknown) => {
      res.writeHead(codice, { "Content-Type": "application/json" });
      res.end(JSON.stringify(valore));
    };
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Vary", "Origin");
    const chiamante = req.headers.origin;
    if (!chiamante || !ammesse.includes(chiamante)) return fine(403);
    res.setHeader("Access-Control-Allow-Origin", chiamante);
    if (req.method === "OPTIONS") {
      res.setHeader("Access-Control-Allow-Methods", "POST");
      res.setHeader("Access-Control-Allow-Headers", "content-type,x-pz-visita");
      res.setHeader("Access-Control-Max-Age", "600");
      return fine(204);
    }
    if (fermo) return fine(503);
    if (
      req.method !== "POST" ||
      req.headers["content-type"] !== "application/json" ||
      req.headers.authorization
    )
      return fine(403);
    const adesso = Date.now();
    if (adesso - tick >= 1000) {
      tick = adesso;
      richieste = 0;
    }
    if (aperte >= 32 || ++richieste > 120) return fine(429);
    const n = Number(req.headers["content-length"]);
    if (!Number.isInteger(n) || n < 1 || n > 16384) return fine(413);
    aperte++;
    try {
      let corpo = "";
      for await (const parte of req.setEncoding("utf8")) {
        corpo += parte;
        if (corpo.length > 16384) return fine(413);
      }
      if (fermo) return fine(503);
      const dati = JSON.parse(corpo);
      const hdr = req.headers["x-pz-visita"];
      const codice =
        typeof hdr === "string" && /^[a-f0-9]{64}$/.test(hdr) ? hdr : "";
      const v = ritrova(codice);
      const t = Date.now();
      if (v && t < v.scade) {
        if (t - v.inizio >= 1000) {
          v.inizio = t;
          v.operazioni = 0;
        }
        if (++v.operazioni > 24) return fine(429);
      } else if (hdr || req.url !== "/visita/entra") return fine(401);
      if (req.url === "/visita/entra") {
        if (dati !== null && (!utenti || v)) return fine(400);
        if (!v && visite.size >= 80) return fine(429);
        const pass = codice || nuovo();
        const p = v ?? {
          ...(utenti?utenti.dati(utenti.apri(req,res,t,dati),t):{id:randomUUID(),scope:nuovo(),permanente:false,alias:undefined}),
          scade: t + durata,
          inizio: t,
          operazioni: 1,
        };
        visite.set(pass, p);
        utenti?.autentica(pass,p.id,p.scade);
        return fine(200, {
          pass,
          scope: p.scope,
          ...(scheda && {scheda:scheda.opera(p.id,!!p.permanente,{tipo:"leggi"}), alias:p.alias}),
          modelli,
          scade: p.scade,
          saldo: cassa.leggi(p.id),
        });
      }
      if (!v) return fine(401);
      if (utenti && scheda && tavoli) switch(req.url) {
        case "/visita/filmati": return fine(200,film?.indice(t)??[]);
        case "/visita/filmato":{
          const buf=await film?.leggi(dati,t);
          if(!buf)return fine(404);
          res.writeHead(200,{"Content-Type":"video/mp4","Content-Length":buf.length,"X-Content-Type-Options":"nosniff","Cross-Origin-Resource-Policy":"same-origin"});
          res.end(buf);return;
        }
        case "/visita/comitiva": return rete?.pronto()?fine(200,rete.comitiva(v.id,dati)):fine(503);
        case "/visita/presenza": return rete?.pronto()?fine(200,await rete.permesso(v.id,dati)):fine(503);
        case "/visita/salotto": return fine(200,scheda.salotto(v.id,dati));
        case "/visita/scheda": return fine(200,scheda.opera(v.id,!!v.permanente,dati));
        case "/visita/inviti": return fine(200,tavoli.invitiRicevuti(v.id));
        case "/visita/contatto": return fine(200,utenti.contatto(dati,t));
        case "/visita/collega": return fine(200,utenti.collega(v.id,t));
        case "/visita/termina":
          rete?.scollega(v.id);
          utenti.termina(codice);visite.delete(codice);
          for(const s of io.sockets.sockets.values())if(s.data.visita===v)s.disconnect(true);
          for(const s of io.of("/tavoli-l2").sockets.values())if(s.data.id===v.id)s.disconnect(true);
          return fine(200,{ok:true});
      }
      switch (req.url) {
        case "/visita/vault":
          return fine(200, await posto(v.id, dati));
        case "/visita/estratto":
          return fine(200, {
            saldo: cassa.leggi(v.id),
            registro: cassa.storico(v.id),
          });
        case "/visita/gioco":
          return fine(200, solo.richiesta(v.id, dati));
        case "/visita/sala":
          return fine(200, sport.sala());
        case "/visita/pronostici":
          return fine(200, await sport.consulta(v.id, dati));
        default:
          return fine(404);
      }
    } catch {
      return fine(400);
    } finally {
      aperte--;
    }
  }
  return {
    canale,
    presenza:rete?.canale,
    presenzaPronta:()=>rete?.pronto()===true,
    avvia:()=>lounge?.avvia(),
    rispondi,
    // Autoverifica una tantum del processo di prova. Usa la porta appena aperta,
    // senza chiamare il provider, occupare una sedia o toccare il conto di un utente.
    async verificaAvvio(porta: number) {
      const destinazione = "127.0.0.1:" + porta;
      const headers = {
        origin: origine,
        "content-type": "application/json",
      };
      const signal = AbortSignal.timeout(8000);
      const esegui = (percorso: string, method: string) =>
        fetch("http://" + destinazione + percorso, {
          method,
          headers,
          signal,
          redirect: "error",
          ...(method === "POST" && { body: "null" }),
        });
      const cors = (r: Response) =>
        r.headers.get("access-control-allow-origin") === origine;
      const risposta = await esegui("/readyz", "GET");
      const stato = await risposta.json();
      if (
        !risposta.ok ||
        !cors(risposta) ||
        !stato.pronto ||
        !stato.ospiti ||
        stato.fontiEsterne !== false ||
        stato.valuta !== "fiches"
      )
        return false;
      const accesso = "/visita/entra";
      const verifica = await esegui(accesso, "OPTIONS");
      if (
        verifica.status !== 204 ||
        !cors(verifica) ||
        !verifica.headers
          .get("access-control-allow-headers")
          ?.includes("x-pz-visita")
      )
        return false;
      const r = await esegui(accesso, "POST");
      const ingresso = await r.json();
      if (
        !r.ok ||
        !cors(r) ||
        !visite.delete(ingresso.pass) ||
        !ingresso.modelli.includes("ocicc")
      )
        return false;
      const Client = WebSocket as typeof WebSocket & {
        new (url: string, opzioni: { headers: { origin: string } }): WebSocket;
      };
      return new Promise<boolean>((resolve) => {
        const ws = new Client(
          "ws://" + destinazione + "/visita/socket.io/?EIO=4&transport=websocket",
          {
            headers: { origin: origine },
          },
        );
        function fine(ok: boolean) {
          signal.removeEventListener("abort", timeout);
          ws.onclose = ws.onmessage = null;
          resolve(ok);
          ws.close();
        }
        const timeout = () => fine(false);
        ws.onerror = ws.onclose = timeout;
        ws.onmessage = (m) =>
          fine(typeof m.data === "string" && m.data.startsWith("0{"));
        signal.addEventListener("abort", timeout, { once: true });
      });
    },
    async ferma() {
      fermo = true;
      clearInterval(timer);
      chiudi();
      await io.close();
      visite.clear();
      await lounge?.ferma();
      await rete?.chiudi();
      chiudiDb();
      if(db.isOpen)db.close();
    },
  };
}
