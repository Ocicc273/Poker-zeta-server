// Le stesse definizioni in partita classica e in allenamento privato.
// Nessuna dipendenza dai servizi di cassa.
import type { BotProfile, PlayerId } from '../engine/index.js';

export interface BotDefinition {
  playerId: PlayerId;
  name: string;
  profile: BotProfile;
  seat: number;
}

/**
 * I NOMI NON SONO A CASO: ognuno deve avere una faccia nella tabella
 * FACES del client, dentro TableScene, se no il tavolo si riempie di
 * gente senza volto. Don Duck porta la faccia di Boss.
 *
 * Sette perché otto sono le poltrone disegnate nella sala e una la
 * occupa chi guarda. Ogni bot in più fa pescare di più dal bankroll
 * dei bot a ogni tavolo aperto: il pool è finito e se non basta il
 * tavolo viene rifiutato col buy-in rimborsato, quindi non si
 * stampano fiche — ma i tavoli alti diventano più facili da negare.
 */
export const BOTS: readonly BotDefinition[] = [
  { playerId: 'bot-1', name: 'Giarack', profile: 'tight', seat: 1 },
  { playerId: 'bot-2', name: 'Don Duck', profile: 'loose', seat: 2 },
  { playerId: 'bot-3', name: 'Zena', profile: 'balanced', seat: 3 },
  { playerId: 'bot-4', name: 'Zun Zun', profile: 'loose', seat: 4 },
  { playerId: 'bot-5', name: 'Shyvana', profile: 'tight', seat: 5 },
  { playerId: 'bot-6', name: 'Jawz', profile: 'balanced', seat: 6 },
  { playerId: 'bot-7', name: 'Vito Capone', profile: 'tight', seat: 7 },
];

/**
 * Pausa prima di ogni azione dei bot.
 *
 * Sul server ha un secondo scopo oltre alla leggibilità: senza
 * pausa, una mano fra soli bot si risolverebbe in un ciclo stretto
 * bloccando il thread.
 */
export const BOT_THINK_MS = 900;
