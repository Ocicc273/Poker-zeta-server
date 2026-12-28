# L2 · server di prova

Il sorgente è in `servizi/plaza` nel client. Eseguire dal client `node servizi/plaza/esporta.mjs /percorso/poker-zeta-server/staging` per ricostruire il modulo. Avviare soltanto il servizio di collaudo con archivio, Vault abilitata e origine consentita. Il server di produzione non importa questo modulo.

## Migrazione automatica e ripristino

L'avvio aggiunge le tabelle SQLite `l2_ricevute`, `l2_sessioni`, `l2_tavoli`, `l2_eventi` e `l2_pronostici` e due indici tramite `CREATE IF NOT EXISTS`. La replica esistente salva la base in PostgreSQL nel campo plaza di sala_prova_7.archivi. Nessun DDL sul database ufficiale. La risposta di conferma delle operazioni segue il salvataggio remoto. Un movimento modifica solo prova_credito, condiviso con l'Emporio di prova. Nessuna conversione dei punti storici.

Per tornare a 8b1b459, interrompere gli ingressi, attendere il saldo dei turni aperti e la replica, salvare una copia dell’archivio e ripristinare insieme client a6d7212 e modulo precedente. Le cinque tabelle possono rimanere inattive senza alterare la cronologia. Per scollegarle fisicamente a servizio fermo su una copia SQLite usare `vault-7-down.sql` e per ricollegarle `vault-7-up.sql` prima del successivo avvio. Mai eseguire questi script sulla replica PostgreSQL. Evitare di ripristinare una vecchia copia dei saldi sopra le operazioni successive. Il limite della replica esistente è 32 MiB per file. Monitorare la crescita del registro.

## Sport

Solo il server legge `THE_ODDS_API_KEY`. Quando manca, la fonte è il calendario dimostrativo. Per la verifica esterna servono accesso agli endpoint Serie A odds e scores e diritti d’uso. Non stampare URL delle richieste. Il log riporta lo stato della fonte e i contatori di consumo. L’aggiornamento avviene a richiesta o con esiti pendenti, con una cache comune di 60 secondi vicino alle partite, 15 minuti per eventi lontani e un’ora senza partite future. I prezzi scadono comunque dopo 120 secondi. Una lettura completa può costare tre crediti del provider. Non attivare con una chiave reale senza pianificare la quota.

Verifiche locali su database effimero isolato con `TEST_PG7`, `PGLITE_MODULE` e `MTT_MIGRATION`. Lasciare assente la chiave sportiva nei test.

## Tavoli mobili L2

La puntata singola a blackjack apre la mano nella stessa transazione. Una roulette preparata da soli resta modificabile fino a Conferma, con restituzione sul comando Alzati o dopo 45 secondi di assenza. Nei gruppi il server congela i partecipanti all'apertura. La fase ruota conserva bersaglio e scadenza per tre secondi senza liquidazione. Soltanto il passaggio a risultati scrive esito, accrediti e cronologia. La variante khepri con libro usa un unico movimento per venti linee. Le prove usano solo prova_credito.

Nessun nuovo DDL. Prima del ritorno a codex/rollback-vault-708c1ee chiudere gli ingressi, aspettare i giri aperti e cancellare i tappeti individuali non confermati. Verificare la replica e conservare l'archivio corrente. Ripristinare anche il client codex/rollback-vault-4c06f30. La vecchia interfaccia non interpreta le griglie libro, quindi mantenere la nuova lettura dello storico se sono già presenti.

## Ramo isolato codex/vault-regia-mobile

Il modulo generato richiede il client dello stesso ramo. Al blackjack la fase `banco` (o `bancoFinoA` nella partita singola) precede la liquidazione. Verificare che non restino mani in questa fase prima di ripristinare il modulo di e65e17e e il client di 568660e. Conservare il registro aggiornato. Nessun DDL aggiuntivo.

Il calendario dimostrativo è separato dagli eventi reali. Un errore del provider sospende i prezzi. Calcio, cavalli e navette individuali sono simulazioni locali del server. Nessuna credenziale commerciale è richiesta per questi percorsi.

### Sports Lounge 2.1 e The Lost Code
Il bundle si genera dal client con `node servizi/plaza/esporta.mjs /percorso/server/staging`. Cambiano solo la prova e la sua mappa. La versione breve del commit Render è in `/readyz` quando la simulazione è abilitata. I dati restano nell'archivio privato e le nuove schedine includono le righe nel JSON esistente. Non sono necessarie migrazioni sulle tabelle di produzione.

Il catalogo gratuito viene letto all'avvio su pz7-sala-prova-709c. La prima verifica in questo archivio legge Serie A e risultati (massimo 3 crediti). Verifica anche tre famiglie di quote su un solo evento 1X2 valido se il saldo API supera 40 (al massimo altri 3). L'indicatore persistente `@sports2-verifica` evita repliche al riavvio. I log PZ7 riportano codici HTTP, quantità e crediti. Nessuna chiave o risposta grezza.
La quota massima mensile `PZ7_LIMITE_ODDS` è predefinita a 470 su 500, con almeno 10 crediti di riserva. Nessuna configurazione nuova necessaria. Cache condivisa del processo, 60 secondi vicino al calcio d'inizio, 15 minuti per eventi lontani e un'ora se vuota. Una quota è sospesa dopo 120 secondi anche se la prossima lettura è più tardi. Risultati su richiesta o per competizioni con schedine in attesa dopo 105 minuti, al massimo ogni 30 minuti. Rinvii e annullamenti neutralizzano la riga. Dopo 72 ore senza esito vale il rimborso.

Per il ritorno alla versione e65e17e attendere la chiusura delle multiple e delle sessioni e ripristinare insieme client e servizio di prova. Conservare integralmente archivio e registro. Le versioni precedenti non sanno liquidare una multipla.

## PZ6 R2 · visita dall'anteprima

Solo il servizio di prova `pz7-sala-prova-709c` con simulazioni abilitate accetta visite dall'origine esatta della preview collegata. In `/readyz` verificare `ospiti: true`, `fontiEsterne: false`, `pronto: true` e la revisione del server. All'avvio il processo controlla internamente disponibilità, CORS, creazione di una visita effimera e apertura WebSocket. Il controllo non verifica la rete esterna.

La visita usa `/visita/entra`, un pass per scheda, il percorso Socket.IO `/visita/socket.io` e una contabilità autonoma in memoria. Durata massima otto ore o fino al riavvio del processo. Nessun accesso a profili, premi, acquisti o funzioni di amministrazione. Le sessioni autenticate mantengono il proprio archivio. I fornitori sportivi sono in pausa in entrambe le modalità di questo collaudo. I virtuali PZ restano disponibili.

Nessuna nuova variabile o migrazione. Per tornare alla versione precedente distribuire il commit `21dcb3df78b81f0d01d745bdd7d3038dd65de75e` solo sul servizio di prova, con il client precedente. La versione precedente può riattivare il pianificatore sportivo, quindi verificare i limiti prima di tornare indietro. Non ripristinare copie obsolete del database.

## PZ6 R3 · archivio privato e sala di prova

Il punto di ingresso dedicato è `src/r3/anteprima.ts`. I profili a tempo, i saldi di prova e i tavoli in SQLite sono separati dagli ambienti Render e dal PostgreSQL degli utenti. Il servizio non ha bisogno di chiavi esterne. Gli eventi di collaudo sono marcati e isolati da quelli reali. Con sessione valida la videoteca è accessibile esclusivamente tramite POST interno.

Per autorizzare una ripresa storica occorrono un attestato dei diritti per riproduzione nel collaudo privato, una fonte identificata per il risultato già chiuso e un operatore che controlli corrispondenza e scadenza. Nessun materiale di questo tipo è incluso nel repository. Sono previsti calcio, ippica e corse. Servono un MP4 H.264 yuv420p da 360p a 1080p senza audio, fino a 32 MiB e 240 s per ripresa, il documento e un JSON che rispetti `Verbale` in `src/r3/filmati.ts`. Gli orari sono millisecondi Unix. Indicare se il filmato è integrale oppure un estratto reale. Le due impronte SHA-256 legano il verbale al filmato e al documento esatti.

Con il servizio fermo eseguire `node --import tsx src/r3/importa.ts "$PZ_R3_DATI/filmati" verbale.json ripresa.mp4 titolo.pdf` con ffprobe disponibile e directory privata. All'avvio nessun evento viene inserito tra le giocate. I titoli scaduti, alterati, futuri e senza attestazione restano esclusi. La revoca si effettua spostando la singola cartella fuori dalla videoteca privata e riavviando il processo. Non inserire mai file o documenti in public.
