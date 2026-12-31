import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { impronta, proveDisponibili } from "./versione.js";

test("Sala privata R3 · il codice identifica i tre componenti e respinge un World incoerente", () => {
  const radice = mkdtempSync(join(tmpdir(), "riepilogo-r3-"));
  const world = join(radice, "pz6");
  const asset = join(radice, "assets");
  const servizio = join(radice, "servizio.mjs");
  const elenco = join(world, "SHA256SUMS.txt");
  try {
    mkdirSync(world);
    mkdirSync(asset);
    const file = ["mondo.html", "ingresso.js", "main.js", "lobby.js", "cartolina.css"];
    const installa = (revisione: string) => {
      const righe = file.map((nome) => {
        const s = revisione + "/" + nome;
        writeFileSync(join(world, nome), s);
        return createHash("sha256").update(s).digest("hex") + "  " + nome;
      });
      writeFileSync(elenco, righe.join("\n") + "\n");
    };
    installa("a");
    writeFileSync(servizio, "sala");
    const leggi = () => impronta(radice, servizio);
    assert.throws(leggi, /Client di collaudo/);
    const home = join(asset, "HomeR3-_a1.js");
    writeFileSync(home, "prima");
    writeFileSync(join(asset, "VisitaOspite-b.js"), "visita");
    writeFileSync(join(asset, "app-estranea.js"), "fuori");
    const prima = leggi();
    assert.deepEqual(prima.file, ["HomeR3-_a1.js", "VisitaOspite-b.js"]);
    assert.equal(leggi().codice, prima.codice);
    writeFileSync(home, "seconda");
    const seconda = leggi();
    assert.notEqual(prima.codice, seconda.codice);
    writeFileSync(servizio, "altra sala");
    const terza = leggi();
    assert.notEqual(seconda.codice, terza.codice);
    writeFileSync(join(world, "ingresso.js"), "ponte obsoleto");
    assert.throws(leggi, /ingresso\.js/);
    installa("b");
    assert.notEqual(terza.codice, leggi().codice);
    assert.equal(proveDisponibili(radice), false);
    writeFileSync(join(radice, "indice.html"), "<html></html>");
    assert.equal(proveDisponibili(radice), true);
  } finally {
    rmSync(radice, { recursive: true, force: true });
  }
});
