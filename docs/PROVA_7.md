# Nodo temporaneo della 7.0

Il comando `npm run start:prova7` su Node 24 avvia una sola porta. Il comando ordinario rimane invariato. Usare il branch di sviluppo e un servizio dedicato senza deploy automatico, senza disco persistente e senza credenziali riservate. Autorizzata soltanto l'origine HTTPS esatta della preview Lovable (oppure il banco locale su loopback).

- `/readyz` risponde 200 solo con entrambi i servizi pronti. Accetta anche HEAD.
- `/permesso/{plaza,casa,ospite,arcade}` verifica il token dell'utente, usa la sua visibilità su profilo, XP, modelli e amicizie e firma permessi temporanei. Nessun identificativo utente dichiarato fa fede.
- `/socket.io/` ospita il Plaza, la Residence e i record arcade. Il limite è 12 persone per istanza del Plaza. Non è una misura delle prestazioni mobili.
- `/allenamento-7/socket.io/` ospita i tavoli in sole fiches. Non impostare MATCH_SERVER_SECRET, credenziali privilegiate, volumi esterni o URL economici. Nessuna migrazione o scrittura nel cloud. Gli acquisti e i pagamenti restano esterni alla prova.
- Al riavvio scadono firme, stanze, inviti, arredi del nodo, blocchi e record di prova. Tornare alla Home per riattivare la prova. Non associare al nodo un canale di assistenza persistente.

Per ricostruire il modulo autonomo di staging (il servizio di prova non ha accesso Git al client), eseguire nel checkout Poker-Zeta `node servizi/plaza/esporta.mjs /percorso/poker-zeta-server/staging` dopo avere installato le dipendenze in servizi/plaza. Il modulo contiene il codice proprietario con i nomi dei file sorgente. Socket.IO e Supabase sono le dipendenze del servizio. Controllare anche la pianta delle collisioni. Eseguire `node --import tsx src/tests/prova-7.test.ts`. Il banco locale sostituisce le risposte dell'autorità di identità e non usa profili reali.

Per spegnere la prova, disattivare il collegamento nel client e sospendere esclusivamente il servizio di prova. Non usare il ramo principale del Match Server.

Il messaggio iniziale `ingresso` contiene anche `varco`, un indice locale alla stanza. Il nodo assegna la prima posizione libera e non rinumera gli utenti presenti. Il client verifica quota, ostacoli e posizione del giocatore prima di applicare lo spostamento iniziale. La disconnessione libera il punto. Gli indici non conferiscono posti o precedenza al tavolo.
