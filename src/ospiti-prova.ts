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
import { giochiVisita } from "../staging/plaza-7.mjs";
import { innesta } from "./vault/estensioni.js";
import { servizio } from "./odds/servizio.js";

export const origineVisita =
  "https://id-preview--709c1dbf-88ce-466e-95f0-4c6440165c95.lovable.app";
const durata = 8 * 60 * 60 * 1000;
const nuovo = () => randomBytes(32).toString("hex");
type Visita = {
  id: string;
  scope: string;
  scade: number;
  inizio: number;
  operazioni: number;
};

export function salaOspiti() {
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
        req.headers.origin === origineVisita && io.engine.clientsCount < 96,
      ),
  });
  io.use((_s, next) => next(Error("Solo tavoli di prova")));
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA max_page_count=8192");
  const { cassa, solo, chiudi, modelli, posto } = giochiVisita(io, db);
  const chiudiDb = innesta(solo, db);
  const sport = servizio(db, cassa, async () => {}, "", "", Date.now, true);
  const visite = new Map<string, Visita>();
  let fermo = false;
  const timer = setInterval(() => {
    const t = Date.now();
    for (const [k, v] of visite) {
      if (v.scade > t) continue;
      visite.delete(k);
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
    if (req.headers.origin !== origineVisita) return fine(403);
    res.setHeader("Access-Control-Allow-Origin", origineVisita);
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
      const v = visite.get(codice);
      const t = Date.now();
      if (v && t < v.scade) {
        if (t - v.inizio >= 1000) {
          v.inizio = t;
          v.operazioni = 0;
        }
        if (++v.operazioni > 24) return fine(429);
      } else if (hdr || req.url !== "/visita/entra") return fine(401);
      if (req.url === "/visita/entra") {
        if (dati !== null) return fine(400);
        if (!v && visite.size >= 80) return fine(429);
        const pass = codice || nuovo();
        const p = v ?? {
          id: randomUUID(),
          scope: nuovo(),
          scade: t + durata,
          inizio: t,
          operazioni: 1,
        };
        visite.set(pass, p);
        return fine(200, {
          pass,
          scope: p.scope,
          modelli,
          scade: p.scade,
          saldo: cassa.leggi(p.id),
        });
      }
      if (!v) return fine(401);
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
    rispondi,
    // Autoverifica una tantum del processo di prova. Usa la porta appena aperta,
    // senza chiamare il provider, occupare una sedia o toccare il conto di un utente.
    async verificaAvvio(porta: number) {
      const origine = "127.0.0.1:" + porta;
      const headers = {
        origin: origineVisita,
        "content-type": "application/json",
      };
      const signal = AbortSignal.timeout(8000);
      const esegui = (percorso: string, method: string) =>
        fetch("http://" + origine + percorso, {
          method,
          headers,
          signal,
          redirect: "error",
          ...(method === "POST" && { body: "null" }),
        });
      const cors = (r: Response) =>
        r.headers.get("access-control-allow-origin") === origineVisita;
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
          "ws://" + origine + "/visita/socket.io/?EIO=4&transport=websocket",
          {
            headers: { origin: origineVisita },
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
      chiudiDb();
    },
  };
}
