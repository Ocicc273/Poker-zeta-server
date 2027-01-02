// Contratto 7.0. Il codice d’invito non fa parte delle informazioni pubbliche.
import type { TableView } from '../game/protocol.js';
import type { ActionType } from '../engine/index.js';

export const comandi = {
  pausa: 'lounge:paused',
  riscontro: 'lounge:sync',
  promemoria: 'lounge:my-seat',
  posto: 'lounge:my-seat-update',
  bacheca: 'lounge:directory',
  segui: 'lounge:watch',
  elenco: 'lounge:board',
  dettaglio: 'lounge:inspect',
  circuito: 'lounge:standings',
  gare: 'lounge:events',
  accesso: 'lounge:admission',
  richiesta: 'lounge:request',
  partita: 'lounge:table',
  attesa: 'lounge:notice',
  guarda: 'lounge:observe',
  emote: 'lounge:emote',
  chiudi: 'lounge:unwatch',
} as const;
export type Postazione = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type Modalita = 'ring' | 'sng' | 'torneo';
export type Regole = {
  numero: Postazione;
  nome: string;
  privata: boolean;
  soloInvitati?: true;
  bot?: number;
  // Sala pubblica di una tappa Journey. I posti liberi possono ospitare
  // avversari automatici, dichiarati nei dettagli del tavolo.
  viaggio?: true;
  posti: number;
  variante: 'holdem' | 'omaha';
  modo: Modalita;
  valuta: 'fiches' | 'z_coins';
  livello: number;
  minimo: number;
  massimo: number;
  ante: number;
  secondi: number;
  banca: boolean;
  rientro: boolean;
  arena: string;
};
export type Catalogo = {
  livelli: readonly {
    level: number;
    smallBlind: number;
    bigBlind: number;
    minBuyIn: number;
    maxBuyIn: number;
  }[];
  monete: boolean;
  secondiInvito?: number;
  massimoBot?: number;
  banchi?: Readonly<Record<1 | 2 | 3 | 4, string> & Partial<Record<5 | 6 | 7, string>>>;
  circuito?: 'sessione' | 'volume';
  arene: readonly string[];
  // Presente solo se il server richiede all'host lo sblocco Journey.
  tappe?: Readonly<Record<string, { livello: number; xp: number }>>;
  tempi: readonly number[];
  riserva: number;
  torneo: { stack: number; bui: readonly number[]; secondi: number; cambio: number };
};
export type Sintesi = {
  cpuDisponibili?: number;
  id: string;
  regole: Regole;
  stato: 'preparazione' | 'attesa' | 'partita' | 'fine';
  presenti: number;
  // Composizione dichiarata. L'IA non entra mai nel conteggio delle persone.
  persone?: number;
  sb: number;
  bb: number;
  livello: number;
  pronti: number;
};
export type Gara = {
  sala: Sintesi;
  iscritti: number;
  classifica: { nome: string; posto: number; stack: number; posizione: number }[];
};
export type Risultato = {
  quando: number;
  modo: 'sng' | 'torneo';
  arena: string;
  partecipanti: number;
  posizione: number;
  pari: boolean;
};
export type Circuito = { gare: Gara[]; personali: Risultato[] };
export type Banco = {
  numero: Postazione;
  sala?: Sintesi;
  riservata?: boolean;
  mio?: boolean;
  // Solo sessioni pubbliche. Il client non sceglie un server o un nodo.
  altre?: Sintesi[];
  nuova?: boolean;
};
/** Riepilogo personale per Amici e Plaza. Mai codici, carte, identificativi o saldi. */
export type MioPosto = Pick<Regole, 'numero' | 'nome' | 'arena' | 'privata' | 'modo' | 'variante' | 'posti'> &
  Pick<Sintesi, 'stato' | 'presenti'> & {
    ospito: boolean;
    collegato: boolean;
    inUscita: boolean;
  };
// Le sale delle tappe restano distinte dalle postazioni di Lounge e Amici.
export type Board = { tavoli: Banco[]; catalogo: Catalogo; viaggio?: Sintesi[] };
// Il riscontro non accetta un'identità o l'ID del tavolo. La ricevuta può
// confermare soltanto un comando dell'utente già autenticato sul canale.
export type Sonda = { revisione: number | null; operazione?: string };
export type Riscontro = {
  ricevuta: string | null;
  aggiornato: boolean;
};
export type Quadro = Sintesi & {
  subentro?: { posto: number; stack: number; pronto: boolean };
  revisione?: number;
  codice?: string;
  inviti?: { per: string; riferimento: string }[];
  io?: string;
  host: string;
  versione: number;
  mano: TableView | null;
  spettatore: boolean;
  vincitore?: string;
  partenza?: number;
  posti: {
    tenuta?: TableView["players"][number]["tenuta"];
    id: string;
    nome: string;
    stack: number;
    posto: number;
    connesso: boolean;
    pronto: boolean;
    uscita: boolean;
    riserva: boolean;
    bot?: true;
  }[];
};
export type Mossa = { tipo: 'azione'; mano: string; versione: number; azione: ActionType; importo?: number };
export type Richiesta = { richiesta: string } & (
  | { tipo: 'crea'; regole: Regole; importo: number }
  | ({ id: string } & (
      | { tipo: 'siedi'; codice?: string; importo: number }
      | { tipo: 'autorizza'; per: string }
      | { tipo: 'revoca'; riferimento: string }
      | { tipo: 'pronto' | 'inizia' | 'esci' }
      | { tipo: 'tempo'; mano: string; versione: number }
      | { tipo: 'ricarica'; importo: number }
      | Mossa
    ))
);
export type Ricevuta<T = void> = { ok: true; valore: T } | { ok: false; errore: string; codice?: string };
export const gesti = [
  'Saluto',
  'Applauso',
  'Risata',
  'Incredulità',
  'Pollice alzato',
  'Facepalm',
  'Esultanza',
  'Inchino',
  'Provocazione',
  'Ballo',
  'Delusione',
  'Good game',
] as const;
export type Gesto = (typeof gesti)[number];
