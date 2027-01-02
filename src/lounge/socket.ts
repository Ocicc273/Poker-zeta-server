import type { Socket } from 'socket.io';
import type { Persona } from './partita.js';
import type { Diritti } from '../journey/accesso.js';
import { comandi, gesti, type Ricevuta, type Board } from './protocol.js';
import { Avviso, campi, verifica } from './regole.js';
import { Lounge } from './servizio.js';
import { codificato } from '../messaggi.js';

type Quadri = Map<string, { elenco: Board; firma: string }>;
type Utente = {
  socket: Socket;
  schermo?: string;
  sostituito?: boolean;
  io: Persona;
  osserva?: string;
  proposta?: { id: string; firma: string };
  circuito?: string;
  partita?: string;
  elenco?: string;
};
type Limiti = { fino: number; pacchetti: number; codici: number; ultimoGesto: number };
type Risposta = (r: Ricevuta<unknown>) => void;

export class CanaleLounge {
  private utenti = new Map<string, Utente>();
  private passanti = new Set<Socket>();
  private lettori = new Map<Socket, { utente: string; partita: string; firma: string }>();
  private pubblicata = '';
  private avvisati = new WeakSet<Socket>();
  private limiti = new Map<string, Limiti>();
  private timer?: ReturnType<typeof setInterval>;
  private ripulisci: () => boolean;
  constructor(readonly sala: Lounge) {
    this.ripulisci = sala.ascolta((id) => {
      if (!this.sala.pronta()) return;
      // Una sola proiezione per tutti i visitatori e una per ciascun gruppo.
      const quadri: Quadri = new Map();
      if (this.passanti.size) {
        const { elenco: b, firma: nuova } = this.bacheca('', quadri);
        if (nuova !== this.pubblicata) {
          this.pubblicata = nuova;
          for (const s of this.passanti) s.emit(comandi.elenco, b);
        }
      }
      // Il rientro è un flusso personale, distinto dalla bacheca collettiva.
      if (this.lettori.size) {
        const aggiornamenti = this.sala.promemoria(id);
        for (const [socket, lettore] of this.lettori) {
          const posto = aggiornamenti.get(lettore.utente) ?? null;
          if (!posto && lettore.partita !== id) continue;
          lettore.partita = posto ? id : '';
          const firma = JSON.stringify(posto);
          if (lettore.firma !== firma) {
            lettore.firma = firma;
            socket.emit(comandi.posto, posto);
          }
        }
      }
      let gare: ReturnType<Lounge['gare']> | undefined;
      let firma: string | undefined;
      for (const utente of this.utenti.values()) {
        this.aggiorna(utente, id, quadri);
        if (utente.circuito === undefined) continue;
        if (utente.partita) {
          utente.circuito = undefined;
          continue;
        }
        gare ??= this.sala.gare();
        firma ??= JSON.stringify(gare);
        if (firma !== utente.circuito) {
          utente.circuito = firma;
          utente.socket.emit(comandi.gare, gare);
        }
      }
    });
  }
  private pausa(s: Socket) {
    if (!this.avvisati.has(s)) {
      this.avvisati.add(s);
      // Mai trasmettere il percorso, la causa SQL, le carte o i codici.
      s.emit(comandi.pausa);
    }
  }
  async avvia() {
    await this.sala.avvia();
    let attivo = false,
      prova = 0;
    this.timer = setInterval(() => {
      if (attivo || Date.now() < prova) return;
      if (!this.sala.pronta()) {
        // Il servizio ripartirà dalla copia confermata dopo il ripristino.
        // Conservare i posti e non far avanzare il gioco in memoria.
        clearInterval(this.timer);
        for (const u of this.utenti.values()) this.pausa(u.socket);
        for (const s of this.lettori.keys()) this.pausa(s);
        for (const s of this.passanti) this.pausa(s);
        console.warn('Lounge in pausa. Controllare il volume prima della ripresa.');
        return;
      }
      attivo = true;
      void this.sala
        .aggiorna()
        .catch(() => {
          prova = Date.now() + 1500;
          console.warn('Lounge · verifica del salvataggio in corso');
        })
        .finally(() => {
          attivo = false;
        });
      if (this.limiti.size > 2048) {
        for (const [k, v] of this.limiti) if (this.sala.ora() > v.fino + 5000) this.limiti.delete(k);
      }
    }, 200);
    this.timer.unref();
  }
  async ferma() {
    clearInterval(this.timer);
    this.ripulisci();
    await this.sala.ferma();
  }
  private bacheca(utente: string, quadri: Quadri) {
    const chiave = utente ? this.sala.partita(utente) : '';
    let b = quadri.get(chiave);
    if (!b) {
      const elenco = this.sala.elenco(utente);
      b = { elenco, firma: JSON.stringify([elenco.tavoli, elenco.viaggio]) };
      quadri.set(chiave, b);
    }
    return b;
  }
  private aggiorna(u: Utente, cambiata?: string, quadri: Quadri = new Map()) {
    const { elenco, firma } = this.bacheca(u.io.id, quadri);
    if (u.elenco !== firma) {
      u.elenco = firma;
      u.socket.emit(comandi.elenco, elenco);
    }
    const sede = this.sala.partita(u.io.id);
    const mio = elenco.tavoli.find((t) => t.mio)?.sala ?? elenco.viaggio?.find((s) => s.id === sede);
    if (
      mio ||
      !(
        elenco.viaggio?.some((s) => s.id === u.osserva) ||
        elenco.tavoli.some((t) => t.sala?.id === u.osserva || t.altre?.some((a) => a.id === u.osserva))
      )
    )
      u.osserva = undefined;
    if (mio || u.osserva) u.proposta = undefined;
    if (u.proposta && (!cambiata || cambiata === u.proposta.id)) {
      const { id } = u.proposta;
      const s = this.sala.accesso(u.io.id, id);
      const firma = JSON.stringify(s);
      if (firma !== u.proposta.firma) {
        u.socket.emit(comandi.accesso, { id, s });
        u.proposta = s ? { id, firma } : undefined;
      }
    }
    const partita = mio?.id ?? u.osserva;
    if (cambiata === undefined || partita !== u.partita || partita === cambiata) {
      u.partita = partita;
      u.socket.emit(comandi.partita, this.sala.vista(u.io.id, u.osserva));
    }
  }
  collega(socket: Socket, io: Persona, diritti?: () => Promise<Diritti | null>) {
    const u: Utente = { socket, io };
    const attivo = () => socket.connected && this.utenti.get(io.id) === u;
    const chiudi = () => {
      this.passanti.delete(socket);
      this.lettori.delete(socket);
      if (this.utenti.get(io.id) !== u) return;
      this.utenti.delete(io.id);
      this.sala.presenza(io.id, false);
    };
    socket.on('disconnect', chiudi);
    const registra = (evento: string, job: (v: any, l: Limiti) => unknown, iniziale = false) => {
      socket.on(evento, async (v: unknown, rispondi?: Risposta) => {
        if (typeof rispondi !== 'function') return;
        try {
          const ora = this.sala.ora();
          let l = this.limiti.get(io.id);
          if (!l || l.fino <= ora) {
            l = { fino: ora + 10_000, pacchetti: 0, codici: 0, ultimoGesto: l?.ultimoGesto ?? -Infinity };
            this.limiti.set(io.id, l);
          }
          verifica(++l.pacchetti <= 45, 'Attendi qualche secondo.');
          if (evento !== comandi.chiudi && !this.sala.pronta()) {
            this.pausa(socket);
            throw new Avviso('La Lounge è in pausa.');
          }
          verifica(iniziale || attivo(), 'La sala è aperta in un’altra sessione.');
          const valore = await job(v, l);
          rispondi({ ok: true, valore });
        } catch (e) {
          const errore = e instanceof Avviso ? e.message : 'Operazione non disponibile. Riprova.';
          rispondi({ ok: false, errore, codice: codificato(errore).codice });
        }
      });
    };
    registra(
      comandi.promemoria,
      (richiesta) => {
        verifica(richiesta === null && !attivo());
        const partita = this.sala.partita(io.id);
        const posto = this.sala.promemoria(partita).get(io.id) ?? null;
        this.lettori.set(socket, { utente: io.id, partita, firma: JSON.stringify(posto) });
        socket.emit(comandi.posto, posto);
      },
      true,
    );
    // La bacheca dentro il mondo 3D non sottrae il posto a un secondo dispositivo.
    registra(
      comandi.bacheca,
      () => {
        verifica(!attivo());
        this.passanti.add(socket);
        const b = this.sala.elenco('');
        this.pubblicata = JSON.stringify([b.tavoli, b.viaggio]);
        socket.emit(comandi.elenco, b);
      },
      true,
    );
    registra(
      comandi.segui,
      (apertura) => {
        const vecchio = this.utenti.get(io.id);
        verifica(!u.sostituito, 'La sala è aperta in un’altra sessione.');
        // Il valore nullo conserva il contratto dei client precedenti. Il
        // codice dello schermo non sostituisce mai l'identità autenticata.
        if (apertura !== null) {
          campi(apertura, 'schermo trasferisci');
          verifica(typeof apertura.schermo === 'string' && /^[a-f0-9-]{36}$/.test(apertura.schermo));
          verifica(typeof apertura.trasferisci === 'boolean');
          if (
            vecchio &&
            vecchio !== u &&
            vecchio.socket.connected &&
            vecchio.schermo !== apertura.schermo &&
            this.sala.ha(io.id) &&
            !apertura.trasferisci
          ) {
            return 'conferma';
          }
          u.schermo = apertura.schermo;
        }
        this.passanti.delete(socket);
        this.lettori.delete(socket);
        if (vecchio && vecchio !== u) {
          vecchio.sostituito = true;
          vecchio.socket.emit(comandi.attesa, 'La sala è aperta su un altro dispositivo.');
        }
        this.utenti.set(io.id, u);
        u.elenco = undefined;
        this.sala.presenza(io.id, true);
        if (!u.elenco) this.aggiorna(u);
      },
      true,
    );
    registra(comandi.chiudi, chiudi);
    registra(comandi.riscontro, (q) => {
      const dato = this.sala.riscontro(io.id, q);
      // Riallinea solo il socket attivo. Nessuna presenza, nuovo invito,
      // prenotazione o transizione del motore nel caso ordinario.
      if (dato.aggiornato) this.aggiorna(u);
      return dato;
    });
    registra(comandi.circuito, (attivo) => {
      verifica(typeof attivo === 'boolean');
      if (!attivo) {
        u.circuito = undefined;
        return;
      }
      verifica(!u.partita && !this.sala.ha(io.id), 'Termina la partita prima di aprire la bacheca.');
      const dati = this.sala.circuito(io.id);
      u.circuito = JSON.stringify(dati.gare);
      return dati;
    });
    registra(comandi.dettaglio, (q, l) => {
      verifica(++l.codici <= 8, 'Troppi tentativi. Attendi qualche secondo.');
      const s = this.sala.dettaglio(io.id, q);
      u.proposta =
        s.regole.soloInvitati && !this.sala.ha(io.id) ? { id: s.id, firma: JSON.stringify(s) } : undefined;
      return s;
    });
    registra(comandi.guarda, (id) => {
      if (id !== null) {
        verifica(typeof id === 'string' && !this.sala.ha(io.id));
        const s = this.sala.dettaglio(io.id, { id });
        verifica(!s.regole.privata);
      }
      u.osserva = id ?? undefined;
      this.aggiorna(u);
    });
    registra(comandi.richiesta, (q, l) => {
      if (q?.tipo === 'siedi' && q?.codice !== undefined)
        verifica(++l.codici <= 8, 'Troppi tentativi. Attendi qualche secondo.');
      return this.sala.invia(io, q, attivo, diritti);
    });
    registra(comandi.emote, (gesto, l) => {
      const s = this.sala.vista(io.id);
      verifica(s && !s.spettatore && gesti.includes(gesto));
      const ora = this.sala.ora();
      verifica(ora - l.ultimoGesto >= 4000, 'Attendi prima di reagire di nuovo.');
      l.ultimoGesto = ora;
      for (const v of this.utenti.values())
        if (v.partita === s.id) v.socket.emit(comandi.emote, { id: s.id, giocatore: io.id, gesto });
    });
  }
}
