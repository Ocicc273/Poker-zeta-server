# Poker Zeta · R12.0 · Giocabilità dell'anteprima

Base server `2042335b` (R11.11) più la nota di consegna `601c3b9`. Client analizzato in sola lettura al commit `5d76da40`. Main, Render, Supabase e Lovable non sono stati modificati.

## Cause accertate

| Sintomo | Causa | Prova |
|---|---|---|
| Blackjack e Roulette in percorso espositivo, «Server non raggiungibile» | `nodo.ts` attiva la sala di prova su un solo indirizzo. Lovable apre la stessa anteprima da tre. Sugli altri due il messaggio compare senza alcuna richiesta di rete | Registri Supabase del 31 dicembre: quasi tutto l'uso da `lovableproject.com` e `id-preview-1--…` |
| Il server di prova rifiuterebbe comunque quegli indirizzi | `prova-7.ts`, `prova-lounge.ts` e `ospiti-prova.ts` accettavano una sola origine | Codice e test |
| Ingresso ai tavoli ufficiali che si arrende | Il servizio Render dorme dopo 15 minuti. Riparte in circa 26 s (misura della consegna), il client rinunciava a 18 s | Tre risvegli nei registri, prova simulata prima e dopo |

## Fatto sul server

- `src/config/origini.ts`: elenco chiuso delle tre anteprime del progetto. Nessun jolly, sito pubblico escluso. Senza cambiare la variabile su Render il comportamento resta quello di prima.
- `/health` del Match Server riporta `versione`, il commit distribuito.
- Test: `src/tests/origini.test.ts`.

## Patch del client, da applicare

`docs/R12/client/anteprime-e-risveglio.patch` sul client `5d76da40`, con `git apply`. Riguarda `src/features/collaudo/nodo.ts` e `src/features/ingresso/posto.ts`. Provata isolando i due moduli, non ancora nella build completa.

## Attivazione, con approvazione del proprietario

1. Distribuire questo ramo sul solo servizio `pz7-sala-prova-709c`.
2. Impostare lì `PZ_LOUNGE_ORIGINI` (una riga, senza spazi):
   `https://id-preview--709c1dbf-88ce-466e-95f0-4c6440165c95.lovable.app,https://id-preview-1--709c1dbf-88ce-466e-95f0-4c6440165c95.lovable.app,https://709c1dbf-88ce-466e-95f0-4c6440165c95.lovableproject.com`
3. Applicare la patch al client. Il server va aggiornato per primo.

## Verifiche sui servizi reali, 31 dicembre 2026

- Match Server: `/health` 200, Engine.IO risponde. `/readyz` 404, rotta presente in R11: gira quindi una versione precedente a R11. Wallet e tornei rispondono 200 nei registri Supabase.
- Sala di prova: pronta, archivio attivo, commit `a4934e08` del 28 dicembre. Accetta `id-preview--…`, risponde 403 alle altre due anteprime.
- Blackjack da ospite sul servizio reale, via protocollo: ingresso, puntata di 100 ZC di prova, turno, banco, estratto conto corretto. La pagina nel browser non è stata aperta.

## Da verificare

- Partita completa dal telefono e fra due account reali.
- Archivio Render di prova in scadenza il 25 gennaio 2027 (vedi `docs/PROVA_7.md`).
- Seconda priorità (revisione generale) non iniziata. Backup XP non uniti.
