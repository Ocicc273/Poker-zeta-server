import type { IncomingMessage, ServerResponse } from 'node:http';
import { dirittiArene, esitoArena, type ArenaId, type Diritti } from './accesso.js';
import { soglie } from './tappe.js';

// Elenco in sola lettura delle arene aperte all'utente del token. La mappa
// lo mostra, ma ogni ingresso viene comunque riverificato al tavolo.
export const PERCORSO_ACCESSI = '/journey/accessi';

export function risposta(diritti: Diritti) {
  return {
    versione: 1,
    xp: diritti.xp,
    possedute: [...diritti.possedute],
    titolare: diritti.titolare,
    completi: diritti.completi,
    aperte: (Object.keys(soglie) as ArenaId[]).filter((id) => esitoArena(id, diritti) === 'aperta'),
  };
}

export function rottaAccessi(opzioni: {
  origini: readonly string[];
  identifica: (token: string) => Promise<string>;
  leggi?: typeof dirittiArene;
}) {
  const leggi = opzioni.leggi ?? dirittiArene;
  return {
    sua: (url?: string) => url === PERCORSO_ACCESSI,
    async richiesta(req: IncomingMessage, res: ServerResponse): Promise<void> {
      const fine = (stato: number, corpo?: unknown) => {
        res.writeHead(stato, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
        res.end(corpo === undefined ? undefined : JSON.stringify(corpo));
      };
      const origine = req.headers.origin;
      if (!origine || !opzioni.origini.includes(origine)) return fine(403, { codice: 'ORIGINE' });
      res.setHeader('Access-Control-Allow-Origin', origine);
      res.setHeader('Vary', 'Origin');
      if (req.method === 'OPTIONS') {
        res.setHeader('Access-Control-Allow-Headers', 'authorization');
        res.setHeader('Access-Control-Allow-Methods', 'GET');
        res.setHeader('Access-Control-Max-Age', '600');
        return fine(204);
      }
      if (req.method !== 'GET') return fine(405, { codice: 'METODO' });
      const token = /^Bearer ([\w.~+/=-]{20,4096})$/.exec(req.headers.authorization ?? '')?.[1];
      if (!token) return fine(401, { codice: 'SESSIONE' });
      let utente: string;
      try {
        utente = await opzioni.identifica(token);
      } catch {
        return fine(401, { codice: 'SESSIONE' });
      }
      const diritti = await leggi(utente, token)();
      return diritti ? fine(200, risposta(diritti)) : fine(503, { codice: 'ARENA_NON_VERIFICABILE' });
    },
  };
}
