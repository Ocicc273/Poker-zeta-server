import { lettura as env } from '../config/lettura.js';

// Solo creazione di una sala con accesso per livello. L'ID e il token
// vengono dalla connessione già verificata. La richiesta è di sola lettura
// con le stesse RLS del giocatore. Nessun privilegio di servizio.
export function progressoOspitante(
  userId: string,
  token: string,
  rinnova?: () => Promise<string | undefined>,
) {
  let corso: Promise<number | null> | null = null;
  let ultimo = -Infinity;
  async function leggi(): Promise<number | null> {
    if (!userId || !token) return null;
    const url = new URL('/rest/v1/wallets', env.SUPABASE_URL);
    if (url.protocol !== 'https:' && url.hostname !== '127.0.0.1' && url.hostname !== 'localhost')
      return null;
    url.searchParams.set('user_id', 'eq.' + userId);
    url.searchParams.set('select', 'zeta_prestige');
    try {
      const controlla = (accesso: string) =>
        fetch(url, {
          method: 'GET',
          cache: 'no-store',
          redirect: 'error',
          signal: AbortSignal.timeout(rinnova ? 2200 : 3000),
          headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, Authorization: 'Bearer ' + accesso },
        });
      let esito = await controlla(token);
      // Solo un documento scaduto ammette una seconda lettura. Nessuna
      // ripetizione per 403, soglia insufficiente o errore di trasporto.
      if (esito.status === 401 && rinnova) {
        await esito.body?.cancel();
        const attuale = await rinnova();
        if (!attuale || attuale === token) return null;
        token = attuale;
        esito = await controlla(attuale);
      }
      if (!esito.ok) return null;
      const righe: unknown = await esito.json();
      if (!Array.isArray(righe) || righe.length !== 1) return null;
      const xp = righe[0]?.zeta_prestige;
      return Number.isSafeInteger(xp) && xp >= 0 ? xp : null;
    } catch {
      return null;
    }
  }
  return () => {
    // Due conferme ravvicinate condividono la verifica. Nessun dato su
    // disco e nessuna condivisione di risultati fra identità o socket.
    const ora = performance.now();
    if (!corso || ora - ultimo > 5000) {
      ultimo = ora;
      corso = leggi();
    }
    return corso;
  };
}
