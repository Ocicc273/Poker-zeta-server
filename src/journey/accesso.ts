import { soglie } from './tappe.js';

// Chi entra in un'arena lo decide il server: livello raggiunto, arena
// sbloccata nello Shop, oppure il titolare indicato nella configurazione
// privata. L'ID e il token vengono dalla connessione già verificata e le
// letture usano le RLS del giocatore. Nessun privilegio di servizio.
export type ArenaId = keyof typeof soglie;
export type Diritti = {
  /** XP Journey del portafoglio. */
  xp: number;
  /** Arene acquistate. Non cambiano XP, tappa o premi. */
  possedute: ReadonlySet<string>;
  titolare: boolean;
  /** Falso se la lettura degli acquisti non è riuscita. */
  completi: boolean;
};
export type EsitoArena = 'aperta' | 'ARENA_BLOCCATA' | 'ARENA_NON_VERIFICABILE' | 'ARENA_SCONOSCIUTA';

export const nota = (id: unknown): id is ArenaId => typeof id === 'string' && Object.hasOwn(soglie, id);

/** La tappa da segnare sulle mani: soltanto una del viaggio, mai la Lounge o un nome inventato. */
export const tappaDi = (id: unknown): ArenaId | undefined => nota(id) ? id : undefined;

export function esitoArena(id: unknown, diritti: Diritti | null): EsitoArena {
  if (!nota(id)) return 'ARENA_SCONOSCIUTA';
  // La prima tappa è di tutti, anche se il portafoglio non risponde.
  if (soglie[id].xp === 0) return 'aperta';
  if (!diritti) return 'ARENA_NON_VERIFICABILE';
  if (diritti.titolare || diritti.xp >= soglie[id].xp || diritti.possedute.has(id)) return 'aperta';
  return diritti.completi ? 'ARENA_BLOCCATA' : 'ARENA_NON_VERIFICABILE';
}

export function messaggioArena(id: unknown, esito: EsitoArena): string {
  if (esito === 'ARENA_BLOCCATA' && nota(id))
    return 'Arena bloccata. Raggiungi il livello ' + soglie[id].livello + ' oppure sbloccala nello Shop.';
  return esito === 'ARENA_SCONOSCIUTA'
    ? 'Arena non riconosciuta.'
    : 'Progresso non verificabile. Riprova o scegli Nexus Arena.';
}

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
// Eccezione personale: un solo ID, scritto nelle variabili private del
// servizio. Assente o malformato, resta spenta. Nickname, URL e dati del
// browser non entrano mai in questo confronto.
export function eTitolare(userId: string, configurato = process.env.PZ_TITOLARE_ID): boolean {
  const id = configurato?.trim();
  return !!id && uuid.test(id) && uuid.test(userId) && id.toLowerCase() === userId.toLowerCase();
}

type Lettura = { ok: true; righe: unknown[] } | { ok: false; stato: number };

/** Diritti dell'utente verificato. Due richieste ravvicinate condividono la lettura. */
export function dirittiArene(
  userId: string,
  token: string,
  rinnova?: () => Promise<string | undefined>,
): () => Promise<Diritti | null> {
  let corso: Promise<Diritti | null> | null = null;
  let ultimo = -Infinity;

  async function tabella(nome: string, colonne: string, accesso: string): Promise<Lettura> {
    const base = process.env.SUPABASE_URL?.trim();
    const apikey = process.env.SUPABASE_PUBLISHABLE_KEY?.trim();
    if (!base || !apikey) return { ok: false, stato: 0 };
    const url = new URL('/rest/v1/' + nome, base);
    if (url.protocol !== 'https:' && url.hostname !== '127.0.0.1' && url.hostname !== 'localhost')
      return { ok: false, stato: 0 };
    url.searchParams.set('user_id', 'eq.' + userId);
    url.searchParams.set('select', colonne);
    const esito = await fetch(url, {
      method: 'GET',
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(rinnova ? 2200 : 3000),
      headers: { apikey, Authorization: 'Bearer ' + accesso },
    });
    if (!esito.ok) {
      void esito.body?.cancel().catch(() => {});
      return { ok: false, stato: esito.status };
    }
    const righe: unknown = await esito.json();
    return Array.isArray(righe) ? { ok: true, righe } : { ok: false, stato: 0 };
  }

  async function leggi(): Promise<Diritti | null> {
    if (!userId || !token) return null;
    try {
      let portafoglio = await tabella('wallets', 'zeta_prestige', token);
      // Solo un documento scaduto ammette una seconda lettura. Nessuna
      // ripetizione per 403, soglia insufficiente o errore di trasporto.
      if (!portafoglio.ok && portafoglio.stato === 401 && rinnova) {
        const attuale = await rinnova();
        if (!attuale || attuale === token) return null;
        token = attuale;
        portafoglio = await tabella('wallets', 'zeta_prestige', attuale);
      }
      if (!portafoglio.ok || portafoglio.righe.length !== 1) return null;
      const xp = (portafoglio.righe[0] as { zeta_prestige?: unknown })?.zeta_prestige;
      if (typeof xp !== 'number' || !Number.isSafeInteger(xp) || xp < 0) return null;
      const acquisti = await tabella('pz_arena_purchases', 'arena_id', token).catch(
        (): Lettura => ({ ok: false, stato: 0 }),
      );
      const possedute = new Set<string>();
      if (acquisti.ok)
        for (const r of acquisti.righe) {
          const id = (r as { arena_id?: unknown })?.arena_id;
          if (nota(id)) possedute.add(id);
        }
      return {
        xp,
        possedute,
        titolare: eTitolare(userId),
        // 404: la tabella non è ancora attiva, quindi non esistono acquisti.
        completi: acquisti.ok || acquisti.stato === 404,
      };
    } catch {
      return null;
    }
  }

  return () => {
    // Nessun dato su disco e nessuna condivisione fra identità o socket.
    const ora = performance.now();
    if (!corso || ora - ultimo > 5000) {
      ultimo = ora;
      corso = leggi();
    }
    return corso;
  };
}
