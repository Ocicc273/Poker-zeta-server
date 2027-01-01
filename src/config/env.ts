/**
 * Poker Zeta — Configurazione d'ambiente
 *
 * Legge tutto da process.env (Variables di Railway) e fa
 * crashare il server all'avvio se manca qualcosa.
 */

import { lettura, required } from './lettura.js';
const { SUPABASE_URL } = lettura;
export const env = {
  PORT: Number(process.env.PORT) || 3001,

  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY: lettura.SUPABASE_PUBLISHABLE_KEY,

  /**
   * Endpoint della Edge Function che muove le Z-Coins.
   * Derivato dall'URL del progetto: è pubblico, non è un segreto.
   */
  WALLET_FUNCTION_URL: `${SUPABASE_URL}/functions/v1/table-session`,

  /** Endpoint della Edge Function dei giochi di Zeta Royale. Stesso segreto del wallet. */
  ROYALE_FUNCTION_URL: `${SUPABASE_URL}/functions/v1/zeta-royale`,

  /**
   * Endpoint della Edge Function che muove gli XP (PZ Journey).
   * Sta separata da quella del wallet di proposito: sono due materie
   * diverse, con due superfici d'attacco diverse.
   */
  PROGRESS_FUNCTION_URL: `${SUPABASE_URL}/functions/v1/progress`,

  /**
   * Segreto condiviso con la Edge Function. È l'unica credenziale
   * privilegiata che vive qui: non dà accesso al database, solo
   * il permesso di aprire e chiudere sessioni di tavolo.
   */
  MATCH_SERVER_SECRET: required('MATCH_SERVER_SECRET'),

/**
   * Chiave della rotta di diagnostica /bot-status.
   *
   * FACOLTATIVA di proposito: se manca, la rotta
   * semplicemente non esiste. Renderla obbligatoria
   * significherebbe che una dimenticanza nelle Variables
   * impedisce l'avvio del server, e una comodità di
   * diagnostica non deve poter fermare i tavoli.
   */
  STATUS_KEY: (process.env.STATUS_KEY ?? String()).trim(),
} as const;
