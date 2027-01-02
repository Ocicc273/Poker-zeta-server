# Poker Lounge 7 · integrazione di sviluppo

Base c89575d. Il codice resta inattivo senza configurazione. Il branch non aggiorna l'istanza in esercizio. Nessuna credenziale, migrazione o Edge Function è stata distribuita.

## Avvio

- Con `PZ_LOUNGE_7=practice` si usano fiches di allenamento. Senza volume lo stato vive nel processo e si perde al riavvio. Con un volume privato si può abilitare la ripresa descritta sotto. Occorre un solo processo per i quattro tavoli. Il canale usa le identità verificate dal middleware del Match Server.
- Il client richiede `VITE_PZ_LOUNGE_7=1` e la capacità dichiarata dal server. I tavoli precedenti mantengono il proprio protocollo. Per disattivare nuovi accessi rimuovere prima il flag del client, terminare le sessioni controllando i saldi e poi rimuovere la variabile sul server.
- Solo in un ambiente separato con utenti e saldi di test si può provare `PZ_LOUNGE_7=economia-test`. Il percorso è rifiutato in produzione. Per il collaudo privato, sempre previa autorizzazione, allestire su una copia vuota con lo stesso schema wallet `staging/lounge.sql` e la funzione `staging/lounge-session`. La funzione richiede il segreto di collaudo dedicato e `PZ_LOUNGE_SANDBOX=1`. Il server usa `PZ_LOUNGE_TEST_URL` e `PZ_LOUNGE_TEST_SECRET`, mai un indirizzo passato dal browser. Usare lo stesso tenant di test per identità e wallet. Nessuna chiave di servizio nel client o nel Match Server.
- Per le verifiche automatiche bastano i test locali. `npm run build` include compilatore e suite sulla versione Node 22 o successiva. Per i casi SQL indicare il modulo locale di PGlite in `PGLITE_MODULE` e, per i test MTT preesistenti, il file di migrazione durevole in `MTT_MIGRATION`. I test creano database in memoria.

## Tavoli e protocollo

Il primo banco ospita Hold’em, il secondo Sit & Go o torneo a tavolo singolo, il terzo Omaha pot-limit, il quarto è privato. Ogni sessione genera un UUID e un codice casuale di otto caratteri. Tutti usano il motore esistente. L'ante entra nel piatto separatamente dall'impegno sulla street. I livelli derivano da `HOLDEM_STAKES`, i tempi e gli stack del torneo da `TOURNAMENT`. I tornei della Lounge sono freezeout di allenamento e non erogano premi. Il riacquisto è personale a stack esaurito fra due mani. Il Time Bank facoltativo aggiunge 30 secondi una volta per posto. Add-on e straddle non fanno parte del protocollo.

`lounge:watch` riassocia l'identità autenticata e sostituisce il socket precedente. La bacheca pubblica maschera i tavoli privati. Il codice si condivide solo fra seduti e invitati. La ricerca tramite codice restituisce una sintesi, mai un ingresso automatico. I comandi sono vincolati all'autore, all'ID di partita e, per le azioni, anche alla mano e alla versione del turno. Solo carte proprie e showdown ammessi arrivano ai partecipanti. Spettatori limitati ai tavoli pubblici. I gesti hanno una pausa di quattro secondi e non bloccano le azioni. Alla disconnessione il posto è riservato per due minuti e il timer continua con check o fold. L'uscita in partita ring vale a fine mano, il torneo avviato conserva i giocatori finché eliminati.

## Saldi e limiti

La registrazione opzionale separa saldo, stack e movimenti in un'unica transazione, controlla il totale e l'identità di chi entra. L'host non può addebitare importi a terzi. Una risposta persa blocca il solo banco interessato. Il ritentativo verifica ricevuta, revisione e contenuto. Solo l'ultimo processo avviato può scrivere. Alla chiusura sparisce lo stato privato, incluse le carte. Le ricevute non contengono il codice in chiaro. Definire la conservazione dei registri prima della distribuzione.

Il catalogo consente le 25 ambientazioni del renderer multiplayer già aperte nella versione corrente del Journey. Nessuna proprietà permanente viene trasferita. Prima di introdurre arene riservate occorrerà controllare gli sblocchi del proprietario anche sul server. Ancora da validare il riavvio su infrastruttura reale, la scadenza del token, la riconciliazione con tutti i canali wallet e il comportamento sotto carico. Il prototipo non autorizza la pubblicazione.

## Bacheca del piano L1

La sottoscrizione `lounge:directory` invia ai passanti la sola disponibilità pubblica, senza prendere il posto di un giocatore collegato da un secondo dispositivo. Nessun aggiornamento per le azioni che non modificano la sintesi. La sessione del titolare resta collegata anche alla chiusura della bacheca. Verifica inclusa nel test Socket.IO. Il registro delle azioni usa le diciture riconosciute dal renderer seduto.

## Reazioni al tavolo

Il client 7 con `VITE_PZ_EMOTE_7=1` usa il socket di gioco già autenticato. Per i tavoli classici il server deve avere `PZ_EMOTE_7=1`. Senza questa conferma il menu rimane nascosto. Per i quattro tavoli del Lounge resta in uso il canale nativo `lounge:emote` con i propri limiti. Nessuna tabella aggiuntiva.

- `client:gesti-7` con valore nullo conferma la disponibilità. Un oggetto con `tavolo` e `gesto` richiede una delle dodici reazioni codificate in `src/lounge/protocol.ts`.
- Il server determina l'identità dal socket e verifica il posto attuale. Accetta al massimo una reazione ogni quattro secondi per account nel processo, anche dopo aver cambiato socket. Nessun campo libero è ritrasmesso.
- `server:gesti-7` invia tavolo, ID del mittente e nome del gesto ai soli socket presenti. Nei tornei a più tavoli si usa il tavolo attuale del partecipante. Gli osservatori del torneo non ricevono gesti. Per le stanze contro bot il solo destinatario è l'utente connesso.
- L'invio è volatile. La coda della partita, le carte, il tempo del turno, i premi e le scritture sul wallet non vengono coinvolti. In caso di congestione è preferibile perdere un gesto.
- Collaudo eseguito con `npm run build` e dipendenze di test locali. `src/tests/gesti.test.ts` verifica il cambio di connessione e la separazione fra due tavoli reali di un torneo con dodici iscritti. Non è stato eseguito alcun rilascio o intervento sul database di produzione.

## Ripresa dopo interruzione · allenamento

Uso opzionale con Node 22.13 o successivo dotato di `node:sqlite`. La versione di prova è Node 24. Non sono state aggiunte dipendenze. Con `PZ_LOUNGE_7=practice` indicare in `PZ_LOUNGE_DB` il percorso assoluto di un file nuovo con suffisso `.sqlite` su volume privato persistente. Esempio di percorso per un ambiente isolato `/data/allenamento/lounge.sqlite`. Directory di proprietà del solo processo, con permessi 0700, cifratura a riposo del volume e file 0600. Il salvataggio contiene la mano privata, il mazzo ancora da distribuire e i nomi dei giocatori in corso. Escludere il volume da log, esportazioni e percorsi pubblici.

- Una sola istanza per file, filesystem locale con blocchi SQLite. Il riavvio deve chiudere il processo precedente prima dell’apertura del nuovo. Un volume sbagliato, un doppio proprietario o uno schema incompatibile interrompono l’avvio. Nessun ripiego silenzioso su tavoli vuoti.
- Le conferme sono successive al commit della mano. Le variazioni di stack restano controllate dal motore e dal secondo controllo di quadratura nella transazione. L’ultima uscita rimuove il tavolo. La cache delle conferme conserva al massimo le ultime 4.096 azioni utente, con eliminazione di quelle più vecchie di un giorno all’apertura e alle scritture. Le conferme conservano ID e impronta, senza carte o nome.
- Al riavvio torna l’ultima azione accettata. Lo stesso giocatore recupera la vista privata tramite il normale accesso. I posti risultano inizialmente disconnessi. In una mano il tempo riparte dall’ultima azione con almeno il normale turno, anche se il browser aveva già visualizzato alcuni secondi in meno. Il periodo fra l’ultima conferma e la ripresa non fa avanzare i bui del torneo.
- Non impostare il file con `economia-test`. Il percorso è rifiutato. Nessuna scrittura di questo adattatore entra nel ledger. Per disattivarlo chiudere i tavoli e arrestare il processo, conservare il volume protetto e rimuovere la variabile prima di un nuovo avvio. Evitare di ripristinare copie obsolete durante una partita.

`src/tests/lounge-ripresa.test.ts` esce senza l’arresto ordinato durante una mano privata di Omaha con Time Bank già in corso. Ripristina la partita simulando 32 minuti di fermo e confronta separatamente le due viste. Verifica inoltre la chiusura del tavolo, l’invio duplicato, il rifiuto del secondo processo e delle Z Coins e il livello di un Sit & Go. Su versioni senza il modulo nativo questi test sono esclusi. La validazione su un volume gestito resta necessaria prima del rilascio.

## Comitive e partite parallele

Con `practice` si può configurare `PZ_LOUNGE_ISTANZE`, intero da 1 a 8 per ciascuna delle quattro postazioni. Valore iniziale 1. Il limite è logico e va misurato sull'hardware di destinazione. Al massimo 32 partite nello stesso processo. Il server rifiuta valori superiori a 1 quando si usa l'adattatore economico. Non ci sono processi aggiuntivi o modifiche ai saldi.

La bacheca conserva i quattro ingressi, sceglie in ordine il proprio tavolo, una partita pubblica con posti oppure una osservabile. Espone gli altri tavoli pubblici in `altre` e la facoltà di crearne un altro in `nuova`. I gruppi privati non figurano tra le alternative. La verifica del codice restituisce il tavolo preciso, da confermare col relativo ID. Ogni partecipante può occupare un solo posto. La serializzazione delle richieste resta per postazione. Un'interruzione di archivio può quindi sospendere più partite della stessa specialità. Le reazioni, il pubblico e le carte sono separati per UUID.

Per l'allenamento con volume, il primo avvio aggiunge la tabella `parallele`. Le sessioni esistenti in `tavoli` mantengono dati e chiavi. In presenza di repliche attive la revisione SQLite passa a 2 nella stessa transazione. Questo impedisce al server precedente di ignorare una partita attiva. Ritorna a 1 alla chiusura dell'ultima replica. Prima di ridurre il limite o ripristinare il codice precedente, terminare le sessioni e fermare l'unico processo. Non modificare la revisione manualmente.

Verifiche locali con 24 identità divise fra otto partite, due gruppi privati, scadenze dei turni, riavvio e riduzione della capienza. Controllati anche invio selettivo dei gesti, spettatore sulla seconda partita e riepiloghi tramite Socket.IO. La prova logica non stabilisce un limite di utenti per Railway.

## Tavoli con invito personale

In allenamento la bacheca espone `catalogo.secondiInvito`. Il titolare può scegliere `privata: true, soloInvitati: true` alla creazione. La modalità è facoltativa, solo in fiches e assente dal catalogo con contabilità abilitata. I tavoli precedenti restano pubblici o privati con codice.

1. Il client verifica l’amicizia tramite il canale abituale. L’host invia `autorizza` con ID partita, destinatario e UUID della richiesta. Il server accetta dal solo titolare e non riceve importi. Il permesso dura al massimo 120 secondi e non prenota il posto. La lista è limitata a 12 destinatari distinti per tavolo.
2. Il codice passa nel canale privato tra i due amici. Il server non trasmette rubrica, permessi o codice agli altri partecipanti. Verifica sia la consultazione che la richiesta di sedersi, usando l’identità della connessione e l’orologio del processo. La semplice conoscenza del codice è insufficiente.
3. Il destinatario sceglie il proprio ingresso. L’autorizzazione si consuma con il posto. L’host può fare `revoca` sul riferimento preciso, anche dopo aver ricevuto la risposta dell’amico, finché l’amico non si è seduto. Una revoca per un riferimento vecchio non annulla un invito più recente.
4. Le autorizzazioni decadono anche al cambio di host e all’avvio di tornei e Sit & Go. L’eventuale copia locale in SQLite è soggetta alla stessa scadenza. Nessun aggiornamento dello schema. Per tornare a un server che non conosce questa regola chiudere prima i tavoli su invito. Evitare versioni miste o la modifica manuale dei salvataggi.

L’identità autorizzata può entrare anche se il messaggio privato non è arrivato, purché conosca il codice e il permesso sia valido. Il servizio non importa il grafo degli amici. Il client tenta il ritiro se il messaggio fallisce o l’invito è rifiutato. Se il collegamento è interrotto rimangono la verifica dei permessi pendenti e la scadenza lato server. Nessun permesso è trasferibile. Il codice non è una credenziale dell’account.

La suite in `src/tests/lounge-inviti.test.ts` copre anche due ingressi simultanei sull’ultimo posto, con importi diversi e controllo della somma degli stack.

Quando la consultazione privata ha successo, il server conserva sul socket soltanto l’ultimo riferimento della consultazione e il riepilogo già inviato. L’evento `lounge:admission` aggiorna i posti disponibili o comunica la perdita dell’accesso prima della conferma. Non contiene carte, nomi, codici o riferimenti di altri inviti. Dopo una disconnessione occorre ricontrollare il codice. Il comando di ingresso verifica il permesso anche se l’evento non è stato consegnato.

## Bacheca e piazzamenti dei tornei di allenamento

Solo una Poker Lounge di allenamento espone `catalogo.circuito`. Il valore è `sessione` nel processo senza disco e `volume` con `PZ_LOUNGE_DB`. Non occorrono nuove variabili. I client precedenti continuano a usare i quattro tavoli. Il percorso Z Coins di collaudo resta separato.

- Un socket autenticato libero può richiedere `lounge:standings` con `true`. La risposta comprende Sit & Go e tornei pubblici aperti o in gioco e solo i risultati dell'account autenticato. Per chiudere la sottoscrizione si usa `false`. Chi prende posto viene scollegato dalla bacheca, senza intaccare il canale di gioco.
- `lounge:events` invia agli iscritti le variazioni della lista pubblica. Prima della partenza si vedono posti e condizioni. Durante la gara gli stack in classifica sono quelli di inizio mano, consolidati dopo il conteggio. Le parità condividono la posizione e sono ordinate per posto. Nessuna carta coperta, codice privato o UUID degli iscritti. Restano obbligatori i normali controlli su ingresso e osservazione.
- Gli eliminati nella stessa mano sono ordinati per stack di inizio mano, condividendo la posizione a parità di stack. Al vincitore spetta il primo posto. La riga personale riporta modalità, arena, ora, posizione, pari merito e numero di partecipanti. Non conserva il nome del tavolo o degli avversari e non attribuisce ricompense.
- Il volume SQLite privato crea la tabella additiva `risultati` con indici. La scrittura avviene insieme alla partita nella stessa transazione. Sono ammessi al massimo 12 piazzamenti per utente, 4096 totali. Le righe di almeno 30 giorni sono escluse dalla lettura e rimosse all'avvio o alla successiva scrittura. Senza volume i limiti sono identici e i risultati scadono anche al riavvio. Per tornare alla build precedente conservare il volume, senza cancellare tabelle.

Verifiche locali in `src/tests/lounge-circuito.test.ts` e `src/tests/lounge-socket.test.ts` su privacy tra utenti, parità, esclusione dei tavoli riservati, conteggio dopo il fold, iscrizione e uscita dalla bacheca, capienza, scadenze e riavvio dopo un all-in. Suite completa di 180 prove superata, inclusa la compilazione. Nessuna migrazione remota.

### Uscita dopo lo showdown

La vista della mano conclusiva conserva soltanto nome al tavolo, posto, identificativo e stack dei finalisti per ricostruire il risultato finché la sala esiste. Dopo un'uscita cambia il numero di posti occupati, ma l'ordine di uscita non cancella il nome del vincitore dal resoconto. Il criterio per mostrare le carte è invariato. Questi dati aggiuntivi non finiscono nella classifica pubblica o nello storico privato. TypeScript e sette verifiche mirate della Lounge superati. Riscontro anche con due browser, uscendo prima con il vincitore e poi, in un'altra partita, con il secondo classificato.

## Tavoli classici e Twister · ripresa 7

Il server invia `resumeSeat: true` nel benvenuto autenticato. Per un ingresso confermato il client sceglie un nuovo `accessId` UUID v4. L’eventuale rientro usa `client:resume-seat` con i soli campi `variant` e `accessId`. Il profilo viene sempre dal canale autenticato. Vale per quella partita, su quel processo. Nessun recupero di denaro attraverso questo evento. Risposte ammesse:

- `ok` dopo la nuova vista privata. Identico moltiplicatore, iscrizione e tempo del server. Se disponibile entro i 90 secondi di cortesia, il Twister rimanda anche il risultato.
- `wait` durante una richiesta in corso. Il client può ritentare la sola ripresa.
- `gone` per dati incompatibili, posto assente, partita sostituita o riavvio. Il client deve mostrare la scelta di un nuovo ingresso.

Il riferimento non contiene l’identità e non sostituisce l’autenticazione. Il vecchio canale riceve `server:seat-moved`. I movimenti di gioco e l’uscita spettano al solo canale proprietario del posto. Il server rifiuta importi non interi, fuori fascia e varianti sconosciute prima di aprire una nuova sessione. I vecchi client possono ancora usare l’ingresso senza riferimento ma non godono della nuova protezione al rientro. Distribuire prima il server, poi il client. Nessuna modifica alle tabelle o alle autorizzazioni. Non configurare più processi indipendenti sullo stesso wallet. La riconciliazione all’avvio è ancora globale.

La sonda `/readyz` risponde 503 mentre si svuotano gli ingressi. I segnali SIGTERM e SIGINT attendono il completamento delle aperture in corso e delle chiusure cash e Twister. Se l’accredito non viene confermato il messaggio chiede di controllare i movimenti. Il normale controllo `/health` resta disponibile. `PZ_MATCH_HOST` opzionale limita l’ascolto, nei test solo 127.0.0.1. La suite `src/tests/server-rientro.test.ts` usa il vero processo, identità sintetiche e HTTP locale, compreso lo spegnimento durante un ingresso. Per verificare token, ledger e tempi del servizio reale occorre un ambiente di collaudo autorizzato.

## Tavoli del Journey con verifica del livello

Opzione di prova separata. In assenza di `PZ_VIAGGIO_7` restano le 25 ambientazioni della versione aperta. Per il collaudo con livelli attivare `PZ_LOUNGE_7=practice` e `PZ_VIAGGIO_7=livelli`, insieme a `VITE_PZ_LOUNGE_7=1` e `VITE_PZ_VIAGGIO_7=1` nel client. Una configurazione incoerente con il collaudo economico viene rifiutata. L'avvio non modifica il database.

- La bacheca espone `catalogo.tappe` con i requisiti per tutte le 41 destinazioni. Prima di ogni cambio curva rigenerare `src/journey/tappe.ts` con `node --import tsx strumenti/pz7/soglie-lounge.ts` dal client. Il generatore confronta ogni ID col renderer e verifica gli XP subito prima e al raggiungimento del livello. Distribuire insieme registro e curva. In questa versione le arene non sono in vendita.
- L'host raggiunge la tappa tramite Zeta Prestige. Per una nuova creazione il Match Server identifica il creatore dalla connessione verificata e legge solo il campo `wallets.zeta_prestige` di quell'utente con la sua sessione e le RLS già in uso. Nessun segreto di servizio. Una verifica condivisa per cinque secondi sullo stesso collegamento, scadenza della richiesta a tre secondi. Nessun numero inviato dal client vale come diritto. Se gli XP non sono disponibili resta Zeta Nexus.
- La verifica è nella coda del proprietario, fuori da quella della sala. Lo stesso comando riconosciuto dalla ricevuta non ripete la lettura. Credenziali, richieste e XP non sono inclusi nei dati della partita. L'ospite entra con le regole del tavolo, senza acquistare né sbloccare nulla. Un nuovo tavolo creato dallo stesso ospite è soggetto al controllo ordinario.
- Per disattivare la prova togliere la variabile prima delle nuove creazioni e riavviare in modo ordinato. Un archivio di allenamento già esistente accetta le 41 tappe note per completare sessioni iniziate. La modalità preesistente con 25 arene aperte non è adatta a una distribuzione con livelli riservati.

Collaudo locale con API di identità e progresso di prova su loopback. `src/tests/lounge-viaggio.test.ts` copre le 41 soglie, indisponibilità e disconnessione durante la verifica, conferma idempotente e accesso temporaneo. Compilazione e 184 prove riuscite. Nessuna chiamata a Supabase reale, modifica di policy, migrazione o distribuzione.

## Rientro da Amici e dal Plaza

Il Match Server annuncia `promemoria` in `server:lounge-capabilities`. Un socket passivo invia `lounge:my-seat` con valore nullo. Solo quel socket riceve `lounge:my-seat-update` iniziale e le variazioni. Il destinatario è quello autenticato. Nessun identificativo arbitrario è accettato. Il valore è nullo oppure contiene nome del tavolo, numero di sala, arena, modalità, variante, visibilità, occupazione, stato, ruolo di chi ospita, dispositivo collegato ed eventuale uscita a fine mano. Il codice del tavolo, le carte, le fiches, il token e l'identità di chi gioca restano fuori dal promemoria. L'ascolto non prolunga il posto di una persona assente. Scompare alla disconnessione o al passaggio alla vista di gioco.

Nella nuova apertura di `lounge:watch` il client invia `{schermo, trasferisci: false}` con un identificativo temporaneo per la pagina. Con un posto attivo su uno schermo diverso il server risponde `conferma`, senza cedere il tavolo. Solo la scelta esplicita di trasferire invia `trasferisci: true`. La riconnessione dell'identico schermo torna alla stessa sessione. Il socket sostituito non può riprendere il controllo a seguito di una risposta tardiva. L'identificativo non autorizza alcuna operazione tra utenti diversi. Le aperture nulle della versione precedente mantengono il comportamento originario.

In `src/tests/lounge-socket.test.ts` sono verificati isolamento del tavolo privato, rigetto di ID forniti dal lettore, abbandono e svuotamento del promemoria, passaggio esplicito, ripresa dello stesso schermo, conferma delle carte dello stesso giocatore e conservazione dello stack.

## Verifica della linea mobile e ricevute

Solo la Lounge attiva dichiara `riscontro: true` in `server:lounge-capabilities`. Il nuovo `lounge:sync` è riservato al socket di controllo. La richiesta contiene la revisione dell'ultimo quadro personale o null ed eventualmente l'UUID del comando di cui manca conferma. La risposta indica se è stato necessario aggiornare il quadro e può restituire l'ID del tavolo per una ricevuta propria già registrata. Un riferimento altrui e un riferimento assente hanno lo stesso esito. Nessuna ricerca per ID utente o codice stanza.

Il controllo legge la revisione in memoria e il registro delle ricevute già usato per l'idempotenza. Un'operazione non confermata può essere ancora in corso. L'assenza di ricevuta non autorizza a riemettere una mossa. Nessun aggiornamento dello stato della partita, della presenza, dei limiti del posto, del tempo o dei saldi. Solo in caso di disallineamento viene proiettato di nuovo il quadro personale al richiedente. Vale il limite del canale già applicato agli altri comandi.

Il nuovo client controlla di norma dopo 2,2 secondi in mano e 5,5 in attesa con un posto. Il controllo è sospeso in background. Dopo due risposte mancate riapre il canale con la stessa identificazione dello schermo e l'autenticazione ordinaria. Il tempo del tavolo continua a scorrere. Nessuna pausa tattica, riserva automatica o modifica del motore. I client precedenti ignorano le aggiunte. Per il rollback è sufficiente rimuovere l'annuncio della capacità e riavviare solo dopo la normale procedura di chiusura. Nessuna nuova variabile o migrazione.

Verificati su loopback il riconoscimento di una ricevuta, l'isolamento, il controllo dei campi, l'assenza di nuovi pacchetti di gioco se la revisione coincide e il riallineamento selettivo. In due browser reali su un tavolo privato Omaha sono stati scartati l'aggiornamento e la conferma del Time Bank, poi un call prima della consegna. L'utente ha ricevuto la conferma della sola riserva ed è rientrato con lo stesso turno. Il server ha ricevuto solo il successivo call esplicito. Suite completa di 184 test con i database di collaudo locali.

## Arresto della sola Lounge se manca il volume

Funzione facoltativa per la sala di allenamento. Non richiede chiavi nuove, migrazioni Supabase o un servizio esterno.

1. Preparare una directory privata e un solo processo con accesso al file. Impostare `PZ_LOUNGE_7=practice`, il percorso assoluto `PZ_LOUNGE_DB` con estensione .sqlite e, se si desidera vincolare il volume, `PZ_LOUNGE_VOLUME`. Esempio di etichetta locale non segreta `lounge-prova-01`, 3–64 lettere minuscole o cifre, con punto, trattino o sottolineatura dopo il primo carattere. Primo avvio con `PZ_LOUNGE_RIPRESA=0`. L'etichetta si registra una volta in `volume_lounge`, anche su un archivio preesistente già verificato e salvato a processo spento. Serve a intercettare lo scambio accidentale fra due archivi validi. Una copia dello stesso archivio mantiene la stessa etichetta.
2. Dall'avvio successivo impostare `PZ_LOUNGE_RIPRESA=1` e mantenere l'etichetta. File mancante o vuoto, formato errato o etichetta diversa fermano l'avvio. Un archivio già marcato richiede l'etichetta anche in modalità iniziale. Per riaprire gli archivi precedenti senza marcarli, lasciare assente `PZ_LOUNGE_VOLUME`. Su Linux usare un file normale privato, ad esempio 0600, appartenente al processo. Niente collegamenti simbolici o fisici, sovrascritture a caldo, repliche o manutenzione sul file aperto.
3. Controllare separatamente `GET /readyz/lounge`. Risponde 200 con `{"pronto":true}` se la sala è attiva e disponibile. Con sala spenta, indisponibile o in arresto restituisce 503 con `{"pronto":false}`. Mantenere `/readyz` come sonda generale del Match Server.
4. In caso di perdita o sostituzione del file, modifica dei diritti o errori SQLite gravi in scrittura, il servizio blocca le azioni e i timer. I partecipanti ricevono una volta `lounge:paused` senza dati. Anche gli utenti che tentano di entrare ricevono l'avviso. Correggere il guasto a processo fermo, verificare archivio, volume, spazio e file di ripristino SQLite, poi riavviare con ripresa obbligatoria. Ripresentare il file al processo ancora attivo non riapre la sala. Evitare di inizializzare una nuova base per aggirare un errore o cancellare manualmente il journal.
5. Il controllo delle 41 scene all'ingresso resta legato a `PZ_VIAGGIO_7=livelli` e alla soglia dell'host. Il salvataggio e il caricamento accettano qualsiasi tappa del registro già assegnata alla partita, anche se il catalogo dei nuovi tavoli torna a 25. Prima di tornare a un eseguibile precedente far concludere tutte le partite che richiedono funzioni nuove. Mantenere una copia chiusa del volume e la relativa configurazione.

Verifiche in locale con processo isolato, doppio browser touch e due profili sintetici. Il distacco del file durante Omaha a Gold Coast ha oscurato entrambe le mani. Il processo ha mantenuto la sonda generale disponibile. Alla ripartenza entrambi i client hanno ritrovato il proprio posto, le quattro carte private, il Time Bank e il piatto. Call e Check nuovamente disponibili. Nessun movimento di valuta.

## Piatti conclusi e somme non chiamate

Il messaggio del tavolo può includere `settledPots` a mano conclusa. Ogni voce contiene soltanto l'indice, l'importo e l'indicatore `uncalled`. Il campo è omesso quando la somma dei piatti non coincide con quella degli accrediti, ad esempio dopo una trattenuta. Il client può sempre mostrare gli accrediti originali. Nei club i dettagli seguono la stessa conversione delle altre quantità in chip. Il server continua a fornire gli identificativi dei vincitori in `winnerIds` e la provenienza di ogni importo complessivo in `payouts.fromPots`.

Il dettaglio non trasmette carte, partecipanti a un piatto o stato di gioco interno. Nessuna modifica al motore, ai saldi o alla ripartizione. Verifiche su Omaha a tre, pareggi, bui decimali, fold e trattenuta. I test del client in strumenti/pz7/collaudo/sala.test.mjs esercitano anche la registrazione di una mano a tre su PostgreSQL temporaneo con la copia locale di questo ramo.

## Nuova lettura del livello dopo una sessione lunga

Richiede il controllo per livelli e un client che segnala `ripresaViaggio: true` nell’apertura. Solo dopo un 401 nella lettura del livello dell’host, il Match Server emette `lounge:journey-refresh` con un riferimento casuale monouso. Il browser usa la propria sessione corrente per un secondo collegamento autenticato, dedicato alla conferma. La credenziale rimane nel normale handshake. Non compare tra i comandi del tavolo, le ricevute o i campi persistenti.

La conferma ha una finestra di 3,2 secondi, richiede lo stesso account e viene cancellata alla perdita del canale originale. Il collegamento breve termina prima dell’accoglienza, senza posto, abbonamenti o movimenti. La lettura riprende una sola volta con le normali regole del giocatore. Rifiuto 403, soglia insufficiente, risposta malformata o interruzione non danno accesso. Le conferme non modificano il livello, non estendono una mano e non riguardano chi entra con un invito. Le versioni precedenti conservano il rifiuto se la sessione è scaduta.

La prova in `src/tests/lounge-viaggio.test.ts` usa il processo Match, un servizio d’identità locale e quattro account. Verifica sia la nuova verifica positiva sia account diverso, codice già consumato, client precedente e permesso negato.

## Processo separato di allenamento

Per una prova multiplayer isolata si può avviare soltanto la Lounge con `npm run start:lounge` (Node 24, dipendenze del progetto). Il normale `npm start` continua ad avviare il Match Server completo. L'allenamento usa lo stesso motore, i limiti e il protocollo della Lounge, con fiches senza valore. Non carica il gestore economico, la riconciliazione dei tavoli ordinari o gli scheduler. Non conosce i posti degli altri servizi, quindi non certifica l’esclusività di un posto tra processi diversi. Usare account di collaudo e tenere separati i volumi.

| Impostazione del processo | Condizione |
| --- | --- |
| `PZ_LOUNGE_7` | `practice` obbligatorio |
| `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` | Origine HTTPS dell'ambiente di collaudo del client, sola chiave pubblicabile o anon. Le autorizzazioni della sessione rimangono in vigore |
| `PZ_LOUNGE_ORIGINI` | Elenco delle origini HTTPS esatte dei browser, separate da virgola, senza percorsi, slash finale o jolly |
| `PZ_LOUNGE_DB`, `PZ_LOUNGE_VOLUME` | Percorso SQLite assoluto su volume persistente riservato e identificatore stabile del volume. Un solo processo scrittore |
| `PZ_LOUNGE_RIPRESA` | `0` solo all'inizializzazione, poi `1`. Non azzerare in caso di errore di montaggio |
| `PZ_LOUNGE_ISTANZE` | Da 1 a 8 per postazione, 1 di base |
| `PZ_VIAGGIO_7` | Facoltativo, `livelli` per la verifica del prestigio dell'host |
| `PZ_MATCH_HOST`, `PORT` | Ascolto 0.0.0.0 porta 3001 di base. HTTP solo su localhost o 127.0.0.1 se l'ascolto è locale |

Creare un ambiente minimo separato. Il processo rifiuta i segreti del Match Server, le variabili economiche della Lounge di test e le chiavi Supabase di servizio. Convalida l'identità come il Match Server e visualizza solo il nickname del profilo o «Giocatore». Non usa il prefisso dell'email. Il controllo dei livelli è una lettura dell'XP sotto la sessione dell'host. Non servono migrazioni Supabase. Il file SQLite, inclusi i dati di recupero delle partite, deve restare privato.

Esporre solo tramite TLS con upgrade WebSocket e intestazione Origin preservata su `/allenamento-7/socket.io/`. Le sonde GET o HEAD `/health`, `/readyz` e `/readyz/lounge` espongono solo servizio, unità e disponibilità. Un 503 nelle ultime due esclude il processo dagli ingressi. Al primo avvio isolato verificare la creazione del volume, abilitare la ripresa, riavviare e verificare le sonde prima di aprire l'accesso ai collaudatori. Per la prova mobile usare un'origine di servizio diversa dal Match Server con `VITE_PZ_LOUNGE_7=practice` e `VITE_PZ_LOUNGE_URL`. I collegamenti di cassa, Club e Twister continuano a usare il loro indirizzo consueto.

Per tornare indietro chiudere gli ingressi, attendere la fine delle partite, rimuovere entrambe le variabili client e rigenerare il client. Arrestare con SIGTERM e conservare il volume. Non copiare le partite della prova in ambienti con saldi. Nessun servizio esterno è stato avviato.

`src/tests/lounge-isolata.test.ts` avvia un processo su loopback con archivio temporaneo, identità sintetiche e WebSocket reali. Controlla rifiuto delle origini non autorizzate, separazione delle valute, identità senza nome, due stack diversi, ripresa dopo arresto, sole letture del profilo e del livello. Una sessione browser con due telefoni emulati ha verificato anche la riconferma di un livello scaduto.

## Tavolo 4 · avversari automatici di allenamento

Solo con `PZ_LOUNGE_7=practice` si può configurare anche `PZ_LOUNGE_BOT_7=practice`. Vale per il processo autonomo e per quello integrato. Altri valori espliciti bloccano l’avvio. Nessuna opzione aggiuntiva per il client. Senza questa capacità il catalogo omette `massimoBot` e la creazione con `bot` è rifiutata. I tavoli precedenti mantengono le loro regole.

- Ring Game privato al quarto banco, Hold’em NL o Omaha PL. Da uno a cinque posti automatici, al massimo la capienza meno uno. Per sole persone si omette il campo. Nessun accesso a saldi, premi, classifiche o profili personali.
- Ogni avversario usa l’ingresso iniziale dell’host in fiches di allenamento. Il server tiene conto delle fiches aggiunte e ritirate, senza acquisti o rientri automatici. L’invitato umano sceglie in modo indipendente. I posti automatici sono riconoscibili prima dell’ingresso e durante il gioco.
- Gli ID sono riservati alla singola partita. Il gestore dei turni usa le strategie già presenti nel gioco e attende 900 ms. Non passa alla strategia carte altrui né il mazzo. I bot non usano il Time Bank e non possono ricevere la gestione del tavolo. I posti eliminati restano visibili fino alla fine della pausa per lo showdown.
- Se tutti si scollegano, il server termina la mano corrente e non ne distribuisce un’altra senza almeno una persona pronta. All’uscita dell’ultima persona il tavolo si chiude. Dopo un riavvio su volume, anche con la capacità ritirata dal catalogo, si completa la partita salvata alle regole iniziali.
- Verificato con `src/tests/lounge-bot.test.ts` e la build completa su Node 24, compreso il recupero dei turni in SQLite e la separazione fra due partite private parallele. Nessuna modifica al motore.

## Giocare nel punto di ingresso di L1

Il processo di allenamento con `PZ_LOUNGE_7=practice` e `PZ_VIAGGIO_7=livelli` espone al client anche `catalogo.banchi`. I quattro ID `poker-lounge-1` … `poker-lounge-4` appartengono rispettivamente ai banchi Hold’em, tornei, Omaha e privato. Non sono destinazioni del Journey. Restano 41 soglie e 41 ID con un diritto di creazione verificato sul prestigio dell’host.

Il comando di creazione usa il campo `regole.arena` già esistente. `regole` verifica la corrispondenza esatta fra postazione e sede prima di saltare la lettura del prestigio per il solo banco di origine. La stanza continua ad avere ID, codice, capienza, regole di accesso e posti propri. Non si può entrare in una partita riservata tramite il solo ID della scena, né cambiare le regole del banco, né trasformare la visita in uno sblocco. L’archivio SQLite degli allenamenti conserva la sede come le altre proprietà della stanza. Nessuna modifica di schema, di portafoglio o di regole di gioco.

Distribuire prima il client compatibile con le WebP di L1 e `VITE_PZ_VIAGGIO_7=1`. Per disattivare la creazione in sala togliere il flag server dei livelli. Come per le 41 destinazioni, permettere ai tavoli già aperti di terminare prima di tornare a un binario che non conosce gli ID. Non cancellare l’archivio.

Prove in `src/tests/lounge-viaggio.test.ts` su tutti e quattro i banchi, disattivazione e tentativi con numeri scambiati. Al banco 4 un client in vista leggera e uno WebGL hanno condiviso la stessa mano Omaha con ingressi da 3.050 e 4.950 fiches e due posti automatici. Nessun accesso al prestigio e nessuna chiamata economica.
