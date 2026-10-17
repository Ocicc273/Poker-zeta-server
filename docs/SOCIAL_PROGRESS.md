# Social Progress v1 — preparazione locale, non attiva

La curva approvata e il registro SQL sono nel repository frontend. Qui sono stati preparati tre moduli autonomi:

- `src/journey/participation.ts`: produce fatti da un intervallo mano con almeno un'azione manuale accettata; il timeout tronca il tempo all'inizio del turno scaduto. Nessun calcolo di XP o uso di puntate/vincite.
- `src/journey/participation-outbox.ts`: scrittura su disco prima dell'invio, fsync, retry con stesso identificativo e rimozione dopo ricevuta verificata.
- `src/journey/participation-delivery.ts`: POST HTTPS verso `social-progress`, timeout, redirect vietati, ricevuta correlata a utente/evento, retry serializzato e arresto controllato.

## Non ancora integrato

Nessun manager o stanza istanzia questi moduli. Gli accrediti attualmente in uso non sono cambiati. Prima di collegarli, vanno separati XP globali da mastery/statistiche nel backend e trattate le vecchie missioni, evitando doppio accredito. Non modificare semplicemente la tariffa di `award_mastery`, che oggi scrive entrambe le progressioni.

Il tracker va chiamato solo dopo un'azione accettata dal motore, mai su un messaggio client non validato. I fatti devono essere persistiti nei checkpoint con ID mano stabile; un evento non ancora inserito nell'outbox non è recuperabile da quest'ultima. Dopo il primo timeout il tracker è conservativo: non accredita ulteriore tempo della stessa mano, anche se l'utente ritorna. Il caso va definito e verificato insieme alle riconnessioni prima dell'integrazione. Un'azione manuale non dimostra da sola l'assenza di un bot.

Il percorso disco deve essere assoluto e realmente persistente. Non usare il filesystem effimero del container. Una sola istanza deve possedere la directory: non c'è coordinamento fra processi. Una risposta non valida o un evento corrotto resta da esaminare e può bloccare gli eventi successivi; il callback segnala il problema senza divulgare token o dettagli del database. Nessun evento viene scartato automaticamente. Non sono stati misurati throughput e costo delle scritture sincrone su un disco Render.

## Contratto ricevuta

La Edge Function risponde con `eventId`, `userId`, `duplicate` booleano e `xpAwarded` intero non negativo. Anche il replay confermato (`duplicate: true`, `xpAwarded: 0`) permette la cancellazione dell'evento locale. HTTP 200 da solo non basta. La nuova Edge Function resta disattivata per default e non è stata distribuita.

## Verifiche ripetibili senza rete

```sh
node_modules/.bin/tsc --project tsconfig.xp.json
node --import tsx --test src/tests/participation.test.ts src/tests/participation-delivery.test.ts
```

Test superati: AFK senza azioni, timeout, chiusura una sola volta, persistenza, retry, replay dopo riavvio, errore/conflitto di ricevuta, risposta persa dopo accredito simulato e invii simultanei serializzati. I test usano filesystem temporaneo e fetch sostituito: non contattano utenti o servizi ufficiali.

TypeScript completo del server bloccato: `socket.io` non è installato nell'ambiente. Non eseguiti test live, Socket.IO o deploy; niente installazioni di rete. Il test mirato non certifica l'integrazione multiplayer ancora mancante.
