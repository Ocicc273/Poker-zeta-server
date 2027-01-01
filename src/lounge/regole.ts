import { BOTS } from '../game/bot-config.js';
import { soglie } from '../journey/tappe.js';
import { HOLDEM_STAKES, stakeLevelByNumber } from '../game/stakes.js';
import { TOURNAMENT, tournamentBlinds } from '../game/tournament-config.js';
import { MAX_SEATS_PRIVATE } from '../game/table-config.js';
import type { Catalogo, Regole, Postazione } from './protocol.js';
import type { TableConfig } from '../engine/index.js';

// Solo scene già compatibili con le proiezioni multiplayer. Nessun diritto
// permanente viene acquisito scegliendo una scenografia per la partita.
export const arene = [
  'lounge-bar',
  'arena-z',
  'taranto',
  'napoli',
  'roma',
  'montecarlo',
  'parigi',
  'berlino',
  'atene',
  'il-cairo',
  'dubai',
  'las-vegas',
  'amsterdam',
  'londra',
  'lisbona',
  'vienna',
  'istanbul',
  'praga',
  'bangkok',
  'singapore',
  'budapest',
  'madrid',
  'barcellona',
  'dublino',
  'tokyo',
] as const;
export const numeri: readonly Postazione[] = [1, 2, 3, 4, 5, 6, 7];
// Una sala per tappa, variante e bui. Stesse regole per chiunque arrivi:
// il client sceglie soltanto tappa, variante, livello e quante fiches portare.
export const salaViaggio = Object.freeze({ nome: 'Tavolo della tappa', holdem: 5, omaha: 7, posti: 8, automatici: 4, massimo: 24 });
export const durataInvito = 120_000;
// Un ambiente per banco fisico, fuori dalle destinazioni e dalle soglie XP.
export const banchi = Object.freeze({
  1: 'poker-lounge-1',
  2: 'poker-lounge-2',
  3: 'poker-lounge-3',
  4: 'poker-lounge-4',
  5: 'poker-lounge-5',
  6: 'poker-lounge-6',
  7: 'poker-lounge-7',
});
const viaggio = Object.keys(soglie);
export const catalogo = (monete: boolean, livelli = false, automatici = false): Catalogo => ({
  monete,
  ...(!monete && automatici ? { massimoBot: BOTS.length } : {}),
  ...(!monete ? { secondiInvito: durataInvito / 1000 } : {}),
  ...(livelli && !monete ? { banchi } : {}),
  arene: livelli ? viaggio : arene,
  ...(livelli ? { tappe: soglie } : {}),
  livelli: HOLDEM_STAKES,
  tempi: [10, 15, 20, 25],
  riserva: 30,
  torneo: {
    stack: TOURNAMENT.startingStack,
    bui: TOURNAMENT.blinds,
    secondi: TOURNAMENT.turnMs / 1000,
    cambio: TOURNAMENT.levelMs / 1000,
  },
});
export class Avviso extends Error {}
export function verifica(test: unknown, motivo = 'Configurazione non disponibile.'): asserts test {
  if (!test) throw new Avviso(motivo);
}
export function intero(x: unknown, min: number, max: number): x is number {
  return typeof x === 'number' && Number.isSafeInteger(x) && x >= min && x <= max;
}
export function campi(x: unknown, nomi: string) {
  verifica(
    x &&
      typeof x === 'object' &&
      !Array.isArray(x) &&
      Object.keys(x).every((k) => nomi.split(' ').includes(k)),
  );
}
export function regole(x: Regole, monete: boolean, livelli = false, automatici = false): Regole {
  campi(
    x,
    'numero nome privata soloInvitati posti variante modo valuta livello minimo massimo ante secondi banca rientro arena bot viaggio',
  );
  const c = catalogo(monete, livelli, automatici);
  verifica(x.viaggio === undefined || (x.viaggio === true && !monete && Object.hasOwn(soglie, x.arena)));
  verifica(
    x.soloInvitati === undefined ||
      (x.soloInvitati === true && x.privata === true && x.valuta === 'fiches' && !!c.secondiInvito),
    'Accesso riservato non disponibile.',
  );
  verifica(
    typeof x.nome === 'string' &&
      x.nome.trim().length >= 3 &&
      x.nome.length <= 40 &&
      !/[\p{Cc}\p{Cf}]/u.test(x.nome),
    'Scegli un nome da 3 a 40 caratteri.',
  );
  verifica(
    numeri.includes(x.numero) && (!monete || x.numero<=4) &&
      intero(x.posti, 2, MAX_SEATS_PRIVATE) &&
      (x.viaggio || c.arene.includes(x.arena) || (!!c.banchi && x.arena === c.banchi[x.numero])),
  );
  verifica([x.privata, x.rientro, x.banca].every((v) => typeof v === 'boolean'));
  verifica(['holdem', 'omaha'].includes(x.variante) && ['ring', 'sng', 'torneo'].includes(x.modo));
  verifica(
    x.valuta === 'fiches' || (monete && x.valuta === 'z_coins'),
    'Sono disponibili solo fiches di allenamento.',
  );
  verifica(
    ((x.numero !== 1 && x.numero !== 5) || (x.variante === 'holdem' && x.modo === 'ring')) &&
      ((x.numero !== 2 && x.numero !== 6) || x.modo !== 'ring') &&
      ((x.numero !== 3 && x.numero !== 7) || (x.modo === 'ring' && x.variante === 'omaha')) &&
      (x.numero !== 4 || x.privata),
  );
  if (x.bot !== undefined)
    verifica(
      !!c.massimoBot &&
        (x.viaggio ? x.bot === salaViaggio.automatici : x.numero === 4 && x.privata) &&
        x.valuta === 'fiches' &&
        x.modo === 'ring' &&
        intero(x.bot, 1, Math.min(x.posti - 1, c.massimoBot)),
      'I bot sono disponibili solo nei Ring Game privati di allenamento.',
    );
  if (x.viaggio) {
    const l = stakeLevelByNumber(x.livello);
    verifica(
      l &&
        // Sala pubblica: il titolo non è un testo libero di chi arriva per primo.
        x.nome === salaViaggio.nome &&
        x.modo === 'ring' &&
        x.valuta === 'fiches' &&
        !x.privata &&
        // Le sale a sei già aperte arrivano alla fine con la loro capienza.
        (x.posti === salaViaggio.posti || x.posti === 6) &&
        x.numero === salaViaggio[x.variante] &&
        x.minimo === l.minBuyIn &&
        x.massimo === l.maxBuyIn &&
        x.ante === 0 &&
        x.secondi === 20 &&
        x.banca &&
        x.rientro,
      'Le sale Journey usano regole uguali per tutti.',
    );
  }
  if (x.modo === 'ring') {
    const scala = stakeLevelByNumber(x.livello);
    verifica(
      scala &&
        intero(x.minimo, scala.minBuyIn, scala.maxBuyIn) &&
        intero(x.massimo, x.minimo, scala.maxBuyIn),
      'Ingresso fuori dai limiti del livello.',
    );
    verifica(c.tempi.includes(x.secondi) && intero(x.ante, 0, scala.smallBlind));
  } else {
    verifica(
      x.livello === 1 &&
        x.variante === 'holdem' &&
        x.valuta === 'fiches' &&
        x.minimo === c.torneo.stack &&
        x.massimo === x.minimo &&
        x.ante === 0 &&
        x.secondi === c.torneo.secondi &&
        !x.rientro &&
        !x.banca,
      'Il torneo usa stack e tempi uguali per tutti.',
    );
  }
  // Una pagina rimasta aperta può chiedere ancora sei posti: la sala nuova nasce a otto.
  return { ...x, nome: x.nome.trim(), ...(x.viaggio ? { posti: salaViaggio.posti } : {}) };
}
export function struttura(r: Regole, trascorso: number): TableConfig {
  const scala = stakeLevelByNumber(r.livello)!;
  const { smallBlind, bigBlind } = r.modo === 'ring' ? scala : tournamentBlinds(trascorso);
  return {
    maxSeats: r.posti,
    variant: r.variante,
    structure: r.variante === 'omaha' ? 'pot-limit' : 'no-limit',
    blinds: { smallBlind, bigBlind, ante: r.ante },
  };
}
