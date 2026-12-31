import { inSala, sostituibili, aggiungiBot, decidi, riservato, verificaBot } from './avversari.js';
import { BOT_THINK_MS } from '../game/bot-config.js';
import { autorizzato, gestisciInvito, pulisciInviti, verificaInviti, type Invito } from './inviti.js';
import { randomUUID, randomInt } from 'node:crypto';
import {
  startHand,
  applyAction,
  isHandComplete,
  getAvailableActions,
  currentPotTotal,
  ActionType,
  PlayerStatus,
  type HandState,
} from '../engine/index.js';
import { runOutForcedAllIn } from '../engine/hand-state.js';
import { loadHand, saveHand, type SavedHand } from '../game/mtt-engine.js';
import { showdownView } from '../game/showdown-view.js';
import { TOURNAMENT } from '../game/tournament-config.js';
import type { ActionLogEntry, TableView } from '../game/protocol.js';
import { verifica, catalogo, regole, intero, struttura, Avviso, campi } from './regole.js';
import type { Quadro, Regole, Richiesta, Sintesi } from './protocol.js';

type Posto = {
  tenuta?: Persona['tenuta'];
  bot?: true;
  id: string;
  nome: string;
  posto: number;
  stack: number;
  pronto: boolean;
  assente: number | null;
  uscita: boolean;
  riserva: boolean;
};
export type Persona = { id: string; nome: string; tenuta?: TableView['players'][number]['tenuta'] };
export type Stato = {
  id: string;
  codice: string;
  host: string;
  regole: Regole;
  posti: Posto[];
  coda?: Posto[];
  eliminati: string[];
  inviti?: Invito[];
  inizio: number | null;
  prossimo: number | null;
  scadenza: number | null;
  vincitore?: string;
  finalisti?: Pick<Posto, 'id' | 'nome' | 'posto' | 'stack' | 'tenuta'>[];
  mano: SavedHand | null;
  versione: number;
  revisione: number;
  bottone: number;
  log: ActionLogEntry[];
};
export type Movimento = { id: string; delta: number; motivo: 'ingresso' | 'rientro' | 'uscita' };
const alfabeto = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function nuovoCodice() {
  return Array.from({ length: 8 }, () => alfabeto[randomInt(alfabeto.length)]).join('');
}
export const durataPosto = 120_000;
const pausa = 6000;
// Il tempo per vedere la sala prima della prima mano di una tappa.
const accoglienza = 3500;
export function tavolo(
  io: Persona,
  r: Regole,
  codice: string,
  monete: boolean,
  livelli = false,
  automatici = false,
): Stato {
  return {
    id: randomUUID(),
    codice,
    host: io.id,
    regole: regole(r, monete, livelli, automatici),
    posti: [],
    eliminati: [],
    inizio: null,
    prossimo: null,
    scadenza: null,
    mano: null,
    versione: 0,
    revisione: 0,
    bottone: 0,
    log: [],
  };
}
function inGioco(s: Stato) {
  return s.mano !== null && s.mano.street !== 'complete';
}
function pronti(s: Stato) {
  return s.posti.filter(
    (p) =>
      p.stack > 0 &&
      !p.uscita &&
      p.pronto &&
      (p.assente === null || (s.inizio !== null && s.regole.modo !== 'ring')),
  );
}
function sufficienti(s: Stato) {
  const presenti = pronti(s);
  return presenti.length >= 2 && presenti.some((p) => !p.bot);
}
const attesa = (s: Stato) => (s.regole.modo === 'ring' ? pausa : TOURNAMENT.betweenHandsMs);
export function sintesi(s: Stato, ora: number): Sintesi {
  const tempo = s.inizio === null ? 0 : ora - s.inizio;
  const { smallBlind: sb, bigBlind: bb } = inGioco(s)
    ? s.mano!.config.blinds
    : struttura(s.regole, tempo).blinds;
  return {
    id: s.id,
    regole: s.regole,
    stato: s.vincitore
      ? 'fine'
      : s.inizio !== null
        ? 'partita'
        : s.posti.length > 1
          ? 'attesa'
          : 'preparazione',
    presenti: s.posti.length,
    ...(s.regole.bot && { persone: inSala(s).filter((p) => !p.bot).length }),
    ...(s.regole.bot && { cpuDisponibili: sostituibili(s).length }),
    pronti: pronti(s).length,
    sb,
    bb,
    livello:
      s.regole.modo === 'ring'
        ? s.regole.livello
        : TOURNAMENT.blinds.indexOf(bb as (typeof TOURNAMENT.blinds)[number]) + 1,
  };
}
export function quadro(s: Stato, io: string, ora: number): Quadro {
  verifica(!riservato(io));
  const attesa = s.coda?.find(p => p.id === io);
  const spettatore = !attesa && !s.posti.some((p) => p.id === io);
  verifica(!spettatore || !s.regole.privata, 'Tavolo riservato.');
  const h = s.mano && loadHand(s.mano);
  const completo = h ? isHandComplete(h) : false;
  const esito = showdownView(h);
  const scoperti = new Set(esito.showdown.map((p) => p.playerId));
  const agisci = !spettatore && !completo && h?.toActPlayerId === io;
  const posti = s.posti.map(({ assente, ...p }) => ({ ...p, connesso: assente === null }));
  const mano: TableView | null = h && {
    ...esito,
    tableId: s.id,
    format: s.regole.modo !== 'ring' ? 'tournament' : s.regole.variante === 'omaha' ? 'omaha' : 'cash',
    handId: h.handId,
    street: h.street,
    communityCards: h.communityCards,
    pot: currentPotTotal(h),
    currentBet: h.currentBet,
    toActPlayerId: h.toActPlayerId,
    yourPlayerId: io,
    availableActions: agisci ? getAvailableActions(h) : [],
    isYourTurn: agisci,
    isHandComplete: completo,
    canStartNextHand: false,
    isBusted: false,
    turnMillisLeft: s.scadenza === null ? null : Math.max(0, s.scadenza - ora),
    payouts: completo ? h.payouts : [],
    blinds: h.config.blinds,
    log: s.log,
    // L'ultima mano rimane leggibile anche dopo l'uscita del vincitore.
    // L'occupazione reale e i conteggi restano sempre su s.posti.
    players: (s.vincitore && completo && s.finalisti ? s.finalisti : posti).map((p) => {
      const a = h.players.find((v) => v.playerId === p.id);
      return {
        playerId: p.id,
        name: p.nome,
        ...(p.tenuta && { tenuta: p.tenuta }),
        seat: p.posto,
        stack: completo ? p.stack : (a?.stack ?? p.stack),
        committedThisStreet: a?.committedThisStreet ?? 0,
        status: a?.status ?? PlayerStatus.SittingOut,
        isDealer: p.posto === h.dealerSeat,
        isBot: riservato(p.id),
        holeCards: io === p.id || scoperti.has(p.id) ? (a?.holeCards ?? []) : null,
        holeCardCount: a?.holeCards.length ?? 0,
      };
    }),
  };
  return {
    ...sintesi(s, ora),
    spettatore,
    ...(attesa && { subentro: { posto: attesa.posto, stack: attesa.stack, pronto: attesa.pronto } }),
    ...(spettatore ? {} : { io, revisione: s.revisione }),
    ...(!spettatore && (!s.regole.soloInvitati || io === s.host) ? { codice: s.codice } : {}),
    ...(!spettatore && s.regole.soloInvitati && io === s.host
      ? {
          inviti: (s.inviti ?? [])
            .filter((i) => i.scade > ora)
            .map(({ per, riferimento }) => ({ per, riferimento })),
        }
      : {}),
    host: s.host,
    posti,
    versione: s.versione,
    mano,
    vincitore: s.vincitore,
    partenza: s.prossimo === null ? undefined : Math.max(0, s.prossimo - ora),
  };
}
export function totale(s: Stato) {
  return inSala(s).reduce((n, p) => n + p.stack, 0);
}
export function controlla(s: Stato, prima: number, movimenti: Movimento[]) {
  verificaInviti(s);
  verificaBot(s);
  if (s.coda) {
    const {privata, viaggio, modo, valuta, bot, minimo, massimo} = s.regole;
    verifica((privata || viaggio) && modo === 'ring' && valuta === 'fiches' && bot && inGioco(s));
    verifica(new Set(inSala(s).map(p=>p.id)).size === inSala(s).length);
    verifica(new Set(s.coda.map(p=>p.posto)).size === s.coda.length);
    for(const c of s.coda) verifica(!c.uscita && !c.bot && !riservato(c.id) &&
      intero(c.stack,minimo,massimo) && s.posti.some(p=>p.posto===c.posto && p.bot));
  }
  const seduti = new Set(s.posti.map((p) => p.id));
  verifica(
    seduti.size === s.posti.length &&
      s.posti.length <= s.regole.posti &&
      (!s.posti.length || seduti.has(s.host)),
  );
  verifica(new Set(s.posti.map((p) => p.posto)).size === s.posti.length);
  for (const p of s.posti)
    verifica(intero(p.posto, 0, s.regole.posti - 1) && intero(p.stack, 0, Number.MAX_SAFE_INTEGER));
  verifica(
    totale(s) + movimenti.reduce((n, p) => n + p.delta, 0) === prima,
    'Il tavolo non è in equilibrio.',
  );
  if (s.mano && inGioco(s)) {
    for (const a of s.mano.players)
      verifica(
        a.stack >= 0 && a.stack + a.committedTotal === s.posti.find((p) => p.id === a.playerId)?.stack,
      );
  }
}
function registrazione(s: Stato, h: HandState, ora: number) {
  s.mano = saveHand(h);
  s.versione++;
  s.prossimo = null;
  if (!isHandComplete(h)) {
    verifica(!!h.toActPlayerId);
    s.scadenza = ora + (riservato(h.toActPlayerId) ? BOT_THINK_MS : s.regole.secondi * 1000);
    return;
  }
  s.scadenza = null;
  for (const a of h.players) s.posti.find((p) => p.id === a.playerId)!.stack = a.stack;
  s.bottone = (h.dealerSeat + 1) % s.regole.posti;
  const attivi = s.posti.filter((p) => p.stack > 0);
  if (s.regole.modo !== 'ring' && attivi.length === 1) {
    s.vincitore = attivi[0]!.id;
    s.finalisti = s.posti
      .filter((p) => h.players.some((a) => a.playerId === p.id))
      .map(({ id, nome, posto, stack, tenuta }) => ({ id, nome, posto, stack, ...(tenuta && {tenuta}) }));
  }
  if (!s.vincitore) s.prossimo = ora + attesa(s);
}
function distribuisci(s: Stato, ora: number) {
  const p = pronti(s).sort((a, b) => a.posto - b.posto);
  verifica(
    p.length >= 2 && p.some((a) => !a.bot) && !inGioco(s) && !s.vincitore,
    'Servono due giocatori pronti.',
  );
  const dealer = (p.find((x) => x.posto >= s.bottone) ?? p[0]!).posto;
  s.inizio ??= ora;
  const h = startHand(
    randomUUID(),
    struttura(s.regole, ora - s.inizio),
    p.map((v) => ({ playerId: v.id, seat: v.posto, stack: v.stack })),
    dealer,
  );
  s.log = [];
  registrazione(s, runOutForcedAllIn(h), ora);
}
function gioca(s: Stato, io: Posto, tipo: ActionType, ora: number, importo?: number) {
  const mano = loadHand(s.mano!);
  const a = getAvailableActions(mano).find((x) => x.type === tipo);
  verifica(a && mano.toActPlayerId === io.id, 'Azione non disponibile.');
  if (tipo === ActionType.Raise || tipo === ActionType.Bet)
    verifica(intero(importo, a.minAmount!, a.maxAmount!), 'Controlla l’importo della puntata.');
  else importo = undefined;
  const next = applyAction(mano, { playerId: io.id, type: tipo, amount: importo });
  const parole: Record<ActionType, string> = {
    fold: 'passa',
    check: 'bussa',
    call: 'chiama',
    bet: 'punta',
    raise: 'rilancia a',
    'all-in': 'va all-in',
  };
  s.log.push({
    id: s.versione,
    playerId: io.id,
    street: mano.street,
    text: io.nome + ' ' + parole[tipo] + (importo ? ' ' + importo : ''),
  });
  if (s.log.length > 48) s.log.shift();
  registrazione(s, next, ora);
}
function libera(s: Stato, movimenti: Movimento[], ora: number) {
  // La CPU termina la propria mano. Solo dopo l'assegnazione dei piatti
  // ritiriamo il suo stack, senza mai trasferirlo alla persona che entra.
  if (s.coda) {
    for (const nuovo of [...s.coda]) {
      if (nuovo.uscita || (nuovo.assente !== null && ora - nuovo.assente >= durataPosto)) {
        movimenti.push({id:nuovo.id, delta:nuovo.stack, motivo:'uscita'});
      } else {
        if (inGioco(s)) continue;
        const i=s.posti.findIndex(p=>p.posto===nuovo.posto && p.bot);
        const cpu=s.posti[i];
        verifica(cpu?.bot);
        movimenti.push({id:cpu.id,delta:cpu.stack,motivo:'uscita'});
        s.posti[i]=nuovo;
      }
      s.coda.splice(s.coda.indexOf(nuovo),1);
    }
    if (!s.coda.length) delete s.coda;
  }
  if (inGioco(s)) return;
  for (const p of s.posti) {
    if (
      p.assente !== null &&
      ora - p.assente >= durataPosto &&
      (s.regole.modo === 'ring' || s.inizio === null || s.vincitore)
    )
      p.uscita = true;
  }
  if (!s.posti.some((p) => !p.bot && !p.uscita)) {
    for (const p of s.posti) p.uscita = true;
  }
  for (const p of s.posti.filter((p) => p.uscita)) {
    if (!p.bot && !s.regole.rientro && p.stack === 0) s.eliminati.push(p.id);
    movimenti.push({ id: p.id, delta: p.stack, motivo: 'uscita' });
    s.posti.splice(s.posti.indexOf(p), 1);
  }
  // Nessun potere economico passa al nuovo referente.
  if (s.posti.length && !s.posti.some((p) => p.id === s.host)) {
    delete s.inviti;
    const persone = s.posti.filter((p) => !p.bot);
    s.host = (persone.find((p) => p.assente === null) ?? persone[0]!).id;
  }
  if (s.regole.viaggio && s.inizio === null && sufficienti(s) && !s.prossimo) s.prossimo = ora + accoglienza;
  if (s.regole.modo === 'ring' && s.inizio !== null && sufficienti(s) && !s.prossimo)
    s.prossimo = ora + attesa(s);
  if (s.posti.length === 0) s.prossimo = null;
}
export function presente(s: Stato, id: string, connesso: boolean, ora: number) {
  const p = inSala(s).find((p) => p.id === id);
  if (!p || p.bot) return;
  if (connesso) p.assente = null;
  else {
    p.assente ??= ora;
    if (s.inizio === null && !s.regole.viaggio) p.pronto = false;
  }
  if (
    connesso &&
    s.regole.modo === 'ring' &&
    s.inizio !== null &&
    !inGioco(s) &&
    !s.prossimo &&
    sufficienti(s)
  )
    s.prossimo = ora + attesa(s);
}
export function scaduto(s: Stato, ora: number) {
  if (s.inviti?.some((i) => i.scade <= ora)) return true;
  if (s.coda?.some(c=>c.assente !== null && ora - c.assente >= durataPosto)) return true;
  if ((s.scadenza !== null && ora >= s.scadenza) || (s.prossimo !== null && ora >= s.prossimo)) return true;
  return (
    !inGioco(s) &&
    (s.regole.modo === 'ring' || s.inizio === null || s.vincitore) &&
    s.posti.some((p) => p.assente !== null && ora - p.assente >= durataPosto)
  );
}
export function transizione(s: Stato, io: Persona | null, q: Richiesta | null, ora: number) {
  const prima = totale(s);
  const r = s.regole;
  const movimenti: Movimento[] = [];
  if (q === null) {
    if (s.scadenza !== null && ora >= s.scadenza) {
      const h = loadHand(s.mano!);
      const p = s.posti.find((v) => v.id === h.toActPlayerId)!;
      if (p.bot) {
        const azione = decidi(h);
        gioca(s, p, azione.type, ora, azione.amount);
      } else {
        const automatico = getAvailableActions(h).some((a) => a.type === ActionType.Check)
          ? ActionType.Check
          : ActionType.Fold;
        gioca(s, p, automatico, ora);
      }
    } else if (s.prossimo !== null && ora >= s.prossimo) {
      s.prossimo = null;
      // Mantieni visibili fino alla fine dello showdown anche i posti eliminati.
      // Nessuna ricarica implicita. Il posto torna libero per un invitato.
      for (const p of s.posti.filter((v) => v.bot && v.stack === 0)) {
        s.posti.splice(s.posti.indexOf(p), 1);
        movimenti.push({ id: p.id, delta: 0, motivo: 'uscita' });
      }
      // Solo nelle tappe, le sedie rimaste vuote tornano all'IA con uno
      // stack di prova proprio e registrato. Le persone hanno la precedenza.
      if (r.viaggio && s.posti.some((p) => !p.bot && !p.uscita && p.assente === null))
        aggiungiBot(s, r.minimo, movimenti);
      if (sufficienti(s)) distribuisci(s, ora);
    }
  } else if (io) {
    verifica(!riservato(io.id));
    const p = inSala(s).find((p) => p.id === io.id);
    if (q.tipo === 'crea' || q.tipo === 'siedi') {
      if (q.tipo === 'crea') campi(q, 'tipo richiesta regole importo');
      else campi(q, 'tipo richiesta id codice importo');
      verifica(
        q.tipo === 'crea' ? !s.posti.length : !r.privata || q.codice === s.codice,
        'Codice non valido.',
      );
      verifica(
        !p && (s.posti.length < r.posti || sostituibili(s).length > 0) && !s.vincitore && (r.modo === 'ring' || s.inizio === null),
        'Tavolo chiuso o completo.',
      );
      verifica(q.tipo === 'crea' || autorizzato(s, io.id, ora), 'Invito personale assente o scaduto.');
      verifica(!s.eliminati.includes(io.id), 'Questo tavolo non consente il riacquisto.');
      verifica(intero(q.importo, r.minimo, r.massimo), 'Scegli un ingresso consentito.');
      const libero = Array.from({ length: r.posti }, (_, i) => i).find(
        (i) => !s.posti.some((x) => x.posto === i),
      );
      const posto = libero ?? sostituibili(s).at(-1)?.posto;
      verifica(posto !== undefined);
      const destinazione = libero === undefined ? (s.coda ??= []) : s.posti;
      destinazione.push({
        id: io.id,
        nome: io.nome,
        ...(io.tenuta && { tenuta: io.tenuta }),
        posto,
        stack: q.importo,
        // Confermare il buy-in di una tappa equivale a sedersi pronti.
        pronto: !!r.viaggio,
        assente: null,
        uscita: false,
        riserva: r.banca,
      });
      movimenti.push({ id: io.id, delta: -q.importo, motivo: 'ingresso' });
      if (q.tipo === 'crea' && r.bot) aggiungiBot(s, q.importo, movimenti);
    } else {
      verifica(p && (!p.uscita || q.tipo === 'azione' || q.tipo === 'tempo'), 'Non hai un posto attivo.');
      if (s.coda?.includes(p)) verifica(q.tipo === 'esci' || q.tipo === 'pronto', 'Attendi la prossima mano.');
      switch (q.tipo) {
        case 'autorizza':
        case 'revoca':
          gestisciInvito(s, io.id, q, ora);
          break;
        case 'pronto':
          campi(q, 'tipo richiesta id');
          p.pronto = true;
          if (r.modo === 'sng' && s.inizio === null && pronti(s).length === r.posti) distribuisci(s, ora);
          break;
        case 'inizia':
          campi(q, 'tipo richiesta id');
          verifica(s.inizio === null && io.id === s.host && r.modo !== 'sng', 'Avvio riservato all’host.');
          verifica(s.posti.length === pronti(s).length, 'Attendi la conferma di tutti.');
          distribuisci(s, ora);
          break;
        case 'esci':
          campi(q, 'tipo richiesta id');
          verifica(
            r.modo === 'ring' || s.inizio === null || s.vincitore || p.stack === 0,
            'Torneo in corso. Il tuo posto resta riservato.',
          );
          p.uscita = true;
          break;
        case 'ricarica':
          campi(q, 'tipo richiesta id importo');
          verifica(
            r.rientro &&
              r.modo === 'ring' &&
              !inGioco(s) &&
              p.stack === 0 &&
              intero(q.importo, r.minimo, r.massimo),
            'Rientro non disponibile.',
          );
          p.stack = q.importo;
          p.pronto = !!r.viaggio;
          movimenti.push({ id: p.id, delta: -q.importo, motivo: 'rientro' });
          break;
        case 'tempo':
        case 'azione':
          verifica(
            s.mano &&
              s.scadenza !== null &&
              ora < s.scadenza &&
              s.mano.toActPlayerId === p.id &&
              q.mano === s.mano.handId &&
              q.versione === s.versione,
            'Il turno è cambiato.',
          );
          if (q.tipo === 'tempo') {
            campi(q, 'tipo richiesta id mano versione');
            verifica(p.riserva, 'Time Bank già usato.');
            p.riserva = false;
            s.scadenza += catalogo(false).riserva * 1000;
            s.versione++;
          } else {
            campi(q, 'tipo richiesta id mano versione azione importo');
            gioca(s, p, q.azione, ora, q.importo);
          }
          break;
        default:
          throw new Avviso('Comando non previsto.');
      }
    }
  }
  libera(s, movimenti, ora);
  pulisciInviti(s, ora);
  controlla(s, prima, movimenti);
  return movimenti;
}
