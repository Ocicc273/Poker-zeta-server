/**
 * Ogni avviso che raggiunge chi gioca ha un codice stabile, quindi si può
 * tradurre. Una frase nuova senza codice fa fallire questa prova.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { avviso, chiusura, codificato, messaggi, rifiuto } from '../messaggi.js';

const leggi = (f: string) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const frase = /'((?:[^'\\]|\\.)*)'/g;
/** Le frasi dentro le chiamate indicate, anche quando la prima parte è una condizione. */
function frasi(file: string, chiamata: RegExp) {
  const testo = leggi(file), esito: string[] = [];
  for (const m of testo.matchAll(chiamata)) {
    let n = 0, i = m.index + m[0].length - 1;
    const da = i;
    for (; i < testo.length; i++) if (testo[i] === '(') n++; else if (testo[i] === ')' && !--n) break;
    for (const s of testo.slice(da, i).matchAll(frase)) {
      const t = s[1].replace(/\\'/g, "'");
      // Una frase, non una chiave o il nome di un evento.
      if (/^[A-ZÀ-Ù].* .*[.a-zà-ù]$/.test(t)) esito.push(t);
    }
  }
  return esito;
}
// Controlli d'integrità dei salvataggi: fermano il servizio, non parlano al giocatore.
const interne = /checkpoint|Checkpoint|Assegnazioni|Conservazione|Posizione mazzo|Bottone|Carte personali|Board|Carta duplicata|Iscritti o stack|equilibrio|incompatibile con i saldi|test Journey|Numero di partite|Prima di ridurre|Numero di iscritti|Sessione non creata|Tavolo non creato|Saldi|Zeta Hold|Errore wallet|Motore di gioco|Calendario di test|calendario di collaudo|Sala incompatibile|Accesso riservato$/;

test('ogni avviso al giocatore ha un codice', () => {
  const fonti: [string, RegExp][] = [
    ['index.ts', /(?:avviso|chiusura|rifiuto|new WalletError|new Error)\(/g],
    ['game/room.ts', /sendError\(/g], ['game/twister-room.ts', /sendError\(/g],
    ['game/room-manager.ts', /new WalletError\(/g], ['game/twister-room-manager.ts', /(?:new WalletError|chiusura)\(/g],
    ['game/seat-gate.ts', /Error\(/g], ['game/mtt-engine.ts', /Error\(/g], ['game/mtt-service.ts', /(?:Error|guasto)\(/g],
    ['game/tournament-service.ts', /(?:Error|guasto)\(/g], ['game/tournament-room.ts', /Error\(/g],
    ['lounge/regole.ts', /(?:verifica|new Avviso)\(/g], ['lounge/inviti.ts', /(?:verifica|new Avviso)\(/g],
    ['lounge/partita.ts', /(?:verifica|new Avviso)\(/g], ['lounge/servizio.ts', /(?:verifica|new Avviso)\(/g],
    ['lounge/socket.ts', /(?:verifica|new Avviso)\(/g], ['odds/servizio.ts', /Error\(/g], ['journey/accesso.ts', /messaggioArena\(/g],
  ];
  const senza: string[] = [];
  let viste = 0;
  for (const [file, chiamata] of fonti)
    for (const t of frasi(file, chiamata)) {
      viste++;
      if (!codificato(t).codice && !interne.test(t)) senza.push(file + ' · ' + t);
    }
  assert.ok(viste > 120, 'la ricerca trova le frasi: ' + viste);
  assert.deepEqual([...new Set(senza)], []);
});

test('i parametri viaggiano come valori, non dentro la frase', () => {
  assert.deepEqual(chiusura('Hai lasciato il tavolo con 1.250 Z Coins.', undefined, { n: 1250 }),
    { reason: 'Hai lasciato il tavolo con 1.250 Z Coins.', codice: 'USCITA_CON', parametri: { n: 1250 } });
  assert.deepEqual(avviso('Arena bloccata. Raggiungi il livello 24 oppure sbloccala nello Shop.', 'ARENA_BLOCCATA'),
    { message: 'Arena bloccata. Raggiungi il livello 24 oppure sbloccala nello Shop.', codice: 'ARENA_BLOCCATA', parametri: { n: '24' } });
});

test('un codice già scelto resta, una frase ignota non ne inventa uno', () => {
  assert.equal(rifiuto('Qualcosa di nuovo', 'RICHIESTA_NON_VALIDA').codice, 'RICHIESTA_NON_VALIDA');
  assert.deepEqual(codificato('Qualcosa di nuovo'), {});
});

test('due frasi uguali non hanno codici diversi', () => {
  const testi = Object.values(messaggi);
  assert.equal(new Set(testi).size, testi.length);
});
