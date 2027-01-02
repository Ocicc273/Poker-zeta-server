import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { catalogo } from "../lounge/regole.js";
import { soglie } from "../journey/tappe.js";
import { allenamentoSeparato } from "../config/allenamento.js";
import { banco, attendi } from "./partita-locale.js";
import { base, richiesta } from "./lounge.test.js";
import { comandi, type Quadro, type Ricevuta } from "../lounge/protocol.js";

const sito = "https://prova.pz.invalid";
test("Solo Lounge · configurazione separata e origini esatte", () => {
  const env = {
    PZ_LOUNGE_7: "practice",
    PZ_LOUNGE_ORIGINI: sito,
    PZ_LOUNGE_DB: join(tmpdir(), "stanza.sqlite"),
    PZ_LOUNGE_VOLUME: "sala-prova",
    PZ_LOUNGE_RIPRESA: "1",
    SUPABASE_URL: "https://dati.pz.invalid",
    SUPABASE_PUBLISHABLE_KEY: "sb_publishable_esempio",
  };
  const c = allenamentoSeparato(env);
  assert.deepEqual(c.origini, [sito]);
  assert(c.ripresa);
  for (const origin of [
    "",
    sito + "/",
    sito + "/invito",
    "https://*.pz.invalid",
    "http://prova.pz.invalid",
    "null",
    "*",
    "https://utente@prova.pz.invalid",
    sito + ",",
    "http://localhost:9000",
  ])
    assert.throws(() =>
      allenamentoSeparato({ ...env, PZ_LOUNGE_ORIGINI: origin }),
    );
  for (const k of [
    "MATCH_SERVER_SECRET",
    "PZ_LOUNGE_TEST_SECRET",
    "PZ_LOUNGE_TEST_URL",
    "SUPABASE_SERVICE_ROLE_KEY",
    "SUPABASE_SECRET_KEY",
  ])
    assert.throws(() => allenamentoSeparato({ ...env, [k]: "inatteso" }));
  for (const [k, v] of [
    ["SUPABASE_PUBLISHABLE_KEY", "sb_secret_non-valida"],
    ["PZ_LOUNGE_7", "economia-test"],
    ["PZ_LOUNGE_VOLUME", ""],
    ["PZ_LOUNGE_RIPRESA", ""],
    ["PZ_LOUNGE_DB", "volume.sqlite"],
    ["SUPABASE_URL", "http://esterno.invalid"],
  ])
    assert.throws(() => allenamentoSeparato({ ...env, [k]: v }));
});

test("Solo Lounge · origine browser, due posti, riavvio e sole letture con livello verificato", async () => {
  const root = await mkdtemp(join(tmpdir(), "pz-sala-"));
  const b = await banco(() => soglie["gold-coast"].xp, {
    percorso: join(root, "partite.sqlite"),
    etichetta: "sala-7",
    soloAllenamento: sito,
  });
  const posto = b.apri(),
    ospite = b.apri(undefined, null);
  const collegati: WebSocket[] = [];
  const url =
    b.url.replace("http:", "ws:") +
    "/allenamento-7/socket.io/?EIO=4&transport=websocket";
  const collega = client(url, collegati);
  try {
    await b.avvia();
    assert.equal((await fetch(b.url + "/readyz/lounge")).status, 200);
    assert.equal((await fetch(b.url + "/bot-status")).status, 404);
    for (const origine of [undefined, sito + ".estraneo.invalid", "null"]) {
      await collega(posto.token, origine).ricevi();
    }
    assert.equal(b.chiamate.length, 0);
    await collega("inesistente", sito).ricevi();
    const a = collega(posto.token, sito),
      d = collega(ospite.token, sito);
    await Promise.all(
      [a, d].map(async (v) => {
        await v.ricevi(true);
        assert((await v.invia(comandi.segui, null)).ok);
      }),
    );
    const regole = { ...base, arena: "gold-coast" };
    assert(
      !(
        await a.invia(comandi.richiesta, {
          tipo: "crea",
          richiesta: richiesta(),
          regole: { ...regole, valuta: "z_coins" },
          importo: base.minimo,
        })
      ).ok,
    );
    const id = await a.invia(comandi.richiesta, {
      tipo: "crea",
      richiesta: richiesta(),
      regole,
      importo: base.minimo,
    });
    assert(id.ok, id.ok ? "" : id.errore);
    await attendi(() => !!a.ultima()?.codice, "Codice dell'host");
    assert(
      (
        await d.invia(comandi.richiesta, {
          tipo: "siedi",
          id: id.valore,
          codice: a.ultima()!.codice,
          richiesta: richiesta(),
          importo: base.massimo,
        })
      ).ok,
    );
    await attendi(() => a.ultima()?.posti.length === 2, "I due giocatori");
    assert.deepEqual(
      a.ultima()!.posti.map((p) => p.nome),
      ["Sara", "Giocatore"],
    );
    const posti = a.ultima()!.posti.map((p) => [p.id, p.stack]);
    assert.deepEqual(posti, [
      [posto.id, base.minimo],
      [ospite.id, base.massimo],
    ]);
    await b.ferma();
    await b.avvia();
    const r = collega(posto.token, sito);
    await r.ricevi(true);
    assert((await r.invia(comandi.segui, null)).ok);
    await attendi(() => r.ultima()?.posti.length === 2, "Ripresa");
    assert.equal(r.ultima()?.id, id.valore);
    assert.deepEqual(
      r.ultima()!.posti.map((p) => [p.id, p.stack]),
      posti,
    );
    assert(
      b.chiamate.every(
        (c) =>
          !c.privilegiata &&
          c.metodo === "GET" &&
          ["/auth/v1/user", "/rest/v1/profiles", "/rest/v1/wallets", "/rest/v1/pz_arena_purchases"].includes(
            c.path,
          ),
      ),
    );
    assert.deepEqual(b.consultazioni, [posto.id]);
    assert.equal(b.incassi.length + b.rientri.length, 0);
  } finally {
    for (const s of collegati) s.close();
    await b.fine();
    await rm(root, { recursive: true, force: true });
  }
});

function client(url: string, collegati: WebSocket[]) {
  return function collega(token: string, origin?: string) {
    // Node accetta le intestazioni del browser come seconda opzione.
    // La firma web della libreria DOM distingue solo i sottoprotocolli.
    const WebSocketNodo = WebSocket as typeof WebSocket & {
      new (
        url: string,
        opzioni: { headers: Record<string, string> },
      ): WebSocket;
    };
    const ws = new WebSocketNodo(url, { headers: origin ? { origin } : {} });
    collegati.push(ws);
    let pronto = false,
      rifiuto = false,
      ultimo: Quadro | null | undefined;
    const ricevute = new Map<number, Ricevuta<string>>();
    let n = 0;
    ws.onerror = () => {
      rifiuto = true;
    };
    ws.onmessage = (e) => {
      const m = String(e.data);
      if (m.startsWith("0")) ws.send("40" + JSON.stringify({ token }));
      if (m === "2") ws.send("3");
      if (m.startsWith("44")) rifiuto = true;
      if (m.startsWith("42")) {
        const [evento, v] = JSON.parse(m.slice(2));
        if (evento === "server:lounge-capabilities")
          pronto = v.attiva && v.allenamento;
        if (evento === comandi.partita) ultimo = v;
      }
      if (m.startsWith("43"))
        ricevute.set(
          +m.slice(2, m.indexOf("[")),
          JSON.parse(m.slice(m.indexOf("[")))[0],
        );
    };
    return {
      ws,
      async ricevi(nuovo = false) {
        await attendi(() => pronto || rifiuto, "Connessione browser");
        assert.equal(pronto, nuovo);
        assert.equal(rifiuto, !nuovo);
      },
      async invia(k: string, x: unknown) {
        const i = ++n;
        ws.send("42" + i + JSON.stringify([k, x]));
        await attendi(() => ricevute.has(i), "Ricevuta per " + k);
        return ricevute.get(i)!;
      },
      ultima: () => ultimo,
    };
  };
}

for (const modalita of ["holdem", "omaha", "torneo"] as const) {
  test(
    "Otto connessioni · " +
      modalita +
      " · privacy, rientro, all-in e assegnazione",
    async () => {
      const root = await mkdtemp(join(tmpdir(), "otto-pz-"));
      const b = await banco(() => 0, {
        percorso: join(root, "partite.sqlite"),
        etichetta: "otto-utenti",
        soloAllenamento: sito,
      });
      const aperti: WebSocket[] = [];
      const collega = client(
        b.url.replace("http:", "ws:") +
          "/allenamento-7/socket.io/?EIO=4&transport=websocket",
        aperti,
      );
      const utenti = Array.from({ length: 9 }, (_, i) =>
        b.apri(undefined, "Persona " + (i + 1)),
      );
      const entra = async (i: number) => {
        const s = collega(utenti[i]!.token, sito);
        await s.ricevi(true);
        assert((await s.invia(comandi.segui, null)).ok);
        return s;
      };
      try {
        await b.avvia();
        const sessioni = await Promise.all(utenti.map((_, i) => entra(i)));
        const t = catalogo(false).torneo;
        const torneo = modalita === "torneo";
        const regole = {
          ...base,
          posti: 8,
          numero: torneo ? 2 : modalita === "omaha" ? 3 : 1,
          variante: modalita === "omaha" ? "omaha" : "holdem",
          ...(torneo
            ? {
                modo: "torneo",
                minimo: t.stack,
                massimo: t.stack,
                ante: 0,
                banca: false,
                rientro: false,
                secondi: t.secondi,
              }
            : {}),
        };
        const importi = utenti.map((_, i) =>
          torneo ? t.stack : 2000 + 300 * i,
        );
        const fai = async (i: number, q: object) => {
          const esito = await sessioni[i]!.invia(comandi.richiesta, {
            ...q,
            richiesta: richiesta(),
          });
          assert(esito.ok, esito.ok ? "" : esito.errore);
          return esito.valore;
        };
        const id = await fai(0, { tipo: "crea", regole, importo: importi[0] });
        for (let i = 1; i < 8; i++)
          await fai(i, { tipo: "siedi", id, importo: importi[i] });
        const pubblico = sessioni[8]!;
        assert(
          !(
            await pubblico.invia(comandi.richiesta, {
              tipo: "siedi",
              id,
              importo: importi[8],
              richiesta: richiesta(),
            })
          ).ok,
        );
        assert((await pubblico.invia(comandi.guarda, id)).ok);
        for (let i = 0; i < 8; i++) await fai(i, { tipo: "pronto", id });
        await fai(0, { tipo: "inizia", id });
        await attendi(
          () => sessioni.every((s) => !!s.ultima()?.mano?.handId),
          "Mano non consegnata",
        );
        const h = sessioni[0]!.ultima()!.mano!;
        const verifica = () => {
          for (const [i, s] of sessioni.entries()) {
            const mano = s.ultima()!.mano!;
            assert.equal(mano.handId, h.handId);
            assert.equal(mano.players.length, 8);
            assert.equal(mano.yourPlayerId, utenti[i]!.id);
            assert.deepEqual(mano.showdown, []);
            for (const p of mano.players) {
              assert.equal(p.holeCardCount, modalita === "omaha" ? 4 : 2);
              if (p.playerId === utenti[i]!.id)
                assert.equal(p.holeCards?.length, p.holeCardCount);
              else assert.equal(p.holeCards, null);
            }
          }
        };
        verifica();
        const persona = sessioni[7]!,
          car = persona.ultima()!.mano!.players[7]!.holeCards;
        persona.ws.close();
        await attendi(
          () => !sessioni[0]!.ultima()!.posti[7]!.connesso,
          "Distacco posto 8",
        );
        sessioni[7] = await entra(7);
        await attendi(() => !!sessioni[7]!.ultima()?.mano, "Rientro posto 8");
        verifica();
        assert.deepEqual(
          sessioni[7]!.ultima()!.mano!.players[7]!.holeCards,
          car,
        );
        const totale = importi.slice(0, 8).reduce((a, c) => a + c, 0);
        assert.equal(
          h.players.reduce((n, p) => n + p.stack, h.pot),
          totale,
        );
        for (let k = 0; k < 64; k++) {
          const s = sessioni[0]!.ultima()!;
          const mano = s.mano!;
          if (mano.isHandComplete) break;
          const i = utenti.findIndex((u) => u.id === mano.toActPlayerId);
          assert(i >= 0 && i < 8);
          await attendi(
            () => sessioni[i]!.ultima()!.versione === s.versione,
            "Turno non allineato",
          );
          const opzioni = sessioni[i]!.ultima()!.mano!.availableActions;
          const scelta = ["all-in", "raise", "bet", "call", "check"]
            .map((a) => opzioni.find((v) => v.type === a))
            .find(Boolean)!;
          await fai(i, {
            tipo: "azione",
            id,
            versione: s.versione,
            mano: mano.handId,
            azione: scelta.type,
            ...(["raise", "bet"].includes(scelta.type)
              ? { importo: scelta.maxAmount }
              : {}),
          });
          await attendi(
            () => sessioni[0]!.ultima()!.versione > s.versione,
            "Azione non ricevuta",
          );
        }
        await attendi(
          () => sessioni.every((s) => !!s.ultima()?.mano?.isHandComplete),
          "Esito non ricevuto",
        );
        const finale = sessioni[0]!.ultima()!.mano!;
        assert.equal(
          finale.players.reduce((n, p) => n + p.stack, 0),
          totale,
        );
        assert.equal(finale.showdown?.length, 8);
        assert.equal(finale.communityCards.length, 5);
        assert.equal(
          new Set(
            [
              ...finale.players.flatMap((p) => p.holeCards ?? []),
              ...finale.communityCards,
            ].map((c) => c.rank + c.suit),
          ).size,
          5 + 8 * (modalita === "omaha" ? 4 : 2),
        );
        if (!torneo) assert((finale.settledPots?.length ?? 0) > 1);
        for (const s of sessioni)
          assert.deepEqual(s.ultima()!.mano!.payouts, finale.payouts);
        assert.equal(b.incassi.length + b.rientri.length, 0);
      } finally {
        for (const s of aperti) s.close();
        await b.fine();
        await rm(root, { recursive: true, force: true });
      }
    },
  );
}
