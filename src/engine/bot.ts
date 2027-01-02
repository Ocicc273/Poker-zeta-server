/**
 * Poker Zeta — Logica dei bot
 * Riferimento: SDD Server Authoritative
 *
 * Avversari controllati dal sistema.
 *
 * AMBITO E LIMITI
 * Questa è una logica a soglie fisse, non un'intelligenza di poker.
 * Valuta la forza della propria mano e decide in base a soglie
 * statiche, senza modellare gli avversari, la posizione o il bluff.
 *
 * Serve a due scopi: far girare mani complete per verificare il
 * motore, e dare al giocatore un avversario con cui provare
 * l'interfaccia. NON è pensata per il multiplayer, dove gli
 * avversari sono giocatori reali.
 *
 * Modulo puro: nessuno stato, nessun I/O.
 */

import { evaluateHand, HandCategory } from './hand-rank';
import { evaluateOmahaHand } from './omaha';
import type { Card } from './cards';
import { ActionType, Street, type AvailableAction, type PlayerAction, type PlayerId } from './table-types';

/* ────────────────────────────────────────────────────────────
   PROFILI
   ──────────────────────────────────────────────────────────── */

/** Stile di gioco del bot. Modifica le soglie decisionali. */
export type BotProfile = 'tight' | 'balanced' | 'loose';

interface ProfileThresholds {
  /** Forza minima (0-1) per chiamare una puntata. */
  callThreshold: number;
  /** Forza minima per aprire o rilanciare. */
  raiseThreshold: number;
  /** Frazione del piatto usata come puntata standard. */
  betSizing: number;
}

const PROFILES: Record<BotProfile, ProfileThresholds> = {
  tight: { callThreshold: 0.45, raiseThreshold: 0.7, betSizing: 0.6 },
  balanced: { callThreshold: 0.35, raiseThreshold: 0.6, betSizing: 0.5 },
  loose: { callThreshold: 0.22, raiseThreshold: 0.5, betSizing: 0.45 },
};

/**
 * Prezzo sotto il quale la forza della mano smette di contare.
 *
 * Chiamare 2 per un piatto da 100 significa versare il 2% del
 * piatto finale: basta vincere una volta su cinquanta perché sia
 * corretto, e non esistono due carte così brutte. Foldare qui è
 * sempre un errore, quindi la soglia viene scavalcata.
 */
const IRRESISTIBLE_PRICE = 0.12;

/**
 * Forza minima per impegnare l'intero stack quando chiamare
 * significa restare senza fiche.
 *
 * Diverso dal caso precedente: qui il prezzo non è irrisorio e
 * perdere la mano significa uscire dal tavolo, quindi serve un
 * motivo reale — ma non è più un divieto assoluto come prima.
 */
const COMMIT_STRENGTH_BAR = 0.55;

/**
 * Prima del flop due carte sole valgono meno di quanto dica il loro
 * numero: per giocarsi tutto servono 77 o meglio, oppure AK.
 */
const PREFLOP_COMMIT_BAR = 0.72;

/**
 * Ogni rilancio chiede più forza del precedente. La soglia cresce con
 * la parte di stack già in discussione: senza questo limite due bot con
 * mani discrete si rilanciavano addosso fino all'all-in quasi a ogni
 * mano, e chi aspettava una coppia alta vinceva sempre.
 */
const ESCALATION = 1.2;
const MAX_RAISE_BAR = 0.9;

/* ────────────────────────────────────────────────────────────
   VALUTAZIONE DELLA FORZA
   ──────────────────────────────────────────────────────────── */
/**
 * Forza preflop di DUE carte, normalizzata 0-1.
 *
 * Valutazione euristica basata su tre fattori: valore delle carte,
 * presenza di una coppia servita, e potenziale di scala/colore.
 */
function twoCardStrength(first: Card, second: Card): number {
  const high = Math.max(first.value, second.value);
  const low = Math.min(first.value, second.value);

  const isPair = first.value === second.value;
  const isSuited = first.suit === second.suit;
  const gap = high - low;

  if (isPair) {
    // Coppia servita: da 0.55 (coppia di 2) a 1.0 (assi).
    return 0.55 + ((high - 2) / 12) * 0.45;
  }

  let strength = ((high - 2) / 12) * 0.45;
  strength += ((low - 2) / 12) * 0.15;

  // Stesso seme: potenziale colore.
  if (isSuited) strength += 0.08;

  // Carte connesse: potenziale scala. Il bonus svanisce col divario.
  if (gap === 1) strength += 0.07;
  else if (gap === 2) strength += 0.04;
  else if (gap === 3) strength += 0.02;

  return Math.min(0.95, strength);
}

/**
 * Quanto la migliore coppia di un Omaha viene ridimensionata.
 *
 * Con quattro carte si scelgono le due migliori fra sei
 * combinazioni, quindi quasi ogni mano ne contiene una discreta.
 * È la manopola da girare se i bot risultano troppo larghi.
 */
const OMAHA_PREFLOP_SCALE = 0.88;

/**
 * Forza preflop, normalizzata 0-1. Regge due o quattro carte.
 *
 * In Omaha si prende la migliore delle sei coppie ricavabili dalle
 * quattro carte: approssimazione ruvida, ma sufficiente a far
 * giocare il bot invece di farlo foldare sempre.
 */
function preflopStrength(holeCards: readonly Card[]): number {
  if (holeCards.length === 2) {
    return twoCardStrength(holeCards[0]!, holeCards[1]!);
  }

  if (holeCards.length !== 4) return 0;

  let best = 0;
  for (let i = 0; i < 4; i++) {
    for (let j = i + 1; j < 4; j++) {
      const value = twoCardStrength(holeCards[i]!, holeCards[j]!);
      if (value > best) best = value;
    }
  }

  return Math.min(0.95, best * OMAHA_PREFLOP_SCALE);
}
/**
 * Forza post-flop, normalizzata 0-1.
 * Deriva direttamente dalla categoria della mano formata.
 */
function postflopStrength(holeCards: readonly Card[], community: readonly Card[]): number {
  // A Omaha non si possono impilare nove carte nel valutatore: il
  // vincolo 2+3 va risolto prima, e si valutano le cinque scelte.
  const isOmaha = holeCards.length === 4;

  if (isOmaha && community.length < 3) return preflopStrength(holeCards);

  const best = isOmaha ? evaluateOmahaHand(holeCards, community) : null;
  const mine = best ? best.usedHoleCards : holeCards;
  const all = [...mine, ...(best ? best.usedCommunityCards : community)];

  if (all.length < 5) return preflopStrength(holeCards);

  const rank = evaluateHand(all);

  // Mappa categoria → forza. La progressione non è lineare: la
  // differenza fra coppia e doppia coppia conta più di quella fra
  // poker e scala colore, che sono entrambe mani vincenti.
  const byCategory: Record<HandCategory, number> = {
    [HandCategory.HighCard]: 0.15,
    [HandCategory.Pair]: 0.4,
    [HandCategory.TwoPair]: 0.6,
    [HandCategory.ThreeOfAKind]: 0.75,
    [HandCategory.Straight]: 0.85,
    [HandCategory.Flush]: 0.9,
    [HandCategory.FullHouse]: 0.94,
    [HandCategory.FourOfAKind]: 0.98,
    [HandCategory.StraightFlush]: 0.99,
    [HandCategory.RoyalFlush]: 1,
  };

  const strength = byCategory[rank.category];

  // Una coppia tutta sul tavolo ce l'hanno anche gli altri: contano
  // solo le coppie formate con almeno una carta propria.
  if (rank.category === HandCategory.Pair || rank.category === HandCategory.TwoPair) {
    const own = mine
      .map((c) => c.value)
      .filter((v) => all.filter((c) => c.value === v).length === 2);
    const pairs = new Set(own).size;
    if (pairs === 0) return byCategory[HandCategory.HighCard];
    if (pairs === 1) return byCategory[HandCategory.Pair] + ((own[0]! - 2) / 12) * 0.15;
  }

  return Math.min(1, strength);
}

/* ────────────────────────────────────────────────────────────
   DECISIONE
   ──────────────────────────────────────────────────────────── */

export interface BotDecisionContext {
  playerId: PlayerId;
  profile: BotProfile;
  holeCards: readonly Card[];
  communityCards: readonly Card[];
  street: Street;
  /** Azioni consentite dal motore. */
  available: readonly AvailableAction[];
  /** Z-Coins da versare per restare in mano. */
  toCall: number;
  /** Totale attualmente nel piatto. */
  potSize: number;
  /** Stack residuo del bot. */
  stack: number;
}

/**
 * Sceglie l'azione del bot.
 *
 * L'azione restituita è sempre una fra quelle dichiarate legali dal
 * motore: il bot non può proporre mosse illegali. In caso di dubbio
 * ricade sull'azione più conservativa disponibile.
 */
export function decideBotAction(context: BotDecisionContext): PlayerAction {
  const thresholds = PROFILES[context.profile];
  const { playerId, available, toCall, potSize, stack } = context;

  const can = (type: ActionType): AvailableAction | undefined =>
    available.find((a) => a.type === type);

  const strength =
    context.street === Street.Preflop
      ? preflopStrength(context.holeCards)
      : postflopStrength(context.holeCards, context.communityCards);

  const checkAction = can(ActionType.Check);
  const callAction = can(ActionType.Call);
  const allInAction = can(ActionType.AllIn);
  const raiseAction = can(ActionType.Raise) ?? can(ActionType.Bet);
  const foldAction = can(ActionType.Fold);

  /**
   * Resta in mano con l'azione giusta.
   *
   * Quando la puntata supera lo stack il motore può offrire All-in
   * al posto di Call: qui si prende quella che esiste, invece di
   * pretenderne una e ripiegare sul fold.
   */
  const commit = (): PlayerAction | null => {
    if (callAction) return { type: ActionType.Call, playerId };
    if (allInAction) return { type: ActionType.AllIn, playerId };
    return null;
  };

  /* ── Nessuna puntata da affrontare ──────────────────────── */
  if (toCall === 0) {
    // Mano forte: si punta per costruire il piatto.
    if (strength >= thresholds.raiseThreshold && raiseAction) {
      const target = computeBetTarget(raiseAction, potSize, thresholds.betSizing);
      return { type: raiseAction.type, playerId, amount: target };
    }

    // Altrimenti si controlla: mai foldare quando è gratis.
    if (checkAction) {
      return { type: ActionType.Check, playerId };
    }
  }

  /* ── C'è una puntata da affrontare ──────────────────────── */

  // Nessuno può pagare più del proprio stack: un all-in avversario
  // da 100 contro 2 fiche residue costa 2, non 100. Ragionare sul
  // valore nominale faceva sembrare proibitivo ciò che era regalato,
  // e il bot foldava mani che nessuno folderebbe mai.
  const effectiveCall = Math.min(toCall, stack);

  // Prezzo reale: quale frazione del piatto finale si sta versando.
  const price =
    effectiveCall > 0 ? effectiveCall / (potSize + effectiveCall) : 0;

  /* ── Prezzo irrisorio: si entra a prescindere ───────────── */
  if (price <= IRRESISTIBLE_PRICE) {
    const action = commit();
    if (action) return action;
  }

  /* ── Mano molto forte: si rilancia ──────────────────────── */
  const atStake = Math.min(1, effectiveCall / Math.max(1, stack));
  const raiseBar = Math.min(MAX_RAISE_BAR, thresholds.raiseThreshold + atStake * ESCALATION);
  if (strength >= raiseBar && raiseAction) {
    const target = computeBetTarget(raiseAction, potSize + toCall, thresholds.betSizing);
    return { type: raiseAction.type, playerId, amount: target };
  }

  /* ── Mano sufficiente: si chiama ────────────────────────── */

  // Più il prezzo è alto, più forza serve. Con un prezzo basso la
  // soglia scende, senza mai azzerarsi.
  const adjustedThreshold = Math.max(
    thresholds.callThreshold * 0.5,
    thresholds.callThreshold * (0.5 + price)
  );

  if (strength >= adjustedThreshold) {
    // Impegnare tutto lo stack richiede un motivo in più: qui il
    // prezzo non è irrisorio e perdere significa uscire dal tavolo.
    const bar = context.street === Street.Preflop ? PREFLOP_COMMIT_BAR : COMMIT_STRENGTH_BAR;
    // Metà stack o più conta già come giocarsi tutto.
    if (atStake < 0.5 || strength >= bar) {
      const action = commit();
      if (action) return action;
    }
  }

  /* ── Mano eccellente: si va all-in comunque ─────────────── */
  if (strength >= 0.8) {
    if (allInAction) return { type: ActionType.AllIn, playerId };
    const action = commit();
    if (action) return action;
  }

  /* ── Ripiego ─────────────────────────────────────────────── */
  if (foldAction) {
    return { type: ActionType.Fold, playerId };
  }
  if (checkAction) {
    return { type: ActionType.Check, playerId };
  }
  if (callAction) {
    return { type: ActionType.Call, playerId };
  }

  // Nessuna azione riconosciuta: si prende la prima legale.
  const fallback = available[0];
  if (!fallback) {
    throw new Error(`Nessuna azione disponibile per il bot ${playerId}.`);
  }
  return { type: fallback.type, playerId, amount: fallback.minAmount };
}

/**
 * Calcola l'importo di una puntata come frazione del piatto,
 * vincolato ai limiti dichiarati dal motore.
 */
function computeBetTarget(
  action: AvailableAction,
  potSize: number,
  sizing: number
): number {
  const min = action.minAmount ?? 0;
  const max = action.maxAmount ?? min;

  const desired = Math.round(potSize * sizing);
  // Il clamp garantisce che l'importo resti sempre legale.
  return Math.max(min, Math.min(max, Math.max(desired, min)));
}
