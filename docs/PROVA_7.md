# Nodo di collaudo della 7.0

Il comando `npm run start:prova7` su Node 24 avvia una sola porta. Il comando ordinario rimane invariato. Usare il branch di sviluppo e un servizio dedicato senza deploy automatico, senza accesso privilegiato al gioco ufficiale. Autorizzata soltanto l'origine HTTPS esatta della preview Lovable (oppure il banco locale su loopback).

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
