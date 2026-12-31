# Nodo di collaudo della 7.0

Il comando `npm run start:prova7` su Node 24 avvia una sola porta. Il comando ordinario rimane invariato. Usare il branch di sviluppo e un servizio dedicato senza deploy automatico, senza accesso privilegiato al gioco ufficiale. Autorizzate soltanto le origini HTTPS esatte delle anteprime Lovable elencate in src/config/origini.ts, separate da virgola in PZ_LOUNGE_ORIGINI (oppure il banco locale su loopback).

- `/readyz` risponde 200 solo con entrambi i servizi pronti. Accetta anche HEAD.
- `/permesso/{plaza,casa,ospite,arcade}` verifica il token dell'utente, usa la sua visibilità su profilo, XP, modelli e amicizie e firma permessi temporanei. Nessun identificativo utente dichiarato fa fede.
- `/socket.io/` ospita il Plaza, la Residence e i record arcade. Il limite è 12 persone per istanza del Plaza. Non è una misura delle prestazioni mobili.
- `/allenamento-7/socket.io/` ospita i tavoli in sole fiches. Non impostare MATCH_SERVER_SECRET, credenziali privilegiate, volumi esterni o URL economici. Nessuna migrazione o scrittura nel cloud. Gli acquisti e i pagamenti restano esterni alla prova.
- In assenza di archivio il nodo resta temporaneo. Alla scadenza del processo si perdono dati e inviti del nodo. Album, sportello e guardaroba remoto richiedono un archivio. Il Vault usa solo punti di esercitazione se il server di anteprima riceve PZ7_VAULT=simulazione. Le API non sono esposte dal processo principale.

## Ripresa dopo un riavvio

Impostare PZ7_DATABASE_URL sul solo servizio di prova usando la stringa interna del database Render pz7_archivio_prove. Non comunicarla in chat, nel repository o nelle variabili VITE. L'indirizzo del database accettato è limitato in src/config/postgres7.ts. Lasciare bloccate le connessioni esterne. All'avvio lo script additivo staging/archivio-7.sql crea lo schema privato. Verificare che /readyz restituisca archivio=true, poi usare Verifica rete in Home. Il nodo verifica la proprietà degli oggetti a ogni cambio. Conserva le posizioni confermate dei mobili, i permessi, le segnalazioni, la scelta del personaggio, l'album facoltativo, i record e le sessioni già gestite dalla Lounge. Le presenze e le sfide in corso nella casa restano transitorie.

L'unico scrittore usa un lock di sessione PostgreSQL. Il nodo salva una copia coerente dei due file SQLite modificati ogni 1,5 s e alla chiusura ordinata. In caso di interruzione improvvisa si può perdere il lavoro dopo l'ultima conferma PostgreSQL. Limite di 32 MiB per file, escluso qualsiasi uso economico. Se il database configurato non risponde il server si ferma. Non cancellare la variabile per simulare una ripresa. Per conservare i dati oltre il 25 gennaio 2027 occorre trasferirli prima della scadenza del piano gratuito.

In alternativa, su un singolo nodo con volume privato e persistente, PZ7_DATI indica la cartella assoluta già montata. Impostare PZ7_INIZIALIZZA=1 solo al primo avvio. Senza il flag si rifiutano i volumi incompleti. I due metodi sono mutuamente esclusivi.

Per ricostruire il modulo autonomo di staging (il servizio di prova non ha accesso Git al client), eseguire nel checkout Poker-Zeta `node servizi/plaza/esporta.mjs /percorso/poker-zeta-server/staging` dopo avere installato le dipendenze in servizi/plaza. Il modulo contiene il codice proprietario con i nomi dei file sorgente. Socket.IO e Supabase sono le dipendenze del servizio. Controllare anche la pianta delle collisioni. Eseguire `node --import tsx src/tests/prova-7.test.ts`. Il banco locale sostituisce le risposte dell'autorità di identità e non usa profili reali.

Per spegnere la prova, disattivare il collegamento nel client e sospendere esclusivamente il servizio di prova. Non usare il ramo principale del Match Server.

Il messaggio iniziale `ingresso` contiene anche `varco`, un indice locale alla stanza. Il nodo assegna la prima posizione libera e non rinumera gli utenti presenti. Il client verifica quota, ostacoli e posizione del giocatore prima di applicare lo spostamento iniziale. La disconnessione libera il punto. Gli indici non conferiscono posti o precedenza al tavolo.

## Poker Lounge ampliata

Il protocollo in fiches di prova espone le postazioni da 1 a 7. Le regole dei primi quattro numeri sono invariate. Una tabella aggiuntiva padiglioni nell’archivio della Lounge conserva anche più mani ai banchi da 5 a 7. Il formato rimane 1 o 2 per i vecchi dati e passa a 3 quando le nuove sale salvano una sessione. Una build che non supporta il formato 3 rifiuta l’apertura. Prima di tornare a un server precedente verificare la versione e usare un server che legga tutti i tavoli presenti. Nessun aggiornamento dello schema economico ufficiale.

I due banchi Twister 8 e 9 usano il canale tris e un solo abbonamento alla bacheca per socket autenticato. Per le code con invito la targa pubblica segnala soltanto lo stato privato. Riconnettersi con la stessa identità conserva il risultato della ruota, la mano e il tempo residuo mentre il processo rimane attivo. I premi hanno un registro di prova persistente. Le partite Twister ancora aperte hanno durata di processo, a differenza dei sette tavoli della Lounge.

## Dorsi e personaggi

Il servizio integrato espone POST /permesso/dorso con le stesse verifiche delle altre preferenze di collaudo. Il corpo nullo legge la selezione. Una scrittura contiene dorso e versione, il valore nullo di dorso ripristina la grafica originaria. Una versione superata restituisce la selezione corrente e segnala il conflitto. La tabella additiva prova_dorsi risiede nell'archivio della Plaza e non incide sul registro delle transazioni.

All'accesso alla Lounge o a Twister il servizio di prova recupera il modello autorizzato e il dorso dell'account verificato. Il posto mantiene questa identità per la partita. Il client non può dichiarare un diverso equipaggiamento nel collegamento iniziale. La proprietà tenuta resta facoltativa per le sessioni preesistenti.

### L2 con punti di prova

Il modulo generato dal client 3dbe629 condivide il controllo delle 157 zone europee e delle azioni di Blackjack tra il tavolo comune e la partita individuale. Le prove singole mantengono lo storico senza migrazioni. I campi aggiuntivi delle due mani sono facoltativi per gli archivi precedenti. La stessa chiave di operazione restituisce il risultato del turno esistente e non può generare una seconda liquidazione.

### Ripresa dei tre posti Twister

Il processo integrato di prova salva unicamente i tris che hanno tre partecipanti. La tabella additiva `ripresa_tris_prova` nello stesso archivio riservato della Plaza conserva il mazzo, gli stack, gli esclusi, la revisione e le scadenze assolute. Il servizio recupera prima di accettare connessioni e invia a ogni utente solo la sua vista. Un riavvio controllato attende la replica PostgreSQL. Per un arresto improvviso resta il limite della replica periodica del nodo, normalmente 1,5 s fra salvataggi.

La rimozione dello stato attivo e le tre registrazioni in `premi_tris_prova` avvengono in una sola transazione. La coda incompleta si ricostituisce all'accesso. Le partite con bot restano separate. La prova copre anche la ruota interrotta, la validazione di carte e stack, il flop e la pausa prima della mano successiva.

### Sedute della Poker Lounge

I due tavoli Twister di L1 utilizzano le poltrone 0, 3 e 5. Il percorso del server segue le tre sagome visibili, compresi i passaggi liberi ai lati. La mappa in `staging/pavimenti.json` proviene dalla scena del client e non cambia i posti logici o i dati delle partite salvate.
