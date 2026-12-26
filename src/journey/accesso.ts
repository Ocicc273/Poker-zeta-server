import { env } from '../config/env.js';

// Solo creazione di una sala con accesso per livello. L'ID e il token
// vengono dalla connessione già verificata. La richiesta è di sola lettura
// con le stesse RLS del giocatore. Nessun privilegio di servizio.
export function progressoOspitante(userId: string, token: string) {
  let corso: Promise<number | null> | null = null;
  let ultimo = -Infinity;
  async function leggi() {
    if (!userId || !token) return null;
    const url = new URL('/rest/v1/wallets', env.SUPABASE_URL);
    if (url.protocol !== 'https:' && url.hostname !== '127.0.0.1' && url.hostname !== 'localhost')
      return null;
    url.searchParams.set('user_id', 'eq.' + userId);
    url.searchParams.set('select', 'zeta_prestige');
    try {
      const esito = await fetch(url, {
        method: 'GET',
        cache: 'no-store',
        redirect: 'error',
        signal: AbortSignal.timeout(3000),
        headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, Authorization: 'Bearer ' + token },
      });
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
