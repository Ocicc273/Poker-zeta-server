// Solo la sala isolata espone l'impronta e i riferimenti di ripristino.
// La diagnosi non dipende dai parametri dell'utente né dal nome assegnato alla build.
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";

function somma(file: string) {
  return createHash("sha256").update(readFileSync(file)).digest("hex");
}
function revisione(valore: string | undefined) {
  return valore && /^[a-f0-9]{7,40}$/.test(valore) ? valore.slice(0, 9) : null;
}
export function impronta(radice: string, servizio: string) {
  const world = join(radice, "pz6"),
    lista = join(world, "SHA256SUMS.txt");
  const file = readFileSync(lista, "utf8").trim().split(/\r?\n/);
  const controlli = [
    "mondo.html",
    "ingresso.js",
    "main.js",
    "lobby.js",
    "cartolina.css",
  ];
  for (const nome of controlli) {
    const righe = file.filter((r) => r.endsWith("  " + nome));
    if (
      righe.length !== 1 ||
      righe[0] !== somma(join(world, nome)) + "  " + nome
    )
      throw Error("R3 · Il modulo " + nome + " non corrisponde al manifesto.");
  }
  const cartella = join(radice, "assets");
  const nomi = readdirSync(cartella)
    .filter((n) =>
      /^(?:VisitaOspite|HomeR3|PzSport|ospite|index|Vetrina)-[\w-]+\.js$/.test(
        n,
      ),
    )
    .sort();
  if (
    !nomi.some((n) => n.startsWith("HomeR3-")) ||
    !nomi.some((n) => n.startsWith("VisitaOspite-"))
  )
    throw Error("R3 · Client di collaudo non trovato.");
  const manifesto = somma(lista);
  const nucleo = createHash("sha256")
    .update(nomi.map((n) => somma(join(cartella, n))).join("\n"))
    .digest("hex");
  const prova = somma(servizio);
  const codice = createHash("sha256")
    .update(nucleo + manifesto + prova)
    .digest("hex")
    .slice(0, 12);
  return {
    codice,
    client: revisione(process.env.PZ_R3_CLIENT),
    world: revisione(process.env.PZ_R3_WORLD),
    server: revisione(process.env.PZ_R3_SERVER),
    manifesto: manifesto.slice(0, 12),
    file: nomi,
    servizio: prova.slice(0, 12),
    interfaccia: nucleo.slice(0, 12),
  };
}
export function proveDisponibili(cartella: string | undefined) {
  return !!cartella && existsSync(join(cartella, "indice.html"));
}
