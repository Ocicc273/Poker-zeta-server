import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { setTimeout as pausa } from "node:timers/promises";
import { salaOspiti, origineVisita as origin } from "../ospiti-prova.js";
import { attendi } from "./partita-locale.js";
import { createServer } from "node:http";

test("Visite di collaudo · origine esatta, pass effimeri, Socket.IO, tavoli separati, ZC solo in memoria", async () => {
  const sala = salaOspiti();
  const http = createServer((req, res) => {
    if (req.url === "/readyz") {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.end(
        JSON.stringify({
          pronto: true,
          ospiti: true,
          fontiEsterne: false,
          valuta: "fiches",
        }),
      );
    } else void sala.rispondi(req, res);
  });
  http.on("upgrade", (req, s, h) => sala.canale.emit("upgrade", req, s, h));
  http.listen(0, "127.0.0.1");
  await once(http, "listening");
  const addr = http.address();
  assert(addr && typeof addr !== "string");
  const host = "127.0.0.1:" + addr.port;
  const chiamata = async (
    azione: string,
    dati: unknown,
    pass = "",
    status = 200,
    extra: Record<string, string> = {},
  ) => {
    const r = await fetch("http://" + host + "/visita/" + azione, {
      method: "POST",
      headers: {
        origin,
        "content-type": "application/json",
        ...(pass ? { "x-pz-visita": pass } : {}),
        ...extra,
      },
      body: JSON.stringify(dati),
    });
    assert.equal(r.status, status, azione);
    assert.equal(r.headers.get("cache-control"), "no-store");
    if (status !== 200) return;
    assert.equal(r.headers.get("access-control-allow-origin"), origin);
    return (await r.json()) as any;
  };
  const aperti: WebSocket[] = [];
  function tavolo(ticket: string) {
    const Client = WebSocket as typeof WebSocket & {
      new (url: string, opt: { headers: { origin: string } }): WebSocket;
    };
    const ws = new Client(
      "ws://" + host + "/visita/socket.io/?EIO=4&transport=websocket",
      { headers: { origin } },
    );
    aperti.push(ws);
    const eventi: string[] = [];
    ws.onmessage = (e) => {
      const d = String(e.data);
      if (d.startsWith("0"))
        ws.send(
          "40/tavoli-l2," + JSON.stringify({ ticket, tavolo: "blackjack1" }),
        );
      if (d === "2") ws.send("3");
      if (d.startsWith("4")) eventi.push(d);
    };
    return {
      ws,
      eventi,
      async attendi(n: string) {
        await attendi(() => eventi.some((m) => m.includes(n)), n);
      },
    };
  }
  try {
    assert.equal(await sala.verificaAvvio(addr.port), true);
    await chiamata("entra", null, "", 403, { origin: origin + ".invalid" });
    await chiamata("entra", null, "", 403, {
      authorization: "Bearer profilo-non-consentito",
    });
    await chiamata("entra", { id: randomUUID() }, "", 400);
    const a = await chiamata("entra", null),
      b = await chiamata("entra", null);
    assert.notEqual(a.scope, b.scope);
    assert.equal((await chiamata("entra", null, a.pass)).scope, a.scope);
    assert.ok(
      a.modelli.includes("ocicc") &&
        a.modelli.includes("phantom") &&
        !a.modelli.includes("maritza"),
    );
    await chiamata("estratto", null, a.scope, 401);
    await chiamata("vault", "maritza", a.pass, 400);
    await chiamata("emporio", null, a.pass, 404);
    const sport = await chiamata(
      "pronostici",
      { azione: "lista", pz: 1 },
      a.pass,
    );
    assert.match(sport.fonte, /solo archivio/);
    assert.equal(sport.eventi.length, 0);
    const vp = await chiamata(
      "pronostici",
      { azione: "lista", pz: 1, virtuali: true },
      a.pass,
    );
    assert.match(vp.fonte, /Simulazione PZ/);
    assert.ok(vp.eventi.length);
    const { ticket } = await chiamata("vault", "phantom", a.pass);
    const prima = tavolo(ticket);
    await prima.attendi('"quadro"');
    const diNuovo = tavolo(ticket);
    await diNuovo.attendi("44/tavoli-l2");
    const q = JSON.parse(
      prima.eventi
        .find((e) => e.startsWith("42/tavoli-l2,"))!
        .split("42/tavoli-l2,")[1],
    )[1];
    const m = {
      chiave: randomUUID(),
      rev: q.rev,
      tipo: "Punta",
      posta: 100,
      pp: 25,
      tre: 37,
    };
    prima.ws.send("42/tavoli-l2,1" + JSON.stringify(["mossa", m]));
    await prima.attendi('43/tavoli-l2,1["ok"]');
    await pausa(230);
    prima.ws.send("42/tavoli-l2,2" + JSON.stringify(["mossa", m]));
    await prima.attendi('43/tavoli-l2,2["duplicata"]');
    prima.ws.close();
    const rientro = tavolo((await chiamata("vault", "phantom", a.pass)).ticket);
    await rientro.attendi('"quadro"');
    const conto = await chiamata("estratto", null, a.pass);
    const addebiti = conto.registro.filter((r: any) => r.addebito > 0);
    assert.equal(addebiti.length, 1);
    assert.equal(addebiti[0].addebito, 162);
    assert.equal((await chiamata("estratto", null, b.pass)).registro.length, 0);
    assert.equal((await chiamata("estratto", null, b.pass)).saldo, b.saldo);
  } finally {
    aperti.forEach((ws) => ws.close());
    http.close();
    await sala.ferma();
  }
});

// In presenza di una fonte configurata nemmeno un risveglio a cache vuota
// può avviare un aggiornamento a consumo durante il collaudo Samsung.
test("Visita · pianificatore in sola lettura sulle fonti esterne", async (t) => {
  const { DatabaseSync } = await import("node:sqlite");
  const { servizio } = await import("../odds/servizio.js");
  const { Server } = await import("socket.io");
  const { giochiVisita } = await import("../../staging/plaza-7.mjs");
  const db = new DatabaseSync(":memory:");
  const io = new Server(createServer());
  const banco = giochiVisita(io, db);
  const chiamate = t.mock.method(globalThis, "fetch", async () => {
    throw Error("Fornitore esterno non previsto");
  });
  try {
    const s = servizio(
      db,
      banco.cassa,
      async () => {},
      "",
      "solo-fixture",
      Date.now,
      true,
    );
    for (let i = 0; i < 3; i++) {
      await s.ciclo();
      const lista = await s.consulta("visitatore", { pz: 1, azione: "lista" });
      assert.match(lista.fonte, /solo archivio/);
      assert.equal(lista.eventi.length, 0);
    }
    assert.equal(chiamate.mock.callCount(), 0);
    assert.equal(s.k.get("budget"), null);
  } finally {
    banco.chiudi();
    await io.close();
    db.close();
  }
});
