import { randomUUID } from 'node:crypto';
import type { Socket } from 'socket.io';

// Credenziali solo nella normale apertura autenticata. Al tavolo arriva
// un riferimento monouso. Le conferme non entrano nella sala di gioco.
type Attesa = (id?: string, valore?: string) => void;
export class ConfermeViaggio {
  private richieste = new Map<string, Attesa>();

  attendi(socket: Socket, proprietario: string): Promise<string | undefined> {
    if (!socket.connected || socket.handshake.auth?.ripresaViaggio !== true)
      return Promise.resolve(undefined);
    return new Promise((resolve) => {
      const codice = randomUUID();
      const chiudi = () => termina();
      const tempo = setTimeout(chiudi, 3200);
      const termina: Attesa = (id, valore) => {
        if (!this.richieste.delete(codice)) return;
        clearTimeout(tempo);
        socket.off('disconnect', chiudi);
        resolve(socket.connected && id === proprietario ? valore : undefined);
      };
      this.richieste.set(codice, termina);
      socket.once('disconnect', chiudi);
      socket.emit('lounge:journey-refresh', codice);
    });
  }

  // Invocato esclusivamente dopo il controllo d'identità già in uso per
  // ogni connessione Match. Il browser non può dichiarare l'ID del titolare.
  ricevi(codice: unknown, id: string, valore: string) {
    if (typeof codice === 'string' && codice.length === 36) this.richieste.get(codice)?.(id, valore);
  }
}
