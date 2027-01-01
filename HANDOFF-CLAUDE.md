# Poker Zeta · Passaggio di consegne del 31 dicembre 2026

**Stato** — R11.11 salvata. Nessuna autorizzazione attuale a pubblicare, aggiornare i servizi, eseguire migrazioni o modificare main. Il ramo codex/pz-r11-handoff in entrambi i repository aggiunge soltanto questa nota alle rispettive versioni R11.

## Punti di ripresa GitHub

| Repository di Ocicc273 | Ramo | Commit del codice | Uso |
|---|---|---|---|
| Poker-Zeta | codex/pz-r11-world-polish | 5d76da408362e40398117a20c9cf719e13bb9489 | Client completo, stessa revisione di main al salvataggio |
| Poker-Zeta | codex/pz-r11-world-src | 68196d2e9854513c9e6ed2d51105c1aae022a463 | Sorgenti separati del World. Il client serve public/pz6. Evitare il merge dell'intero laboratorio nel client |
| poker-zeta-server | codex/pz-r11-server | 2042335baf87ab46185d148966fee71e068ae73e | Servizio di prova e test R11. Il main server resta c89575d1. Confrontare prima di qualsiasi rilascio |
| Poker-Zeta | codex/pz-xp-wip-handoff | 55fb1b4ad5f4eea3ccb5f06a8c80fef2d48dca9e | Sei file locali del ramo storico, script SQL, funzione progress e test |
| poker-zeta-server | codex/pz-xp-wip-handoff | eea0c9191eba31663ea5526e14e33725e461f448 | Nove file locali del ramo storico, osservazione della partecipazione e collegamento ai tavoli |

I due backup XP si basano rispettivamente su 585eda06 e 92e79b3 di ottobre. Sono incompleti e non validati. Usare git diff fra base e backup, verificare gli accrediti idempotenti in isolamento e recuperare solo le parti necessarie. Non applicare automaticamente gli script di attivazione. Le copie di lavoro originali restano intatte.

## Ultime modifiche e prove già disponibili

- R11 comprende correzioni delle arene, caricamento, audio, maschere, cocktail, fiches e Journey. Tappe iniziali Nexus Arena, Arena Zeta, Taranto. Orbita 3D resta un prototipo separato.
- PZ Street usa i tre banner ufficiali 3:1. Integrate le Art Original, compreso Klauz. Giarack e Zena starter, 48 ricompense e sei premium. Prezzi solo indicativi, pagamenti disattivati.
- Ritirato Hoopz. Compatibilità con vecchie ricevute, ripiego su Giarack, Boomz a Los Angeles. Mantenuti i diritti impliciti degli account precedenti. Verificare quelli prossimi alla soglia temporale prima di cambiare questa regola.
- Aggiornati avvio e politica di sicurezza del World. Edizione r11-street-307e3be-1. Ultima sessione di sviluppo con build di produzione, TypeScript, 1.421 risorse controllate e 214 test server superati. Nessuna nuova build durante il salvataggio.
- Nel client consultare R11-STATUS.md, docs/R11/rilascio/README.md (18 schermate), docs/R11/blocco-11.tsv e strumenti/pz7/r11*.diff. In Persistent i bundle di recupero incrementali e le prove sono sotto /workspace/PZ6-Samsung/R11. Le relative basi sono necessarie per il ripristino.

## Limiti di visualizzazione e attività aperte

- Klauz, Warden, Bluffo, Maritza, Zahir, Boomz e Queenz dispongono di Art Original ma mancano i GLB giocabili. Evitare modelli sostitutivi e l'equipaggiamento senza rig.
- Londra conserva una campata sensibile alle viste estreme. A Hong Kong due edifici di Wan Chai appaiono invertiti. Ricontrollare il mix di Macao, le mani multiple a Blackjack e la leggibilità mobile. Il caricamento di Zeta Royale rimane variabile.
- Chromium mobile emulato e desktop. Nessuna misura fisica sul Samsung S26 Ultra, nessuna garanzia di 120 FPS. Verificare preview, Boutique 3D, inviti, login, registrazione, ripresa profilo e partita fra due utenti reali. I flussi autenticati locali usavano servizi simulati.

## Connessioni e configurazione per un futuro deploy

- [Progetto Lovable esistente](https://lovable.dev/projects/709c1dbf-88ce-466e-95f0-4c6440165c95) e [preview](https://id-preview--709c1dbf-88ce-466e-95f0-4c6440165c95.lovable.app). Ultima lettura del connettore con codice 5d76da40 e produzione 5bbc628f. Verificare di nuovo le due revisioni prima di pubblicare. Il proxy Cloud ha impedito la verifica visuale diretta della preview e di Railway. L'estensione permanente dei domini è stata rifiutata. Nessuna prova di un guasto di Railway.
- Il client usa https://poker-zeta-server.onrender.com in src/lib/match-server.ts. Ultimo controllo HTTP 200 da /health e negoziazione Engine.IO riuscita. Prima risposta in circa 26 s. Non dimostra quale revisione sia in esecuzione. Verificare origine consentita, WebSocket, riconnessione e versione server. Non puntare alla cieca al vecchio Railway.
- Supabase risultava attivo, Auth settings HTTP 200. Utente senza sessione e radice REST anonima HTTP 401. Verificare sessione valida, conferma email, URL di ritorno, RLS e lettura del profilo con due account di test. Non disabilitare RLS.
- Client con lockfile del progetto, npm ci e npm run build. Configurare VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY. Controllare il manifesto public/pz6/SHA256SUMS.txt. Non inserire chiavi riservate nelle variabili VITE.
- Server Node 22 o superiore, npm ci, npm run build e npm start. Confrontare PORT, origini, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY e credenziali server con il gestore dei segreti esistente. Verificare DATABASE_URL o PZ7_DATABASE_URL e i flag di persistenza appropriati al servizio. Tenere separati collaudo, visitatori e produzione. Nessuna chiave nel repository o nei log.
- Prima di ogni futuro rilascio controllare i diff remoti, conservare un rollback, verificare i servizi e ottenere la nuova approvazione del proprietario.
