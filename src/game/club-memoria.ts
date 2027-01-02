/**
 * Poker Zeta — Contabilità dei tavoli Amici senza registro attivo
 *
 * Con CLUB_PHASE3_ENABLED spento i conti restano in memoria, con le
 * stesse regole del registro: versione, richieste uniche, conservazione
 * delle fiches, configurazione immutabile. Non c'è nessun ripiego sul
 * portafoglio: del tavolo si registrano solo codice e chiusura.
 */
import { assertClubConservation, type ClubCheckpoint, type ClubOperation } from './club-ledger.js';
import { ClubStoreError, clubStore } from '../wallet/club-session.js';
import { closePrivateTable, openPrivateTable } from '../wallet/table-session.js';
import { ErroreAmici } from './amici.js';

/** Dipendenze esterne, sostituibili nelle prove. */
export const reteMemoria = {
  authorize: (userId: string, clubId: string, manager = false) => clubStore.authorize(userId, clubId, manager),
  apri: openPrivateTable,
  chiudi: closePrivateTable,
};

const stati = new Map<string, ClubCheckpoint>();
const ricevute = new Map<string, Map<string, { testo: string; version: number }>>();
const configurazione = (s: ClubCheckpoint) => JSON.stringify([s.requestId, s.clubId, s.hostId, s.tableName,
  s.maxSeats, s.rakePercent, s.smallBlind, s.bigBlind, s.regole]);
// L'ordine delle chiavi non deve distinguere due richieste uguali.
const firma = (o: ClubOperation) => JSON.stringify(Object.entries(o).filter(([, v]) => v !== undefined).sort());

export const clubMemoria: typeof clubStore = {
  authorize: (userId, clubId, manager = false) => reteMemoria.authorize(userId, clubId, manager),
  recover: async () => [],
  async create(state, requestId) {
    const gia = [...stati.values()].find(s => s.hostId === state.hostId && s.requestId === requestId);
    if (gia) {
      if (configurazione(gia) !== configurazione(state)) throw new ErroreAmici('RICHIESTA_RIUSATA');
      return structuredClone(gia);
    }
    if (!await reteMemoria.authorize(state.hostId, state.clubId, true)) throw new ErroreAmici('GESTORE_RICHIESTO');
    const membri = await Promise.all(Object.keys(state.allocations).map(id => reteMemoria.authorize(id, state.clubId)));
    if (membri.some(x => !x)) throw new ErroreAmici('CLUB_NON_AUTORIZZATO');
    assertClubConservation(state);
    const code = await reteMemoria.apri(state.hostId, 1, state.allocations[state.hostId]!, state.maxSeats,
      requestId, state.clubId, state.tableName);
    const allocations = { ...state.allocations };
    delete allocations[state.hostId];
    const salvato = structuredClone({ ...state, code, version: 0, allocations });
    stati.set(code, salvato);
    ricevute.set(code, new Map());
    return structuredClone(salvato);
  },
  async receipt(code, operation) {
    const r = ricevute.get(code)?.get(operation.id);
    if (r && r.testo !== firma(operation)) throw new ErroreAmici('RICHIESTA_RIUSATA');
    return !!r;
  },
  async commit(state, operation) {
    const prima = stati.get(state.code), registro = ricevute.get(state.code);
    if (!prima || !registro) throw new ClubStoreError('Tavolo non trovato', 404);
    const r = registro.get(operation.id);
    if (r) {
      if (r.testo !== firma(operation)) throw new ClubStoreError('Richiesta riutilizzata', 409);
      return r.version;
    }
    if (prima.version !== state.version || prima.closed) throw new ClubStoreError('Versione contabile obsoleta', 409);
    if (configurazione(prima) !== configurazione(state)) throw new ClubStoreError('Configurazione immutabile', 409);
    if (state.rakeUnits < prima.rakeUnits) throw new ClubStoreError('Rake non monotona', 409);
    assertClubConservation(state);
    const version = prima.version + 1;
    stati.set(state.code, structuredClone({ ...state, version }));
    registro.set(operation.id, { testo: firma(operation), version });
    if (state.closed) {
      stati.delete(state.code);
      ricevute.delete(state.code);
      void reteMemoria.chiudi(state.code);
    }
    return version;
  },
};
