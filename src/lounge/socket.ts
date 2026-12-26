import type { Socket } from 'socket.io';
import type { Persona } from './partita.js';
import { comandi, gesti, type Ricevuta, type Postazione } from './protocol.js';
import { Avviso, verifica } from './regole.js';
import { Lounge } from './servizio.js';

type Utente = {
  socket: Socket;
  io: Persona;
  osserva?: string;
  numero?: Postazione;
  elenco?: string;
};
type Limiti = { fino: number; pacchetti: number; codici: number; ultimoGesto: number };
type Risposta = (r: Ricevuta<unknown>) => void;

export class CanaleLounge {
  private utenti = new Map<string, Utente>();
  private passanti = new Set<Socket>();
  private pubblicata = '';
  private limiti = new Map<string, Limiti>();
  private timer?: ReturnType<typeof setInterval>;
  private ripulisci: () => boolean;
  constructor(readonly sala: Lounge) {
    this.ripulisci = sala.ascolta((n) => {
      if (this.passanti.size) {
        const b = this.sala.elenco('');
        const nuova = JSON.stringify(b.tavoli);
        if (nuova !== this.pubblicata) {
          this.pubblicata = nuova;
          for (const s of this.passanti) s.emit(comandi.elenco, b);
        }
      }
      for (const utente of this.utenti.values()) this.aggiorna(utente, n);
    });
  }
  async avvia() {
    await this.sala.avvia();
    let attivo = false,
      prova = 0;
    this.timer = setInterval(() => {
      if (attivo || Date.now() < prova) return;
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
  private aggiorna(u: Utente, n?: Postazione) {
    const elenco = this.sala.elenco(u.io.id);
    const firma = JSON.stringify(elenco.tavoli);
    if (u.elenco !== firma) {
      u.elenco = firma;
      u.socket.emit(comandi.elenco, elenco);
    }
    const mio = elenco.tavoli.find((t) => t.mio);
    if (mio) u.osserva = undefined;
    const numero = mio?.numero ?? elenco.tavoli.find((t) => u.osserva && t.sala?.id === u.osserva)?.numero;
    if (n === undefined || numero !== u.numero || numero === n) {
      u.numero = numero;
      if (!numero) u.osserva = undefined;
      u.socket.emit(comandi.partita, this.sala.vista(u.io.id, u.osserva));
    }
  }
  collega(socket: Socket, io: Persona) {
    const u: Utente = { socket, io };
    const attivo = () => socket.connected && this.utenti.get(io.id) === u;
    const chiudi = () => {
      this.passanti.delete(socket);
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
          verifica(iniziale || attivo(), 'La sala è aperta in un’altra sessione.');
          const valore = await job(v, l);
          rispondi({ ok: true, valore });
        } catch (e) {
          rispondi({
            ok: false,
            errore: e instanceof Avviso ? e.message : 'Operazione non disponibile. Riprova.',
          });
        }
      });
    };
    // La bacheca dentro il mondo 3D non sottrae il posto a un secondo dispositivo.
    registra(
      comandi.bacheca,
      () => {
        verifica(!attivo());
        this.passanti.add(socket);
        const b = this.sala.elenco('');
        this.pubblicata = JSON.stringify(b.tavoli);
        socket.emit(comandi.elenco, b);
      },
      true,
    );
    registra(
      comandi.segui,
      () => {
        this.passanti.delete(socket);
        const vecchio = this.utenti.get(io.id);
        if (vecchio && vecchio !== u)
          vecchio.socket.emit(comandi.attesa, 'La sala è aperta su un altro dispositivo.');
        this.utenti.set(io.id, u);
        u.elenco = undefined;
        this.sala.presenza(io.id, true);
        if (!u.elenco) this.aggiorna(u);
      },
      true,
    );
    registra(comandi.chiudi, chiudi);
    registra(comandi.dettaglio, (q, l) => {
      verifica(++l.codici <= 8, 'Troppi tentativi. Attendi qualche secondo.');
      return this.sala.dettaglio(io.id, q);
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
      return this.sala.invia(io, q, attivo);
    });
    registra(comandi.emote, (gesto, l) => {
      const s = this.sala.vista(io.id);
      verifica(s && !s.spettatore && gesti.includes(gesto));
      const ora = this.sala.ora();
      verifica(ora - l.ultimoGesto >= 4000, 'Attendi prima di reagire di nuovo.');
      l.ultimoGesto = ora;
      for (const v of this.utenti.values())
        if (v.numero === s.regole.numero) v.socket.emit(comandi.emote, { id: s.id, giocatore: io.id, gesto });
    });
  }
}
