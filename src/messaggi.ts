/**
 * I messaggi che arrivano a chi gioca, ciascuno con un codice stabile.
 *
 * Il client traduce dal codice. Il testo viaggia ancora, per i client
 * precedenti. I codici sono quelli di `src/i18n/server.ts` nel client: una
 * frase cambiata qui cambia anche là, un codice pubblicato non si riusa.
 */
export const messaggi = {
  NESSUN_TAVOLO: 'Nessun tavolo attivo.',
  NESSUNA_MANO: 'Nessuna mano in corso.',
  MANO_CONCLUSA: 'La mano è conclusa.',
  NON_IL_TUO_TURNO: 'Non è il tuo turno.',
  TEMPO_SCADUTO: 'Tempo scaduto.',
  AZIONE_RIFIUTATA: 'Azione non disponibile.',
  MANO_NON_CONCLUSA: 'La mano corrente non è ancora conclusa.',
  GIOCATORI_INSUFFICIENTI: 'Partita conclusa: non ci sono abbastanza giocatori.',
  MANO_NON_AVVIATA: 'Impossibile avviare la mano: {motivo}',
  ERRORE_AVVERSARIO: 'Errore interno durante il turno di un avversario.',
  ERRORE_TAVOLO: 'Errore interno nella lettura del tavolo.',
  POSTO_ALTROVE: 'Questo posto è attivo su un altro collegamento.',
  LASCIA_PRIVATO: 'Lascia prima il tavolo privato.',
  TWISTER_IN_CORSO: 'Hai un Twister in corso. Finiscilo prima di sederti al cash.',
  TAVOLO_NON_APERTO: 'Impossibile aprire il tavolo.',
  CASH_APERTO: 'Hai un tavolo cash aperto. Lascialo prima di iscriverti.',
  PRIVATO_APERTO: 'Sei seduto a un tavolo privato. Esci prima di iscriverti.',
  TWISTER_NON_RIUSCITO: 'Impossibile iscriversi al Twister.',
  TWISTER_SENZA_USCITA: 'Il Twister si lascia solo alla fine: il buy-in è già iscritto e il premio dipende dal piazzamento.',
  TWISTER_CONCLUSO: 'Twister concluso.',
  TWISTER_DA_VERIFICARE: 'Twister concluso. Verifica il risultato nei movimenti del wallet.',
  USCITA_IN_MANO: 'Non puoi lasciare il tavolo durante una mano. Passa la mano o aspetta che finisca.',
  NESSUN_POSTO: 'Nessun posto attivo da lasciare.',
  RIACCREDITO_DA_VERIFICARE: 'Tavolo chiuso. Riaccredito da verificare nei movimenti del wallet.',
  USCITA_CON: 'Hai lasciato il tavolo con {n} Z Coins.',
  LASCIA_LOUNGE: 'Lascia prima il tavolo della Lounge.',
  ROYALE_APERTA: 'Hai puntate aperte in Zeta Royale. Il fondo si può chiedere quando si chiudono.',
  FONDO_ACCREDITATO: 'Fondo di ripartenza: {n} Z Coins accreditati. Lascia il tavolo e rientra per giocarli.',
  FONDO_NON_DISPONIBILE: 'Fondo non disponibile adesso: si riceve una volta ogni 4 ore, con il saldo sotto la soglia e solo se non sei seduto a un tavolo.',
  FONDO_NON_RIUSCITO: 'Impossibile richiedere il fondo adesso.',
  SERVER_RIAVVIO: 'Il server si sta riavviando.',
  SERVER_IN_RIAVVIO: 'Server in riavvio.',
  INGRESSO_IN_CORSO: 'Ingresso già in corso.',
  INGRESSO_NON_VALIDO: 'Ingresso non valido.',
  VARIANTE_ASSENTE: 'Scegli una variante disponibile.',
  CHIUSURA_IN_CORSO: 'È in corso la chiusura del tuo ultimo tavolo.',
  OMAHA_APERTO: 'Hai un tavolo Omaha aperto. Lascialo prima di sederti al Hold\'em.',
  HOLDEM_APERTO: 'Hai un tavolo Hold\'em aperto. Lascialo prima di sederti all\'Omaha.',
  BUYIN_DA_CONTROLLARE: 'Controlla il buy-in e conferma un importo disponibile.',
  TAVOLI_ESAURITI: 'Nessun tavolo disponibile in questo momento. Riprova più tardi.',
  TWISTER_ESAURITI: 'Nessun Twister disponibile in questo momento. Riprova più tardi.',
  ARENA_BLOCCATA: 'Arena bloccata. Raggiungi il livello {n} oppure sbloccala nello Shop.',
  ARENA_SCONOSCIUTA: 'Arena non riconosciuta.',
  ARENA_NON_VERIFICABILE: 'Progresso non verificabile. Riprova o scegli Nexus Arena.',
  INVITO_TWISTER: 'Ingresso o invito non disponibile. Controlla codice e livello.',
  PREMI_NON_CONFERMATI: 'Conferma premi non disponibile',
  SALDO_INSUFFICIENTE: 'Saldo insufficiente.',
  WALLET_ASSENTE: 'Portafoglio non trovato',
  TORNEO_ASSENTE: 'Torneo non disponibile.',
  TORNEO_SENZA_PUNTO: 'Torneo non disponibile',
  TORNEO_NON_TROVATO: 'Torneo non trovato.',
  TORNEO_RICARICA: 'Torneo non trovato. Ricarica la lobby.',
  TORNEO_APERTO: 'Il torneo non è ancora concluso.',
  TORNEO_SOSPESO: 'Contabilità temporaneamente non disponibile. Partita sospesa, ritento automaticamente.',
  TORNEO_IN_PAUSA: 'Torneo in pausa: sincronizzazione con il server in corso.',
  TORNEO_SALVATAGGIO: 'Salvataggio in attesa. Il torneo è sospeso e riprova automaticamente.',
  TORNEI_ASSENTI: 'Tornei non disponibili. Riprova dalla lobby.',
  TORNEI_NON_PRONTI: 'Il servizio tornei gratuiti non è ancora disponibile.',
  TORNEI_SERVIZIO: 'Servizio tornei non disponibile.',
  TORNEO_COMANDO: 'Comando torneo non valido.',
  TORNEO_NON_VALIDO: 'Torneo non valido.',
  TORNEO_CONFIGURAZIONE: 'Configurazione torneo non valida.',
  TORNEO_RIPRISTINO: 'Ripristino in corso. Attendi il nuovo stato.',
  TORNEO_GIA_IN_CORSO: 'Hai già un torneo in corso.',
  TORNEO_O_RIAVVIO: 'Hai un torneo in corso oppure il server si sta riavviando.',
  TORNEO_AMMINISTRATORE: 'Permesso amministratore richiesto.',
  TORNEO_ORARIO: 'Scegli un orario tra 30 secondi e 30 giorni.',
  ISCRIZIONI_CHIUSE: 'Iscrizioni chiuse.',
  TORNEO_COMPLETO: 'Torneo completo.',
  TORNEO_INIZIATO: 'Il torneo è iniziato: il posto resta tuo.',
  TORNEO_NON_ANNULLABILE: 'Puoi annullare soltanto un torneo non iniziato.',
  TURNO_CAMBIATO: 'Turno scaduto o tavolo cambiato. Attendi lo stato aggiornato.',
  TURNO_NON_VALIDO: 'Turno non più valido: attendi lo stato aggiornato.',
  CHIUDI_PER_ISCRIVERTI: 'Chiudi il tavolo attuale prima di iscriverti.',
  CHIUDI_PER_TORNEO: 'Chiudi il tavolo attuale prima di iscriverti al torneo.',
  AGGIORNA_LOBBY: 'Aggiorna la lobby prima di iscriverti.',
  CLUB_NON_RIUSCITO: 'Operazione Club non riuscita.',
  CLUB_NON_MEMBRO: 'Non sei membro del club',
  TWISTER_VINTO: '{x}× — hai vinto {n} Z Coins',
  TWISTER_SENZA_PREMIO: '{x}× — nessun premio questa volta',
  WALLET_SALDO: 'Saldo insufficiente',
  WALLET_ZCOINS: 'Z-Coins insufficienti',
  WALLET_BUYIN: 'Buy-in non valido',
  WALLET_TORNEO_IN_CORSO: 'Hai gia un torneo in corso',
  WALLET_TORNEO_INIZIATO: 'Il torneo e iniziato: il posto resta riservato',
  WALLET_TORNEO_ISCRITTI: 'Iscritti insufficienti',
  WALLET_TORNEO_ANNULLATA: 'Iscrizione annullata: attendi il prossimo torneo',
  WALLET_TORNEO_COMPLETO: 'Torneo completo',
  WALLET_TORNEO_CONCLUSO: 'Torneo concluso',
  WALLET_TORNEO_NON_TROVATO: 'Torneo non trovato',
  WALLET_PARAMETRI: 'Parametri non validi',
  WALLET_NON_AUTORIZZATO: 'Non autorizzato',
  LOUNGE_RISERVATO: 'Accesso riservato non disponibile.',
  LOUNGE_NOME: 'Scegli un nome da 3 a 40 caratteri.',
  LOUNGE_SOLO_ALLENAMENTO: 'Sono disponibili solo fiches di allenamento.',
  LOUNGE_BOT: 'I bot sono disponibili solo nei Ring Game privati di allenamento.',
  LOUNGE_JOURNEY: 'Le sale Journey usano regole uguali per tutti.',
  LOUNGE_LIMITI: 'Ingresso fuori dai limiti del livello.',
  LOUNGE_TORNEO: 'Il torneo usa stack e tempi uguali per tutti.',
  LOUNGE_CONFIGURAZIONE: 'Configurazione non disponibile.',
  INVITI_TITOLARE: 'Solo il titolare gestisce gli inviti.',
  INVITO_SPENTO: 'Invito non più attivo.',
  INVITO_DESTINATARIO: 'Destinatario non valido.',
  TAVOLO_PIENO: 'Tavolo chiuso o completo.',
  RIENTRO_NON_PREVISTO: 'Rientro non previsto.',
  INVITI_TROPPI: 'Attendi la scadenza degli inviti o revocane uno.',
  INVITO_ATTIVO: 'Invito già attivo.',
  TAVOLO_RISERVATO: 'Tavolo riservato.',
  SERVONO_PRONTI: 'Servono due giocatori pronti.',
  PUNTATA_DA_CONTROLLARE: 'Controlla l’importo della puntata.',
  CODICE_NON_VALIDO: 'Codice non valido.',
  INVITO_PERSONALE: 'Invito personale assente o scaduto.',
  SENZA_RIACQUISTO: 'Questo tavolo non consente il riacquisto.',
  INGRESSO_CONSENTITO: 'Scegli un ingresso consentito.',
  SENZA_POSTO: 'Non hai un posto attivo.',
  PROSSIMA_MANO: 'Attendi la prossima mano.',
  AVVIO_HOST: 'Avvio riservato all’host.',
  ATTENDI_TUTTI: 'Attendi la conferma di tutti.',
  TORNEO_POSTO_RISERVATO: 'Torneo in corso. Il tuo posto resta riservato.',
  RIENTRO_ASSENTE: 'Rientro non disponibile.',
  TURNO_SUPERATO: 'Il turno è cambiato.',
  TIME_BANK_USATO: 'Time Bank già usato.',
  COMANDO_IGNOTO: 'Comando non previsto.',
  CONTROLLA_CODICE: 'Controlla il codice.',
  TAVOLO_ASSENTE: 'Tavolo non disponibile.',
  TAVOLO_IN_CONFERMA: 'Conferma del tavolo in corso. Attendi prima di riprovare.',
  RICHIESTA_ERRATA: 'Richiesta non valida.',
  LOUNGE_IN_PAUSA: 'La Lounge è in pausa.',
  OPERAZIONE_USATA: 'Operazione già usata.',
  TAVOLO_SPENTO: 'Il tavolo non è più attivo.',
  RICONNESSIONE: 'Riconnessione al tavolo in corso.',
  CHIUDI_TAVOLO: 'Chiudi il tavolo attuale prima di entrare.',
  DISPONIBILITA_CAMBIATA: 'Disponibilità cambiata. Controlla la sala.',
  CONTROLLA_POSTO: 'Controlla il tuo posto prima di entrare.',
  SINCRONIZZO_SALA: 'Riprovo la sincronizzazione della sala.',
  ZCOINS_INSUFFICIENTI: 'Z Coins insufficienti.',
  OPERAZIONE_SCADUTA: 'Operazione scaduta o già registrata.',
  LOUNGE_ARCHIVIO: 'Archivio Lounge indisponibile.',
  CONFERMA_MANCANTE: 'Conferma mancante.',
  ATTENDI_SECONDI: 'Attendi qualche secondo.',
  SESSIONE_ALTROVE: 'La sala è aperta in un’altra sessione.',
  OPERAZIONE_ASSENTE: 'Operazione non disponibile. Riprova.',
  SALA_ALTROVE: 'La sala è aperta su un altro dispositivo.',
  TERMINA_PARTITA: 'Termina la partita prima di aprire la bacheca.',
  TROPPI_TENTATIVI: 'Troppi tentativi. Attendi qualche secondo.',
  REAZIONE_PRESTO: 'Attendi prima di reagire di nuovo.',
  TAVOLO_CAMBIATO: 'Il tavolo è cambiato.',
  ODDS_SELEZIONE: 'Seleziona da 1 a 10 incontri distinti e un importo valido.',
  ODDS_CODICE_USATO: 'Codice già utilizzato.',
  PAUSA_ATTIVA: 'Pausa attiva.',
  ODDS_EVENTO_SOSPESO: 'Evento sospeso, iniziato o spostato.',
  ODDS_QUOTA_CAMBIATA: 'Coefficiente cambiato. Seleziona nuovamente.',
  ODDS_RIVEDI: 'Rivedi la schedina.',
  ODDS_EVENTO_CHIUSO: 'Evento chiuso.',
  ODDS_RITORNO_MASSIMO: 'Ritorno massimo 10.000.000 ZC.',
  ODDS_NON_CONFERMATA: 'Operazione non confermata.',
  ODDS_RICARICA: 'Ricarica la preview per aprire il PZ Odds Engine.',
  FONTE_PZ: 'Simulazione PZ',
  FONTE_COLLAUDO: 'Calendario di collaudo PZ',
  FONTE_SIMULATA: 'Simulazione PZ · eventi interni, nessun fornitore esterno',
  FONTE_COLLAUDO_SOSPESE: 'Calendario di collaudo PZ · fonti esterne sospese',
  FONTE_NON_COLLEGATA: 'Partite reali non ancora collegate',
  FONTE_SOLO_ARCHIVIO: 'Collaudo · solo archivio. Aggiornamenti e pronostici esterni in pausa.',
  FONTE_SINCRONIZZA: 'Sincronizzazione in corso',
  FONTE_VERIFICA: 'Verifica in corso',
  FONTE_ASSENTE: 'non configurata',
  FONTE_ASSENTE_2: 'non configurato',
  FONTE_RISERVA: 'Riserva crediti raggiunta',
  FONTE_RIFIUTO: 'Accesso rifiutato',
  FONTE_LIMITE: 'Limite richieste',
  FONTE_OFFLINE: 'Fonte offline',
  FONTE_SETTE_GIORNI: 'Nessun incontro nei prossimi sette giorni',
  FONTE_SENZA_QUOTE: 'Calendario disponibile, quote sospese',
  FONTE_INCONTRI: '{n} incontri 1X2',
  FONTE_STAGIONE: 'Stagione corrente esclusa dal piano Free. Archivio consultabile, pronostici sospesi.',
  FONTE_REGOLAMENTARI: 'solo tempi regolamentari',
  FONTE_BUDGET: 'Budget sospeso',
  FONTE_ESCLUSA: 'Stagione esclusa',
  FONTE_PIANO: 'Piano non abilitato',
  FONTE_RESTRIZIONE: 'Restrizione del piano',
  FONTE_CATALOGO: 'Catalogo vuoto',
  FONTE_CALENDARIO: 'Calendario vuoto',
  FONTE_SERIE_A: 'Serie A assente',
  FONTE_ARCHIVIO: 'Archivio assente',
  FONTE_SOSPESA: 'Fonte sospesa',
  FONTE_MINUTO: 'Limite per minuto',
  FONTE_GIORNO: 'Limite giornaliero',
  FONTE_AUTORIZZAZIONE: 'Accesso non autorizzato',
  FONTE_CHIAVE: 'Chiave rifiutata',
  FONTE_AUTENTICAZIONE: 'Autenticazione mancante',
  FONTE_PARAMETRO: 'Parametro rifiutato',
  FONTE_SERVIZIO: 'Servizio indisponibile',
} as const;
export type CodiceMessaggio = keyof typeof messaggi;
type Parametri = Record<string, string | number>;

const perTesto = new Map<string, string>();
const modelli: { codice: string; nomi: string[]; forma: RegExp }[] = [];
for (const [codice, testo] of Object.entries(messaggi)) {
  if (!testo.includes('{')) { perTesto.set(testo, codice); continue; }
  const nomi: string[] = [];
  const forma = testo.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{(\w+)\}/g, (_, n: string) => { nomi.push(n); return '(.+?)'; });
  modelli.push({ codice, nomi, forma: new RegExp('^' + forma + '$') });
}

/** Codice e parametri di una frase. Vuoto se la frase non è fra quelle previste. */
export function codificato(testo: string): { codice?: string; parametri?: Parametri } {
  const codice = perTesto.get(testo);
  if (codice) return { codice };
  for (const m of modelli) {
    const t = m.forma.exec(testo);
    if (t) return { codice: m.codice, parametri: Object.fromEntries(m.nomi.map((n, i) => [n, t[i + 1]!])) };
  }
  return {};
}
/** Un errore di gioco: il testo di sempre più il codice. Un codice già noto ha la precedenza. */
export function avviso(message: string, codice?: string, parametri?: Parametri) {
  const noto = codificato(message);
  return { message, ...noto, ...(codice ? { codice } : {}), ...(parametri ? { parametri } : {}) };
}
/** La chiusura di un tavolo, con lo stesso codice. */
export function chiusura(reason: string, codice?: string, parametri?: Parametri) {
  const { message: _, ...resto } = avviso(reason, codice, parametri);
  return { reason, ...resto };
}
/** Il guasto mostrato dentro lo stato di un torneo, con il suo codice. */
export const guasto = (error?: string) => (error ? { error, codice: codificato(error).codice } : {});
/** Una risposta negativa a un comando. */
export function rifiuto(error: string, codice?: string) {
  const { message: _, ...resto } = avviso(error, codice);
  return { ok: false as const, error, ...resto };
}
