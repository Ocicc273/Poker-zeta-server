import { randomUUID } from 'node:crypto';
import { Avviso } from './regole.js';
import type { Archivio } from './servizio.js';
import type { Stato } from './partita.js';

// Adattatore esplicito solo per ambienti di collaudo isolati. Nessun fallback
// su un ledger locale o su un endpoint di produzione.
export function collaudo(url: string, secret: string): Archivio {
  if (process.env.NODE_ENV === 'production' || !url || !url.startsWith('https://') || secret.length < 32)
    throw Error('Configura una sandbox distinta per la Lounge.');
  const nodo = randomUUID();
  async function invoca<T>(azione: string, dati: unknown): Promise<T> {
    const risposta = await fetch(url + '/functions/v1/lounge-session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-match-server-secret': secret },
      body: JSON.stringify({ azione, nodo, dati }),
      signal: AbortSignal.timeout(6000),
      redirect: 'error',
    });
    if (risposta.status === 409) {
      const { errore } = await risposta.json();
      throw new Avviso(
        errore === 'saldo' ? 'Z Coins insufficienti.' : 'Operazione scaduta o già registrata.',
      );
    }
    if (!risposta.ok) throw Error('Archivio Lounge indisponibile.');
    return (await risposta.json()) as T;
  }
  return {
    monete: true,
    apri: () => invoca<Stato[]>('apri', {}),
    async salva(scrittura) {
      const ok = await invoca<boolean>('salva', scrittura);
      if (ok !== true) throw Error('Conferma mancante.');
    },
  };
}
