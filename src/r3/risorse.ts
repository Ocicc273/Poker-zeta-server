// Solo per i file pubblici della build di collaudo, immutabile per
// la vita del processo. Nessuna risposta personale entra in questa cache.
import { readFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";
import { brotliCompress, constants } from "node:zlib";
import type { IncomingMessage, ServerResponse } from "node:http";
const comprimi = promisify(brotliCompress);

export function accettaBr(accept?: string) {
  // Scegli Brotli solo quando il browser lo richiede esplicitamente.
  const br = accept?.split(",").find((voce) => /^\s*br(?:\s*;|\s*$)/i.test(voce));
  if (!br) return false;
  const peso = /^\s*br\s*;\s*q\s*=\s*(1(?:\.0{0,3})?|0(?:\.\d{0,3})?)\s*$/i.exec(br);
  return peso ? Number(peso[1]) > 0 : /^\s*br\s*$/i.test(br);
}

export function risorseR3(radice: string) {
  const etichette = new Map<string, string>();
  const moduli = new Map<string, string>();
  for (const riga of readFileSync(join(radice, "pz6", "SHA256SUMS.txt"), "utf8").split(/\r?\n/)) {
    // Vincoliamo il riuso al manifesto della build servita. Con Brotli e
    // identità la stessa impronta debole rappresenta il modulo originale.
    const c = /^([a-f0-9]{64})  ((?:scenes\/|plans\/)?[\w-]+\.(?:js|css|json))$/.exec(riga);
    if (c) moduli.set("/pz6/" + c[2], '"' + c[1] + '"');
    const m = /^([a-f0-9]{64})  (.+\.(?:bin|pzs|pzm|pzg|pzr)|models\/arenas\/journey\/[\w-]+\/soundscape\.mp3)$/.exec(riga);
    if (m) etichette.set("/pz6/" + m[2], '"' + m[1] + '"');
  }
  // mappa chiusa dai realpath dei file di codice, non dalle query del client
  const codici = new Map<string, Promise<Buffer | null>>();
  function prepara(file: string) {
    const precedente = codici.get(file);
    if (precedente) return precedente;
    const lavoro = readFile(file)
      .then(async (sorgente) => {
        const br = await comprimi(sorgente, { params: { [constants.BROTLI_PARAM_QUALITY]: 4 } });
        return br.byteLength < sorgente.byteLength ? br : null;
      }).catch(() => {
        codici.delete(file);
        return null;
      });
    if (codici.size < 512) codici.set(file, lavoro);
    return lavoro;
  }

  return async (req: IncomingMessage, res: ServerResponse, percorso: string,
    file: string, dimensione: number) => {
    // Solo GET/HEAD statiche, già verificate dal server. Per Range conservare
    // il percorso originario in byte della rappresentazione di identità.
    if (req.headers.range) {
      // Il lettore HTML può riaprire da un byte intermedio. Anche lì deve
      // rivalidare la traccia con il manifesto della build effettivamente aperta.
      const audio = percorso.endsWith("/soundscape.mp3") ? etichette.get(percorso) : null;
      if (audio) {
        res.setHeader("ETag", audio);
        res.setHeader("Cache-Control", "private, no-cache");
        if (req.headers["if-range"] && req.headers["if-range"] !== audio)
          delete req.headers.range;
      }
      return false;
    }
    const modulo = (/^\/pz6\/(?:scenes|plans)\//.test(percorso) ||
      /[?&]v=pz6-r11(?:-[\w-]+)?(?:&|$)/.test(req.url ?? "")) ? moduli.get(percorso) : undefined;
    if (modulo) res.setHeader("Vary", "Accept-Encoding");
    const etichetta = modulo ?? etichette.get(percorso);
    if (etichetta) {
      // La verifica col manifesto attivo è obbligatoria ad ogni riuso.
      res.setHeader("Cache-Control", "private, no-cache");
      res.setHeader("ETag", modulo ? "W/" + etichetta : etichetta);
      if (req.headers["if-none-match"]?.split(",").some((x) =>
        x.trim().replace(/^W\//, "") === etichetta || x.trim() === "*")) {
        res.statusCode = 304;
        res.end();
        return true;
      }
    }
    if (dimensione < 1024 || dimensione > 3 * 1024 * 1024 ||
        !/^\/(?:pz6|assets)\/.+\.(?:js|mjs|css|json)$/.test(percorso)) return false;
    // L’HTML, le risposte profilo e i moduli di avvio senza versione conservano no-store.
    res.setHeader("Vary", "Accept-Encoding");
    if (!accettaBr(req.headers["accept-encoding"])) return false;
    const dati = await prepara(file);
    if (!dati) return false;
    res.setHeader("Content-Encoding", "br");
    res.setHeader("Content-Length", dati.byteLength);
    res.end(req.method === "HEAD" ? undefined : dati);
    return true;
  };
}
