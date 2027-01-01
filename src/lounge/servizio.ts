import { BOT_THINK_MS } from '../game/bot-config.js';
import { riservato, inSala, sostituibili } from './avversari.js';
import { esitoArena, messaggioArena, type Diritti } from '../journey/accesso.js';
import { createHash, randomUUID } from 'node:crypto';
import { arrivi, pubbliche, registriVolatili, type Registro, type Riga } from './circuito.js';
import { autorizzato } from './inviti.js';
import { SeatGate } from '../game/seat-gate.js';
import { banchi, catalogo, numeri, regole, salaViaggio, verifica, Avviso, campi } from './regole.js';
import {
  type Movimento,
  type Persona,
  type Stato,
  nuovoCodice,
  presente,
  quadro,
  scaduto,
  sintesi,
  tavolo,
  transizione,
  controlla,
  totale,
} from './partita.js';
import type { Board, MioPosto, Postazione, Regole, Richiesta, Sonda, Riscontro } from './protocol.js';

/** La persistenza non si affida a importi o identità provenienti dal browser. */
export type Scrittura = {
  operazione: string;
  autore: string | null;
  impronta: string;
  stato: Stato;
  movimenti: Movimento[];
  arrivi?: Riga[];
};
export type RicevutaSalvata = Esito & { operazione: string };
export interface Archivio {
  monete: boolean;
  risultati?: Registro;
  apri(): Promise<Stato[]>;
  conferme?(): RicevutaSalvata[];
  chiudi?(): void;
  disponibile?(): boolean;
  // Ripetere la stessa scrittura è sicuro, anche dopo un timeout di rete.
  salva(v: Scrittura): Promise<void>;
}
export function memoria(): Archivio {
  const registro = registriVolatili();
  return {
    risultati: registro.archivio,
    monete: false,
    async apri() {
      return [];
    },
    async salva(v) {
      if (v.arrivi) registro.scrivi(v.arrivi);
    },
  };
}
const chiave = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const codiceValido = (x: unknown): x is string =>
  typeof x === 'string' && /^[A-HJ-NP-Z2-9]{8}$/.test(x);
export type Cerca = { id?: string; codice?: string };
type Esito = { autore: string | null; impronta: string; id: string };
type Opzioni = {
  dorso?: (id: string) => Promise<string | null> | string | null;
  modello?: (id: string) => string;
  visiera?: (id: string, modello: string) => Promise<boolean>;
  archivio?: Archivio;
  contemporanee?: number;
  viaggio?: boolean;
  automatici?: boolean;
  ora?: () => number;
  ingresso?: (id: string, job: () => Promise<string>) => Promise<string>;
};
export class Lounge {
  private posti = new SeatGate();
  private banchi = new Map<string, Stato>();
  private contemporanee: number;
  private code = new Map<Postazione, Promise<unknown>>();
  private ricevute = new Map<string, Esito>();
  private codiciInScrittura = new Set<string>();
  private sospese = new Map<Postazione, Scrittura>();
  private connessioni = new Set<string>();
  private osservatori = new Set<(partita: string) => void>();
  private inPausa = false;
  readonly archivio: Archivio;
  readonly ora: () => number;
  constructor(private opzioni: Opzioni = {}) {
    this.archivio = opzioni.archivio ?? memoria();
    this.ora = opzioni.ora ?? Date.now;
    verifica(!opzioni.automatici || !this.archivio.monete, 'Allenamento bot incompatibile con i saldi.');
    verifica(!opzioni.viaggio || !this.archivio.monete, 'Il test Journey richiede fiches di allenamento.');
    this.contemporanee = opzioni.contemporanee ?? 1;
    verifica(
      Number.isInteger(this.contemporanee) &&
        this.contemporanee >= 1 &&
        this.contemporanee <= 8 &&
        (this.contemporanee === 1 || !this.archivio.monete),
      'Numero di partite non consentito.',
    );
  }
  pronta() {
    return !this.inPausa && (this.archivio.disponibile?.() ?? true);
  }
  async avvia() {
    const salvati = await this.archivio.apri();
    try {
      this.ripristina(salvati);
      for (const { operazione, ...esito } of this.archivio.conferme?.() ?? [])
        this.ricevute.set(operazione, esito);
    } catch (e) {
      this.banchi.clear();
      this.ricevute.clear();
      this.archivio.chiudi?.();
      throw e;
    }
  }
  private ripristina(salvati: Stato[]) {
    const ora = this.ora();
    for (const s of salvati) {
      // Le scelte già ammesse restano valide per la durata di quella partita
      // anche se il banco riapre senza la sperimentazione per i nuovi tavoli.
      regole(s.regole, this.archivio.monete, !this.archivio.monete, !this.archivio.monete);
      controlla(s, totale(s), []);
      verifica(
        chiave.test(s.id) &&
          codiceValido(s.codice) &&
          !this.perId(s.id) &&
          ![...this.banchi.values()].some((t) => t.codice === s.codice),
      );
      verifica(
        this.libero(s.regole),
        'Prima di ridurre il limite, chiudere le altre partite in corso.',
      );
      verifica(s.posti.length && inSala(s).every((p) => !this.ha(p.id)));
      for (const p of inSala(s)) presente(s, p.id, false, ora);
      // Ripresa con la stessa mano, bottone, carte e stack. Concedi tempo
      // per rientrare, senza consumare la riserva durante il riavvio.
      if (s.scadenza !== null)
        s.scadenza = riservato(s.mano?.toActPlayerId)
          ? ora + BOT_THINK_MS
          : Math.max(s.scadenza, ora + s.regole.secondi * 1000);
      if (s.prossimo !== null) s.prossimo = Math.max(s.prossimo, ora + 6000);
      this.banchi.set(s.id, s);
    }
  }
  ascolta(fn: (partita: string) => void) {
    this.osservatori.add(fn);
    return () => this.osservatori.delete(fn);
  }
  private comunica(partita: string) {
    for (const fn of this.osservatori) fn(partita);
  }
  private perId(id: string) {
    return this.banchi.get(id);
  }
  private mio(io: string) {
    return [...this.banchi.values()].find((s) => inSala(s).some((p) => p.id === io));
  }
  ha(io: string) {
    return !!this.mio(io) || [...this.sospese.values()].some((q) => inSala(q.stato).some((p) => p.id === io));
  }
  private gruppi(n: Postazione) {
    return [...this.banchi.values()].filter((s) => s.regole.numero === n);
  }
  /** Le tappe hanno una capienza propria e non consumano i posti della Lounge. */
  private libero(r: Regole) {
    return (
      this.gruppi(r.numero).filter((s) => !!s.regole.viaggio === !!r.viaggio).length <
      (r.viaggio ? salaViaggio.massimo : this.contemporanee)
    );
  }
  /** La sala già aperta per la stessa tappa, variante e bui, se ha ancora una sedia. */
  private tappaAperta(r: Regole) {
    return this.gruppi(r.numero)
      .filter(
        (s) =>
          s.regole.viaggio &&
          s.regole.arena === r.arena &&
          s.regole.livello === r.livello &&
          (s.posti.length < s.regole.posti || sostituibili(s).length > 0),
      )
      .sort((a, b) => sintesi(b, 0).persone! - sintesi(a, 0).persone!)[0];
  }
  partita(io: string) {
    return this.mio(io)?.id ?? '';
  }
  /** Proiezioni per le sole persone già sedute. Evita di leggere le mani al passaggio nella rubrica. */
  promemoria(partita: string) {
    const elenco = new Map<string, MioPosto>();
    const s = this.perId(partita);
    if (!s) return elenco;
    const { stato, presenti } = sintesi(s, this.ora());
    const { numero, nome, arena, privata, modo, variante, posti } = s.regole;
    for (const p of inSala(s)) {
      if (p.bot) continue;
      elenco.set(p.id, {
        numero,
        nome,
        arena,
        privata,
        modo,
        variante,
        posti,
        stato,
        presenti,
        ospito: s.host === p.id,
        collegato: p.assente === null,
        inUscita: p.uscita,
      });
    }
    return elenco;
  }
  gare() {
    verifica(this.archivio.risultati && !this.archivio.monete);
    return pubbliche(this.banchi.values(), this.ora());
  }
  circuito(io: string) {
    const elenco = this.archivio.risultati;
    verifica(elenco && !this.archivio.monete);
    return { gare: this.gare(), personali: elenco.recenti(io, this.ora()) };
  }
  elenco(io: string): Board {
    return {
      catalogo: {
        ...catalogo(this.archivio.monete, this.opzioni.viaggio, this.opzioni.automatici),
        ...(this.archivio.risultati && !this.archivio.monete
          ? { circuito: this.archivio.risultati.memoria }
          : {}),
      },
      tavoli: (this.archivio.monete ? numeri.slice(0,4) : numeri).map((numero) => {
        const gruppi = this.gruppi(numero).filter((s) => !s.regole.viaggio);
        if (!gruppi.length) return { numero };
        const proprio = gruppi.find((s) => inSala(s).some((p) => p.id === io));
        const pubbliche = gruppi.filter((s) => !s.regole.privata && s !== proprio);
        const nuova = gruppi.length < this.contemporanee;
        const ora = this.ora();
        const apribile = (s: Stato) =>
          !s.vincitore && s.posti.length < s.regole.posti && (s.inizio === null || s.regole.modo === 'ring');
        const primaria = proprio ?? pubbliche.find(apribile) ?? pubbliche[0];
        if (!primaria) return nuova ? { numero } : { numero, riservata: true };
        const altre = pubbliche.filter((s) => s !== primaria).map((s) => sintesi(s, ora));
        return {
          numero,
          sala: sintesi(primaria, ora),
          mio: !!proprio,
          ...(nuova && !proprio ? { nuova: true } : {}),
          ...(altre.length ? { altre } : {}),
        };
      }),
      ...(this.archivio.monete
        ? {}
        : {
            viaggio: [...this.banchi.values()]
              .filter((s) => s.regole.viaggio)
              .map((s) => sintesi(s, this.ora())),
          }),
    };
  }
  // Solo per una connessione che ha già verificato il codice e il permesso.
  invitiRicevuti(io:string) {
    const ora=this.ora();
    return [...this.banchi.values()].flatMap(s=>{
      const i=s.inviti?.find(v=>v.per===io&&v.scade>ora);
      return i && autorizzato(s,io,ora) ? [{codice:s.codice,scade:i.scade,nome:s.regole.nome,arena:s.regole.arena}] : [];
    });
  }
  accesso(io: string, id: string) {
    const s = this.perId(id),
      ora = this.ora();
    return s?.regole.soloInvitati && autorizzato(s, io, ora) ? sintesi(s, ora) : null;
  }
  dettaglio(io: string, q: Cerca) {
    campi(q, 'codice id');
    verifica(
      (codiceValido(q.codice) && q.id === undefined) ||
        (q.codice === undefined && typeof q.id === 'string' && chiave.test(q.id)),
      'Controlla il codice.',
    );
    const s = [...this.banchi.values()].find(
      (s) =>
        s.codice === q.codice || (s.id === q.id && (!s.regole.privata || inSala(s).some((p) => p.id === io))),
    );
    const tempo = this.ora();
    verifica(s && autorizzato(s, io, tempo), 'Tavolo non disponibile.');
    return sintesi(s, tempo);
  }
  vista(io: string, osserva?: string) {
    const s = this.mio(io) ?? (osserva && this.perId(osserva));
    return s ? quadro(s, io, this.ora()) : null;
  }
  // Sola lettura anche se un salvataggio è ancora in corso. L'assenza di
  // ricevuta non prova il rifiuto della mossa e non ne consente la replica.
  riscontro(io: string, q: Sonda): Riscontro {
    campi(q, 'revisione operazione');
    verifica(q.revisione === null || (Number.isSafeInteger(q.revisione) && q.revisione >= 0));
    verifica(q.operazione === undefined || (typeof q.operazione === 'string' && chiave.test(q.operazione)));
    const scrittura = q.operazione ? this.ricevute.get(q.operazione) : undefined;
    return {
      ricevuta: scrittura?.autore === io ? scrittura.id : null,
      aggiornato: (this.mio(io)?.revisione ?? null) !== q.revisione,
    };
  }
  private fila<T>(n: Postazione, job: () => Promise<T>): Promise<T> {
    const p = (this.code.get(n) ?? Promise.resolve()).then(job, job);
    this.code.set(n, p);
    const rimuovi = () => {
      if (this.code.get(n) === p) this.code.delete(n);
    };
    void p.then(rimuovi, rimuovi);
    return p;
  }
  presenza(io: string, attivo: boolean) {
    verifica(!riservato(io));
    if (attivo) this.connessioni.add(io);
    else this.connessioni.delete(io);
    const s = this.mio(io);
    if (!s) return;
    presente(s, io, attivo, this.ora());
    this.comunica(s.id);
  }
  private async salva(v: Scrittura) {
    const n = v.stato.regole.numero;
    if (this.archivio.risultati && !this.archivio.monete && !v.arrivi)
      v.arrivi = arrivi(this.perId(v.stato.id), v.stato, this.ora());
    this.codiciInScrittura.add(v.stato.codice);
    try {
      const leggi = this.opzioni.dorso;
      const s = v.stato;
      // In attesa il look segue subito il guardaroba, anche se il collegamento era già aperto.
      if (leggi && !this.sospese.has(n) && (!s.mano || this.perId(s.id)?.mano?.handId !== s.mano.handId)) {
        // La scelta pubblica proviene dall'archivio. Una sola istantanea per mano,
        // anche quando il primo salvataggio va riconciliato dopo una risposta persa.
        await Promise.all(s.posti.filter(p => !p.bot).map(async p => {
          try {
            const id = await leggi(p.id);
            if (id !== null && !['neon-core','royal-gold','black-diamond','cosmic-vault','zeta-eclipse','championship'].includes(id)) return;
            const modello = this.opzioni.modello?.(p.id) ?? p.tenuta?.modello ?? 'ocicc';
            const visiera = await this.opzioni.visiera?.(p.id, modello);
            p.tenuta = { modello, dorso: id, ...(visiera && { visiera }) };
          } catch { /* assenza temporanea: conserva la scelta già convalidata */ }
        }));
      }
      await this.archivio.salva(v);
    } catch (e) {
      // Un errore applicativo esplicito equivale a rollback. Una risposta persa
      // invece blocca solo questo banco e viene risolta dallo scheduler.
      if (e instanceof Avviso) {
        this.sospese.delete(n);
        throw e;
      }
      this.sospese.set(n, v);
      throw new Avviso('Conferma del tavolo in corso. Attendi prima di riprovare.');
    } finally {
      this.codiciInScrittura.delete(v.stato.codice);
    }
    this.sospese.delete(n);
    const s = v.stato;
    for (const p of inSala(s)) presente(s, p.id, this.connessioni.has(p.id), this.ora());
    if (s.posti.length) this.banchi.set(s.id, s);
    else this.banchi.delete(s.id);
    this.ricevute.set(v.operazione, { impronta: v.impronta, autore: v.autore, id: s.id });
    if (this.ricevute.size > 4096) this.ricevute.delete(this.ricevute.keys().next().value!);
    this.comunica(s.id);
    return s.id;
  }
  private codice() {
    let c: string;
    do {
      c = nuovoCodice();
    } while (
      this.codiciInScrittura.has(c) ||
      [...this.sospese.values()].some((v) => v.stato.codice === c) ||
      [...this.banchi.values()].some((s) => s.codice === c)
    );
    return c;
  }
  async invia(
    io: Persona,
    q: Richiesta,
    attivo = () => true,
    diritti?: () => Promise<Diritti | null>,
  ): Promise<string> {
    verifica(!riservato(io.id));
    verifica(
      !this.inPausa &&
        q &&
        typeof q === 'object' &&
        typeof q.richiesta === 'string' &&
        chiave.test(q.richiesta),
      'Richiesta non valida.',
    );
    verifica(this.pronta(), 'La Lounge è in pausa.');
    const dati = JSON.stringify(q);
    verifica(dati.length < 1536);
    const impronta = createHash('sha256').update(dati).digest('hex');
    const ricevuta = () => {
      const v = this.ricevute.get(q.richiesta);
      if (!v) return;
      verifica(v.autore === io.id && v.impronta === impronta, 'Operazione già usata.');
      return v.id;
    };
    const vecchia = ricevuta();
    if (vecchia) return vecchia;
    const nuovo = q.tipo === 'crea';
    const numero = nuovo
      ? regole(q.regole, this.archivio.monete, this.opzioni.viaggio, this.opzioni.automatici).numero
      : this.perId(q.id)?.regole.numero;
    verifica(numero, 'Il tavolo non è più attivo.');
    const ingresso = nuovo || q.tipo === 'siedi';
    const esegui = () =>
      this.fila(numero, async () => {
        const registrata = ricevuta();
        if (registrata) return registrata;
        verifica(this.pronta() && attivo() && !this.sospese.has(numero), 'Riconnessione al tavolo in corso.');
        if (ingresso) verifica(!this.ha(io.id), 'Chiudi il tavolo attuale prima di entrare.');
        // Due arrivi contemporanei nella stessa tappa trovano la stessa sala.
        // La coda del numero rende unica la scelta fra sedersi e aprire.
        const aperta = q.tipo === 'crea' && q.regole.viaggio ? this.tappaAperta(q.regole) : undefined;
        const base = aperta ?? (q.tipo === 'crea' ? undefined : this.perId(q.id));
        const comando: Richiesta =
          aperta && q.tipo === 'crea'
            ? { tipo: 'siedi', richiesta: q.richiesta, id: aperta.id, importo: q.importo }
            : q;
        verifica(
          q.tipo === 'crea' && !aperta ? this.libero(q.regole) : base?.regole.numero === numero,
          'Disponibilità cambiata. Controlla la sala.',
        );
        const s = q.tipo === 'crea' && !aperta
          ? tavolo(
              io,
              q.regole,
              this.codice(),
              this.archivio.monete,
              this.opzioni.viaggio,
              this.opzioni.automatici,
            )
          : structuredClone(base!);
        const movimenti = transizione(s, io, comando, this.ora());
        s.revisione++;
        return this.salva({ stato: s, autore: io.id, impronta, movimenti, operazione: q.richiesta });
      });
    if (!ingresso) return esegui();
    const entra = async () => {
      // La verifica non occupa la coda del banco e non ferma una mano altrui.
      // Arena per livello o acquisto: la deve avere l'host che apre e chi sceglie da solo
      // un tavolo pubblico. Con il codice dell'host si entra in quel tavolo e basta.
      const s = nuovo ? undefined : this.perId(q.id);
      const r = nuovo ? q.regole : s?.regole;
      const invitato = !!s && !nuovo && (s.regole.privata || s.regole.soloInvitati || q.codice === s.codice);
      if (r && this.opzioni.viaggio && !invitato && r.arena !== banchi[r.numero]) {
        const fatta = ricevuta();
        if (fatta) return fatta;
        verifica(attivo() && !this.inPausa && !this.ha(io.id), 'Controlla il tuo posto prima di entrare.');
        const { arena } = r;
        if (esitoArena(arena, null) !== 'aperta') {
          const esito = esitoArena(arena, (await diritti?.()) ?? null);
          verifica(esito === 'aperta', messaggioArena(arena, esito));
        }
      }
      return esegui();
    };
    return this.opzioni.ingresso ? this.opzioni.ingresso(io.id, entra) : this.posti.run(io.id, entra);
  }
  async aggiorna() {
    if (!this.pronta()) return;
    const operazioni = numeri
      .filter((n) => {
        return (
          !this.code.has(n) && (this.sospese.has(n) || this.gruppi(n).some((s) => scaduto(s, this.ora())))
        );
      })
      .map((n) =>
        this.fila(n, async () => {
          const sospesa = this.sospese.get(n);
          if (sospesa) {
            await this.salva(sospesa);
            return;
          }
          for (const base of this.gruppi(n)) {
            if (!scaduto(base, this.ora())) continue;
            const s = structuredClone(base);
            const movimenti = transizione(s, null, null, this.ora());
            s.revisione++;
            await this.salva({
              stato: s,
              movimenti,
              autore: null,
              impronta: 'timer',
              operazione: randomUUID(),
            });
          }
        }),
      );
    const risposte = await Promise.allSettled(operazioni);
    if (risposte.some((r) => r.status === 'rejected'))
      throw new Avviso('Riprovo la sincronizzazione della sala.');
  }
  async ferma() {
    this.inPausa = true;
    await Promise.allSettled([...this.code.values()]);
    this.archivio.chiudi?.();
  }
}
