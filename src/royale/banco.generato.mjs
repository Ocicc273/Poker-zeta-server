// servizi/plaza/vault/reale.ts
import { DatabaseSync } from "node:sqlite";
import { Server } from "socket.io";
import { createClient } from "@supabase/supabase-js";

// src/i18n/nucleo.ts
var predefinita = "en";
var biscotto = "pz_lingua";
function valida(v) {
  return v === "en" || v === "it" ? v : void 0;
}
function daCookie(testo) {
  return valida(/(?:^|;\s*)pz_lingua=(\w+)/.exec(testo ?? "")?.[1]);
}
var ricevuta = () => valida(globalThis.__pzLingua);
var attuale = ricevuta() ?? (typeof document === "undefined" ? void 0 : daCookie(document.cookie)) ?? predefinita;
var ascolto = /* @__PURE__ */ new Set();
function applicaLingua(l) {
  if (typeof document !== "undefined") {
    document.documentElement.lang = l;
    try {
      document.cookie = `${biscotto}=${l}; path=/; max-age=31536000; samesite=lax`;
    } catch {
    }
  }
  if (l === attuale) return;
  attuale = l;
  ascolto.forEach((fn) => fn());
}
if (typeof window !== "undefined")
  window.addEventListener("pz:lingua", () => {
    const l = ricevuta();
    if (l) applicaLingua(l);
  });
function testi(en, it) {
  return { en, it };
}

// src/lib/journey.ts
var JOURNEY_STOPS = [
  // --- Il mondo PZ ---------------------------------------------------
  // Prima il Lounge Bar: è il posto dove si impara stando seduti, e
  // l'Arena viene dopo — si scende in arena quando si sa giocare.
  {
    id: "lounge-bar",
    name: "Nexus Arena",
    country: "PZ World",
    levelStart: 1,
    levelEnd: 5,
    lat: 0,
    lon: 0,
    offMap: true,
    image: "/img/citta/arena-lounge-bar.webp",
    icon: "/img/icone/lounge-bar.svg",
    tableScene: "/img/arena-zeta-nexus.webp",
    ambience: ["bar"],
    tagline: "Dove tutto comincia",
    description: "Il barista ascolta tutto, anche quando dici che avevi il colore. Ordina qualcosa di più credibile.",
    reward: { zCoins: 5e3 }
  },
  {
    id: "arena-z",
    name: "Arena Zeta",
    country: "PZ World",
    levelStart: 6,
    levelEnd: 10,
    lat: 0,
    lon: 0,
    offMap: true,
    image: "/img/citta/arena-pz.webp",
    icon: "/img/icone/arena-z.svg",
    tableScene: null,
    ambience: ["folla"],
    tagline: "Si scende in campo",
    description: "Riflettori accesi, tribune pronte. Hai provato la faccia da campione davanti allo specchio: ora vediamo le carte.",
    reward: { zCoins: 15e3 }
  },
  // --- Italia --------------------------------------------------------
  {
    id: "taranto",
    name: "Taranto",
    country: "Italia",
    levelStart: 11,
    levelEnd: 15,
    lat: 40.4644,
    lon: 17.247,
    nudgeX: 1,
    nudgeY: 3.5,
    labelX: 47,
    image: "/img/citta/arena-taranto.webp",
    icon: "/img/icone/taranto.webp",
    tableScene: "/img/arena-taranto.webp",
    ambience: ["mare"],
    tagline: "La città dei due mari",
    description: "Due mari, una Raffo e le cozze. Le mani unte lontano dalle carte, grazie.",
    reward: { zCoins: 3e4 }
  },
  // Napoli e Taranto sono a sei punti percentuali: il nome di Napoli
  // finiva sotto il cartello di Taranto, e si perdevano le ultime
  // lettere. Si tira a sinistra, che è anche dove sta il golfo.
  {
    id: "napoli",
    name: "Napoli",
    country: "Italia",
    levelStart: 16,
    levelEnd: 20,
    lat: 40.8518,
    lon: 14.2681,
    nudgeX: 1,
    nudgeY: 2.5,
    labelX: 15,
    image: "/img/citta/arena-napoli.webp",
    icon: "/img/icone/napoli.webp",
    tableScene: "/img/arena-napoli.webp",
    ambience: ["mare"],
    tagline: "Il golfo e il vulcano",
    description: "Il Vesuvio per ora è tranquillo. Quello che ha appena rilanciato, molto meno."
  },
  {
    id: "roma",
    name: "Roma",
    country: "Italia",
    levelStart: 21,
    levelEnd: 25,
    lat: 41.9028,
    lon: 12.4964,
    nudgeX: 0.5,
    nudgeY: 0.5,
    labelX: -31,
    image: "/img/citta/arena-roma.webp",
    icon: "/img/icone/roma.webp",
    tableScene: "/img/arena-roma.webp",
    ambience: ["folla"],
    tagline: "La città eterna",
    description: "Roma non fu costruita in un giorno. La tua torre di fiche potrebbe durare meno."
  },
  // --- Europa --------------------------------------------------------
  // Uscendo dall'Italia si passa il confine e si arriva a Montecarlo:
  // è la porta accanto. Parigi viene dopo, e solo allora si scende in
  // Spagna. L'ordine è quello del viaggio, non quello dell'importanza.
  {
    id: "montecarlo",
    name: "Montecarlo",
    country: "Monaco",
    levelStart: 26,
    levelEnd: 30,
    lat: 43.7384,
    lon: 7.4246,
    nudgeY: -3.5,
    labelX: -7,
    labelY: 2,
    image: "/img/citta/arena-montecarlo.webp",
    icon: "/img/icone/montecarlo.webp",
    tableScene: "/img/arena-montecarlo.webp",
    tagline: "Il tavolo dei principi",
    description: "A Montecarlo anche il bluff si mette la giacca. Le carte, purtroppo, non guardano il dress code."
  },
  {
    id: "parigi",
    name: "Parigi",
    country: "Francia",
    levelStart: 31,
    levelEnd: 35,
    lat: 48.8566,
    lon: 2.3522,
    nudgeY: -1.5,
    labelX: -64,
    image: "/img/citta/arena-parigi.webp",
    icon: "/img/icone/parigi.webp",
    tableScene: "/img/arena-parigi.webp",
    tagline: "La ville lumière",
    description: "La Tour Eiffel brilla. Il tuo sette e due un po’ meno, ma puoi sempre chiamarlo arte."
  },
  {
    id: "barcellona",
    name: "Barcellona",
    country: "Spagna",
    levelStart: 36,
    levelEnd: 40,
    lat: 41.3874,
    lon: 2.1686,
    nudgeX: -1,
    image: "/img/citta/arena-barcellona.webp",
    icon: "/img/icone/barcellona.webp",
    tableScene: "/img/arena-barcellona.webp",
    tagline: "Notte sul Mediterraneo",
    description: "Gaudí amava le curve. Tu stai cercando una scala: ognuno ha le sue fisse."
  },
  {
    id: "madrid",
    name: "Madrid",
    country: "Spagna",
    levelStart: 41,
    levelEnd: 45,
    lat: 40.4168,
    lon: -3.7038,
    nudgeX: -3,
    nudgeY: 2,
    image: "/img/citta/arena-madrid.webp",
    icon: "/img/icone/madrid.webp",
    tableScene: "/img/arena-madrid.webp",
    tagline: "Nessuno dorme",
    description: "A Madrid si cena tardi. Quel giocatore sta ancora digerendo il tuo ultimo rilancio."
  },
  {
    id: "lisbona",
    name: "Lisbona",
    country: "Portogallo",
    levelStart: 46,
    levelEnd: 50,
    lat: 38.7223,
    lon: -9.1393,
    nudgeX: -4.5,
    nudgeY: 4.5,
    image: "/img/citta/arena-lisbona.webp",
    icon: "/img/icone/lisbona.webp",
    tableScene: "/img/arena-lisbona.webp",
    tagline: "Dove finisce la terra",
    description: "Sette colli, mille salite. Almeno qui puoi perdere l’equilibrio restando seduto."
  },
  {
    id: "londra",
    name: "Londra",
    country: "Regno Unito",
    levelStart: 51,
    levelEnd: 54,
    lat: 51.5074,
    lon: -0.1278,
    nudgeX: 5.5,
    nudgeY: -6,
    labelX: -7,
    image: "/img/citta/arena-londra.webp",
    icon: "/img/icone/londra.webp",
    tableScene: "/img/arena-londra.webp",
    tagline: "Il club privato",
    description: "Il tè alle cinque, il bluff quando capita. Se ti scoprono, un composto «oh dear» basta."
  },
  {
    id: "dublino",
    name: "Dublino",
    country: "Irlanda",
    levelStart: 55,
    levelEnd: 55,
    lat: 53.3498,
    lon: -6.2603,
    nudgeX: -1,
    nudgeY: -5,
    labelX: -26,
    labelY: -10,
    image: "/img/citta/arena-dublino.webp",
    icon: "/img/icone/dublino.webp",
    tableScene: "/img/citta/arena-dublino.webp",
    tagline: "The Emerald Club",
    description: "Piove sul Liffey. Dietro le vetrate del club, Emeralda e Lucky Jack aspettano di vedere se sai giocare anche senza un quadrifoglio."
  },
  {
    id: "amsterdam",
    name: "Amsterdam",
    country: "Paesi Bassi",
    levelStart: 56,
    levelEnd: 60,
    lat: 52.3676,
    lon: 4.9041,
    nudgeX: 2,
    nudgeY: -0.5,
    labelX: 22,
    labelBelow: false,
    image: "/img/citta/arena-amsterdam.webp",
    icon: "/img/icone/amsterdam.webp",
    tableScene: "/img/arena-amsterdam.webp",
    tagline: "Luci sui canali",
    description: "Tutti quei canali e tu aspetti ancora il river. La geografia non ti aiuterà."
  },
  {
    id: "berlino",
    name: "Berlino",
    country: "Germania",
    levelStart: 61,
    levelEnd: 65,
    lat: 52.52,
    lon: 13.405,
    nudgeX: 3.5,
    nudgeY: 0.5,
    image: "/img/citta/arena-berlino.webp",
    icon: "/img/icone/berlino.webp",
    tableScene: "/img/arena-berlino.webp",
    tagline: "Cemento e neon",
    description: "Per entrare nei club serve il look giusto. Qui basta sedersi: il giudizio arriva allo showdown."
  },
  // Praga, Vienna e Budapest stanno in cinque punti percentuali, e un
  // cartello ne occupa il doppio: i pallini restano sulle città vere e
  // i nomi si allontanano in tre direzioni diverse, ognuno col suo filo.
  {
    id: "praga",
    name: "Praga",
    country: "Cechia",
    levelStart: 66,
    levelEnd: 70,
    lat: 50.0755,
    lon: 14.4378,
    nudgeX: 2,
    nudgeY: 0.5,
    labelX: -72,
    image: "/img/citta/arena-praga.webp",
    icon: "/img/icone/praga.webp",
    tableScene: "/img/arena-praga.webp",
    tagline: "La città d’oro",
    description: "L’orologio astronomico segna le ore. Il tavolo segna da quanto stai pensando con una coppia di tre."
  },
  {
    id: "vienna",
    name: "Vienna",
    country: "Austria",
    levelStart: 71,
    levelEnd: 75,
    lat: 48.2082,
    lon: 16.3738,
    labelX: 12,
    labelY: 9,
    image: "/img/citta/arena-vienna.webp",
    icon: "/img/icone/vienna.webp",
    tableScene: "/img/arena-vienna.webp",
    tagline: "Eleganza imperiale",
    description: "Un valzer è in tre tempi. Tu hai fatto check, esitato e sospirato: quasi musica."
  },
  {
    id: "budapest",
    name: "Budapest",
    country: "Ungheria",
    levelStart: 76,
    levelEnd: 80,
    lat: 47.4979,
    lon: 19.0402,
    labelX: 69,
    image: "/img/citta/arena-budapest.webp",
    icon: "/img/icone/budapest.webp",
    tableScene: "/img/arena-budapest.webp",
    tagline: "Le due rive",
    description: "Buda da una parte, Pest dall’altra. Tu nel mezzo, a decidere se quel rilancio merita un bagno termale."
  },
  // --- Verso oriente --------------------------------------------------
  {
    id: "istanbul",
    name: "Istanbul",
    country: "Turchia",
    levelStart: 81,
    levelEnd: 84,
    lat: 41.0082,
    lon: 28.9784,
    nudgeX: -2.5,
    nudgeY: -4,
    labelX: 8,
    image: "/img/citta/arena-istanbul.webp",
    icon: "/img/icone/istanbul.webp",
    tableScene: "/img/arena-istanbul.webp",
    tagline: "Fra due continenti",
    description: "Due continenti, un solo tavolo. Il tuo bluff ha già problemi con il vicino di sedia."
  },
  // L'ultima tappa prima del Cairo usa il livello 85, senza spostare il resto del viaggio.
  {
    id: "atene",
    name: "Atene",
    country: "Grecia",
    levelStart: 85,
    levelEnd: 85,
    lat: 37.9838,
    lon: 23.7275,
    nudgeX: -5,
    nudgeY: 1,
    labelX: -40,
    labelY: 12,
    image: "/img/citta/arena-atene.webp",
    icon: "/img/icone/atene-partenone.svg",
    tableScene: "/img/citta/arena-atene.webp",
    tagline: "Lo sguardo di Atena",
    description: "L’Acropoli si accende al tramonto. La dea della strategia osserva la tua prossima mossa."
  },
  {
    id: "il-cairo",
    name: "Il Cairo",
    country: "Egitto",
    levelStart: 86,
    levelEnd: 90,
    lat: 30.0444,
    lon: 31.2357,
    nudgeX: -0.5,
    image: "/img/citta/arena-il-cairo.webp",
    icon: "/img/icone/il-cairo.webp",
    tableScene: "/img/arena-il-cairo.webp",
    tagline: "All’ombra delle piramidi",
    description: "Le piramidi sono in piedi da millenni. La tua pila di fiche ha ambizioni più modeste."
  },
  {
    id: "dubai",
    name: "Dubai",
    country: "EAU",
    levelStart: 91,
    levelEnd: 95,
    lat: 25.2048,
    lon: 55.2708,
    nudgeX: 2.5,
    nudgeY: 7.5,
    image: "/img/citta/arena-dubai.webp",
    icon: "/img/icone/dubai.webp",
    tableScene: "/img/arena-dubai.webp",
    tagline: "Il rooftop più alto",
    description: "I grattacieli puntano al cielo. Il tuo stack chiede almeno un piano rialzato."
  },
  {
    id: "mumbai",
    name: "Mumbai",
    country: "India",
    levelStart: 96,
    levelEnd: 100,
    lat: 19.076,
    lon: 72.8777,
    nudgeX: 2.5,
    nudgeY: 4.5,
    image: "/img/citta/arena-mumbai.webp",
    icon: "/img/icone/mumbai.webp",
    tableScene: "/img/arena-mumbai.webp",
    tagline: "La posta sale",
    description: "Bollywood dura tre ore. La storia che racconti per giustificare quel call promette un sequel."
  },
  // --- Asia e Oceania --------------------------------------------------
  {
    id: "bangkok",
    name: "Bangkok",
    country: "Thailandia",
    levelStart: 101,
    levelEnd: 105,
    lat: 13.7563,
    lon: 100.5018,
    nudgeX: 2,
    nudgeY: 1.5,
    image: "/img/citta/arena-bangkok.webp",
    icon: "/img/icone/bangkok.webp",
    tableScene: "/img/arena-bangkok.webp",
    tagline: "Notte tropicale",
    description: "Il peperoncino si sente dopo. Anche quel piccolo rilancio che sembrava innocuo."
  },
  {
    id: "singapore",
    name: "Singapore",
    country: "Singapore",
    levelStart: 106,
    levelEnd: 110,
    lat: 1.3521,
    lon: 103.8198,
    nudgeX: 7,
    nudgeY: 6.5,
    image: "/img/citta/arena-singapore.webp",
    icon: "/img/icone/singapore.webp",
    tableScene: "/img/arena-singapore.webp",
    tagline: "Acciaio e vetro",
    description: "Tutto ordinato, tutto pulito. Poi arrivi tu con una pila di fiche che sfida l’urbanistica."
  },
  {
    id: "hong-kong",
    name: "Hong Kong",
    country: "Cina",
    levelStart: 111,
    levelEnd: 115,
    lat: 22.3193,
    lon: 114.1694,
    nudgeX: 7.5,
    nudgeY: 2,
    labelX: -35,
    image: "/img/citta/arena-hong-kong.webp",
    icon: "/img/icone/hong-kong.webp",
    tableScene: "/img/arena-hong-kong.webp",
    tagline: "Il porto illuminato",
    description: "Lo skyline occupa ogni spazio. Tu speri che resti un posticino per il tuo colore."
  },
  // Macao è a 65 km da Hong Kong: senza scostamento i due segnaposto
  // si sovrappongono. Sta in basso a sinistra, che è anche la
  // direzione in cui sta davvero.
  {
    id: "macao",
    name: "Macao",
    country: "Cina",
    levelStart: 116,
    levelEnd: 120,
    lat: 22.1987,
    lon: 113.5439,
    nudgeX: 4.5,
    nudgeY: 3.5,
    image: "/img/citta/arena-macao.webp",
    icon: "/img/icone/macao.webp",
    tableScene: "/img/arena-macao.webp",
    tagline: "La capitale del gioco",
    description: "A Macao il casinò è di casa. Il tuo bluff, invece, deve ancora presentare le referenze."
  },
  {
    id: "shanghai",
    name: "Shanghai",
    country: "Cina",
    levelStart: 121,
    levelEnd: 125,
    lat: 31.2304,
    lon: 121.4737,
    nudgeX: 5.5,
    nudgeY: 8,
    labelX: -33,
    labelY: -25,
    image: "/img/citta/arena-shanghai.webp",
    icon: "/img/icone/shanghai.webp",
    tableScene: "/img/arena-shanghai.webp",
    tagline: "Skyline infinito",
    description: "Shanghai guarda al futuro. Tu sei ancora fermo a quella mano di venti minuti fa."
  },
  {
    id: "seoul",
    name: "Seoul",
    country: "Corea del Sud",
    levelStart: 126,
    levelEnd: 130,
    lat: 37.5665,
    lon: 126.978,
    nudgeX: 2.5,
    nudgeY: 11.5,
    labelX: 62,
    image: "/img/citta/arena-seoul.webp",
    icon: "/img/icone/seoul.webp",
    tableScene: "/img/arena-seoul.webp",
    tagline: "Velocità pura",
    description: "Seoul va velocissima. Il tuo poker face è ancora in buffering."
  },
  {
    id: "tokyo",
    name: "Tokyo",
    country: "Giappone",
    levelStart: 131,
    levelEnd: 135,
    lat: 35.6762,
    lon: 139.6503,
    nudgeX: -1.5,
    nudgeY: 16.5,
    image: "/img/citta/arena-tokyo.webp",
    icon: "/img/icone/tokyo.webp",
    tableScene: "/img/arena-tokyo.webp",
    tagline: "Neon senza fine",
    description: "Incroci affollati, insegne ovunque. Riesci comunque a fissare l’unica carta che non ti serve."
  },
  // L'Australia non è una tappa sola: da Sydney si scende a Melbourne
  // e si risale alla Gold Coast, poi si attraversa il Pacifico.
  {
    id: "sydney",
    name: "Sydney",
    country: "Australia",
    levelStart: 136,
    levelEnd: 140,
    lat: -33.8688,
    lon: 151.2093,
    nudgeX: -3,
    labelX: -47,
    labelY: -21,
    image: "/img/citta/arena-sydney.webp",
    icon: "/img/icone/sydney.webp",
    tableScene: "/img/arena-sydney.webp",
    tagline: "L’altro emisfero",
    description: "L’Opera House ha già il palco. Per il dramma del tuo river basta questo tavolo."
  },
  {
    id: "melbourne",
    name: "Melbourne",
    country: "Australia",
    levelStart: 141,
    levelEnd: 145,
    lat: -37.8136,
    lon: 144.9631,
    nudgeX: 1.5,
    nudgeY: -4,
    labelX: -44,
    labelY: 2,
    image: "/img/citta/arena-melbourne.webp",
    icon: "/img/icone/melbourne.webp",
    tableScene: "/img/arena-melbourne.webp",
    tagline: "Dove si gioca sul serio",
    description: "Qui prendono il caffè sul serio. Il tuo «ultima mano e vado» molto meno."
  },
  {
    id: "gold-coast",
    name: "Gold Coast",
    country: "Australia",
    levelStart: 146,
    levelEnd: 150,
    lat: -28.0167,
    lon: 153.4,
    nudgeX: -4,
    nudgeY: 0.5,
    labelY: -5,
    image: "/img/citta/arena-gold-coast.webp",
    icon: "/img/icone/gold-coast.webp",
    tableScene: "/img/arena-gold-coast.webp",
    tagline: "Grattacieli sulla sabbia",
    description: "Il surf richiede equilibrio. Anche impilare le fiche dopo aver detto «entro solo per vedere»."
  },
  // --- Americhe --------------------------------------------------------
  // Le due tappe australiane hanno spostato tutto in avanti di dieci
  // livelli: da qui in poi i numeri sono stati ricalcolati, non
  // ritoccati a mano uno per uno.
  {
    id: "santiago",
    name: "Santiago",
    country: "Cile",
    levelStart: 151,
    levelEnd: 155,
    lat: -33.4489,
    lon: -70.6693,
    nudgeX: -2.5,
    nudgeY: 3,
    image: "/img/citta/arena-santiago.webp",
    icon: "/img/icone/santiago.webp",
    tableScene: "/img/arena-santiago.webp",
    tagline: "Dietro le Ande",
    description: "Le Ande sono alte. Le aspettative sulla tua coppia di otto stanno esagerando."
  },
  {
    id: "buenos-aires",
    name: "Buenos Aires",
    country: "Argentina",
    levelStart: 156,
    levelEnd: 160,
    lat: -34.6037,
    lon: -58.3816,
    nudgeX: 3,
    nudgeY: 10,
    labelX: -7,
    labelY: 2,
    image: "/img/citta/arena-buenos-aires.webp",
    icon: "/img/icone/buenos-aires.webp",
    tableScene: "/img/arena-buenos-aires.webp",
    tagline: "Il tavolo non chiude mai",
    description: "Per il tango servono due persone. Per inseguire un progetto improbabile te la cavi benissimo da solo."
  },
  // L'icona porta il nome intero della città, non l'id abbreviato:
  // i file arrivano dal generatore già battezzati così, e rinominarli
  // a ogni caricamento è un passaggio in più dove sbagliare.
  {
    id: "rio",
    name: "Rio de Janeiro",
    country: "Brasile",
    levelStart: 161,
    levelEnd: 165,
    lat: -22.9068,
    lon: -43.1729,
    nudgeX: -2,
    nudgeY: 16,
    labelY: -22,
    image: "/img/citta/arena-rio-de-janeiro.webp",
    icon: "/img/icone/rio-de-janeiro.webp",
    tableScene: "/img/arena-rio-de-janeiro.webp",
    tagline: "Fra il mare e la montagna",
    description: "La samba ha ritmo. Tu hai bussato sul tavolo fuori tempo, ma il check vale lo stesso."
  },
  {
    id: "citta-messico",
    name: "Città del Messico",
    country: "Messico",
    levelStart: 166,
    levelEnd: 170,
    lat: 19.4326,
    lon: -99.1332,
    nudgeX: -3.5,
    nudgeY: 5,
    labelY: -12,
    image: "/img/citta/arena-mexico-city.webp",
    icon: "/img/icone/citta-del-messico.webp",
    tableScene: "/img/arena-mexico-city.webp",
    tagline: "Altitudine e adrenalina",
    description: "L’altitudine toglie il fiato. Quel controrilancio ha finito il lavoro."
  },
  {
    id: "miami",
    name: "Miami",
    country: "USA",
    levelStart: 171,
    levelEnd: 175,
    lat: 25.7617,
    lon: -80.1918,
    nudgeX: -5.5,
    nudgeY: 2.5,
    labelX: -34,
    labelY: -17,
    image: "/img/citta/arena-miami.webp",
    icon: "/img/icone/miami.webp",
    tableScene: "/img/arena-miami.webp",
    tagline: "Palme e cromo",
    description: "Occhiali scuri anche di notte. Comodi per nascondere lo sguardo, inutili contro il sette e due."
  },
  {
    id: "new-york",
    name: "New York",
    country: "USA",
    levelStart: 176,
    levelEnd: 180,
    lat: 40.7128,
    lon: -74.006,
    nudgeX: -8,
    nudgeY: 6.5,
    labelX: 54,
    labelY: 2,
    image: "/img/citta/arena-new-york.webp",
    icon: "/img/icone/new-york.webp",
    tableScene: "/img/arena-new-york.webp",
    tagline: "La città che non dorme",
    description: "La città non dorme mai. Nemmeno tu, se continui a ripensare a quel fold."
  },
  {
    id: "los-angeles",
    name: "Los Angeles",
    country: "USA",
    levelStart: 181,
    levelEnd: 185,
    lat: 34.0522,
    lon: -118.2437,
    nudgeX: -0.5,
    nudgeY: 7,
    labelY: -5,
    image: "/img/citta/arena-los-angeles.webp",
    icon: "/img/icone/los-angeles.webp",
    tableScene: "/img/arena-los-angeles.webp",
    tagline: "Ultima costa",
    description: "A Hollywood cercano un protagonista. Il tuo bluff ha appena ottenuto un provino."
  },
  {
    id: "las-vegas",
    name: "Las Vegas",
    country: "USA",
    levelStart: 186,
    levelEnd: 190,
    lat: 36.1699,
    lon: -115.1398,
    nudgeX: -1,
    nudgeY: 8,
    labelY: 24,
    image: "/img/citta/arena-las-vegas.webp",
    icon: "/img/icone/las-vegas.webp",
    tableScene: "/img/arena-las-vegas.webp",
    tagline: "Il tempio",
    description: "Le luci promettono spettacolo. Tu porta le carte: per gli effetti speciali c’è già abbastanza corrente."
  },
  // --- Finale ----------------------------------------------------------
  {
    id: "pz-arena",
    name: "PZ Championship Arena",
    country: "PZ World",
    levelStart: 191,
    levelEnd: 9999,
    lat: 0,
    lon: 0,
    offMap: true,
    image: "/img/citta/arena-championship.webp",
    icon: "/img/icone/pz-arena.svg",
    tableScene: "/img/citta/arena-championship.webp",
    tagline: "Il traguardo",
    description: "Sei arrivato al gran finale. Sistema le fiche: la foto ricordo non prevede il filtro campione."
  }
];
var XP_TABLE = [
  0,
  // 1
  200,
  // 2
  500,
  // 3
  900,
  // 4
  1400,
  // 5
  2e3,
  // 6   → esce da Nexus Arena
  2800,
  // 7
  3800,
  // 8
  5e3,
  // 9
  6400,
  // 10
  8e3,
  // 11  → esce da Arena Zeta
  1e4,
  // 12
  12400,
  // 13
  15200,
  // 14
  18400,
  // 15
  21600
  // 16  → esce da Taranto, si aggancia alla formula
];
var XP_BASE = 2880;
var XP_PASSO = 14;
function xpForLevel(level) {
  if (level <= 1) return 0;
  if (level <= XP_TABLE.length) return XP_TABLE[level - 1];
  const n = level - XP_TABLE.length;
  return XP_TABLE[XP_TABLE.length - 1] + XP_BASE * n + XP_PASSO / 2 * n * (n - 1);
}
function levelFromXp(xp) {
  if (xp < XP_TABLE[1]) return 1;
  const ultimo = XP_TABLE.length;
  if (xp < XP_TABLE[ultimo - 1]) {
    let l2 = ultimo - 1;
    while (xp < XP_TABLE[l2 - 1]) l2--;
    return l2;
  }
  const h = XP_PASSO / 2, b = XP_BASE - h;
  let l = ultimo + Math.floor((-b + Math.sqrt(b * b + 4 * h * (xp - XP_TABLE[ultimo - 1]))) / (2 * h));
  while (xpForLevel(l + 1) <= xp) l++;
  while (xpForLevel(l) > xp) l--;
  return l;
}

// src/features/players/unlock-path.ts
var destinations = {
  "ocicc": "taranto",
  "goblin": "lounge-bar",
  "butler": "montecarlo",
  "centurion": "roma",
  "mime": "parigi",
  "bouncer": "berlino",
  "giarack-street": "taranto",
  "shyvana": "arena-z",
  "krypt": "berlino",
  "el-muerto-pz": "citta-messico",
  "big-bear": "amsterdam",
  "zen": "tokyo",
  "crokz": "sydney",
  "golem": "praga",
  "zico": "rio",
  "mokko": "seoul",
  "zayra": "santiago",
  "don-kong": "new-york",
  "black-jackal": "singapore",
  "tricky": "dubai",
  "jack-frost": "londra",
  "tutank-z": "il-cairo",
  "nyxie": "melbourne",
  "olivia": "barcellona",
  "jawz": "gold-coast",
  "bunny-vice": "miami",
  "rott-khan": "istanbul",
  "amorix": "atene",
  "olympia": "atene",
  "emeralda": "dublino",
  "lucky-jack": "dublino",
  "aurex": "il-cairo",
  "royz": "pz-arena",
  "maestro": "vienna",
  "skully": "macao",
  "froggz": "bangkok",
  "neuro": "tokyo",
  "cypher": "hong-kong",
  "krazy": "las-vegas",
  "toxik": "shanghai",
  "capitan-z": "lisbona",
  "vyxen": "madrid",
  "don-banana": "buenos-aires",
  "bluffo": "budapest",
  "maritza": "citta-messico",
  "zahir": "mumbai",
  "boomz": "los-angeles",
  "queenz": "pz-arena"
};
var starters = ["giarack", "zena"];
var premium = ["purple", "phantom", "grinz", "slayz", "warden", "don-klauz"];
var aliases = { warren: "warden", zhair: "zahir", buffo: "bluffo", crowz: "crokz", klauz: "don-klauz" };
var artOnly = {
  bluffo: { name: "Bluffo", artwork: "/img/player-art/bluffo.webp" },
  maritza: { name: "Maritza", artwork: "/players/maritza.webp" },
  zahir: { name: "Zahir", artwork: "/img/player-art/zahir.webp" },
  boomz: { name: "Boomz", artwork: "/img/player-art/boomz.webp" },
  queenz: { name: "Queenz", artwork: "/img/player-art/queenz.webp" },
  warden: { name: "Warden", artwork: "/img/player-art/warden.webp" },
  "don-klauz": { name: "Klauz", artwork: "/img/player-art/klauz.webp" }
};

// src/features/players/nomi.ts
var nomiModelli = {
  phantom: "Hush",
  boss: "Vito Capone",
  "don-banana": "Chiquito Bandido",
  bouncer: "Krauss",
  butler: "Beaumont",
  centurion: "Cassio",
  zico: "Ziko",
  slayz: "Slayz",
  goblin: "Vex",
  purple: "Zun Zun"
};
function modelloRitirato(id) {
  return typeof id === "string" && id.length <= 64 && /^(?:pink[ _-]?panther|hoopz)$/i.test(id.trim());
}

// src/features/players/collection.ts
function reward(city) {
  const stop = JOURNEY_STOPS.find((s) => s.id === city);
  if (!stop) throw Error("Destinazione Journey sconosciuta");
  const ingresso = stop.id === "pz-arena";
  const end = ingresso ? stop.levelStart - 1 : stop.levelEnd;
  return { city, name: stop.name, end, ingresso, livello: end + 1 };
}
var nomi = {
  ocicc: "O Cicc",
  goblin: nomiModelli.goblin,
  purple: nomiModelli.purple,
  phantom: nomiModelli.phantom,
  butler: nomiModelli.butler,
  centurion: nomiModelli.centurion,
  mime: "Midnight Mime",
  bouncer: nomiModelli.bouncer,
  giarack: "Giarack",
  "giarack-street": "Giarack · Street",
  boss: nomiModelli.boss,
  shyvana: "Shyvana",
  zena: "Zena",
  krypt: "Krypt",
  "el-muerto-pz": "El Muerto PZ",
  "big-bear": "Big Bear",
  zen: "Zen",
  crokz: "Crowz",
  golem: "The Golem",
  zico: nomiModelli.zico,
  mokko: "Mokko",
  zayra: "Zayra",
  "don-kong": "Don Kong",
  "black-jackal": "Black Jackal",
  tricky: "Tricky",
  "jack-frost": "Jack Frost",
  "tutank-z": "Tutank Z",
  nyxie: "Nyxie",
  olivia: "Olivia",
  jawz: "Jawz",
  "bunny-vice": "Bunny Vice",
  "rott-khan": "Rott Khan",
  amorix: "Amorix",
  olympia: "Olympia",
  emeralda: "Emeralda",
  "lucky-jack": "Lucky Jack",
  aurex: "Aurex",
  royz: "Royz",
  maestro: "Amadeuz",
  grinz: "Grinz",
  skully: "Skully",
  froggz: "Froggz",
  neuro: "Synapz",
  cypher: "Cypher",
  krazy: "Krazy",
  toxik: "Toxik",
  slayz: nomiModelli.slayz,
  "capitan-z": "Capitan Z",
  vyxen: "Vyxen",
  "don-banana": nomiModelli["don-banana"],
  eclipse: "Eclipse Zero",
  onyx: "Onyx"
};
var modelliIniziali = starters;
var models = Object.keys(nomi);
var opere = Object.keys(artOnly);
var isModel = (s) => typeof s === "string" && Object.hasOwn(nomi, s);
var soloOpera = (s) => typeof s === "string" && Object.hasOwn(artOnly, s);
var isSpecial = (id) => id === "eclipse" || id === "onyx";
var grantKey = (id) => "pz_journey_owned_" + id;
var tappe = new Map(
  Object.entries(destinations).map(([id, city]) => [id, reward(city)])
);
var personaggi = [...models, ...opere];
var catalogo = Object.fromEntries(personaggi.map((id) => [
  id,
  { name: isModel(id) ? nomi[id] : artOnly[id].name, stop: tappe.get(id) ?? null }
]));
var roster = Object.fromEntries(models.map((id) => [id, catalogo[id]]));
var personaggiDi = (city) => personaggi.filter((id) => catalogo[id].stop?.city === city);
var viaggio = JOURNEY_STOPS.flatMap((s) => personaggiDi(s.id));
var vetrina = [...starters, ...viaggio, ...premium];
var parole = testi(
  {
    livello: (n) => `Free at level ${n}`,
    iniziale: "Included from the start",
    speciale: "Special edition",
    archivio: "Archive edition"
  },
  {
    livello: (n) => `Gratis al livello ${n}`,
    iniziale: "Incluso da subito",
    speciale: "Edizione speciale",
    archivio: "Edizione d’archivio"
  }
);
var storici = new Map(Object.entries({
  ...aliases,
  sentinel: "ocicc",
  vex: "goblin",
  zunzun: "purple",
  "zun-zun": "purple",
  hush: "phantom",
  ziko: "zico"
}));
function idPersonaggio(s) {
  if (typeof s !== "string" || s.length > 64) return;
  const k = s.trim().toLowerCase();
  return isModel(k) || soloOpera(k) ? k : storici.get(k);
}
function acquistiCanonici(purchased) {
  const ordini = /* @__PURE__ */ new Set();
  for (const s of purchased) {
    const id = idPersonaggio(s);
    if (id) ordini.add(id);
  }
  return [...ordini];
}
function inventarioAlLivello(level, grants = {}, acquired = []) {
  if (!Number.isSafeInteger(level) || level < 1) throw new RangeError("Livello non valido");
  const purchased = acquistiCanonici(acquired);
  const titoli = new Set(purchased);
  const prefisso = "pz_journey_owned_";
  for (const [flag, valore] of Object.entries(grants)) {
    if (!flag.startsWith(prefisso) || valore !== true) continue;
    const id = idPersonaggio(flag.slice(prefisso.length));
    if (id && !isSpecial(id)) titoli.add(id);
  }
  const guadagnati = [];
  for (const id of viaggio) {
    if (level < catalogo[id].stop.livello || titoli.has(id)) continue;
    guadagnati.push(id);
    titoli.add(id);
  }
  for (const id of starters) titoli.add(id);
  return {
    owned: models.filter((id) => titoli.has(id)),
    unlockedArt: opere.filter((id) => titoli.has(id)),
    purchased,
    ereditati: Array.isArray(grants.pz_riporto_88b3990) ? acquistiCanonici(grants.pz_riporto_88b3990).filter((id) => titoli.has(id)) : [],
    earned: guadagnati.filter(isModel),
    guadagnati
  };
}
function inventory(xp, grants, purchased = []) {
  if (!Number.isSafeInteger(xp) || xp < 0) throw new RangeError("XP non validi");
  return inventarioAlLivello(levelFromXp(xp), grants, purchased);
}
function equipped(value, owned) {
  const id = modelloRitirato(value) ? "giarack" : idPersonaggio(value);
  return isModel(id) && owned.includes(id) ? id : null;
}

// src/features/players/diritti-storici.ts
var cambioCatalogo = "2026-12-31T19:49:00.000Z";
var primaDelCambio = Date.parse(cambioCatalogo);
var inclusi = [
  "ocicc",
  "goblin",
  "purple",
  "phantom",
  "giarack-street",
  "boss",
  "shyvana",
  "krypt"
];
function dirittiStorici({ created_at, app_metadata }) {
  if (!(Date.parse(created_at) < primaDelCambio)) return app_metadata;
  const diritti = { ...app_metadata };
  const elenco = new Set(
    Array.isArray(diritti.pz_riporto_88b3990) ? diritti.pz_riporto_88b3990 : []
  );
  for (const id of inclusi) {
    const chiave = grantKey(id);
    if (!Object.hasOwn(diritti, chiave)) diritti[chiave] = true;
    if (diritti[chiave] === true) elenco.add(id);
  }
  diritti.pz_riporto_88b3990 = Array.from(elenco);
  return diritti;
}

// src/features/plaza/pass.server.ts
function firmatario(segreto, ambito, valido) {
  if (!segreto || segreto.length < 32) throw Error("Firma Plaza assente");
  const utf8 = new TextEncoder();
  const key = crypto.subtle.importKey(
    "raw",
    utf8.encode(segreto),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
  async function firma(m) {
    return new Uint8Array(await crypto.subtle.sign("HMAC", await key, utf8.encode(m)));
  }
  async function alias(userId) {
    const hex = Array.from(
      (await firma("pz7/persona/" + userId)).slice(0, 16),
      (v) => v.toString(16).padStart(2, "0")
    ).join("");
    return hex.replace(/^(........)(....)(....)(....)(.*)$/, "$1-$2-$3-$4-$5");
  }
  async function emetti(dati) {
    const payload = JSON.stringify({
      ...dati,
      scade: Date.now() + 45e3,
      uso: crypto.randomUUID()
    });
    const sig = await firma(ambito + payload);
    return btoa(String.fromCharCode(...sig)) + "." + btoa(String.fromCharCode(...utf8.encode(payload)));
  }
  async function leggi(ticket) {
    if (typeof ticket !== "string" || ticket.length > 6e3) throw Error();
    const [sig, b64, ...rest] = ticket.split(".");
    if (!sig || !b64 || rest.length) throw Error();
    const payload = new TextDecoder().decode(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)));
    if (!await crypto.subtle.verify(
      "HMAC",
      await key,
      Uint8Array.from(atob(sig), (c) => c.charCodeAt(0)),
      utf8.encode(ambito + payload)
    ))
      throw Error();
    const t = JSON.parse(payload);
    if (!valido(t) || !(t.scade > Date.now()) || !t.uso || !t.id) throw Error();
    return t;
  }
  return { alias, emetti, leggi };
}
function firmaVault(segreto) {
  return firmatario(
    segreto,
    "pz7/vault-esercizio/",
    (t) => typeof t.id === "string" && /^[a-f0-9-]{36}$/.test(t.id)
  );
}

// servizi/plaza/vault/portafoglio.ts
import { randomUUID } from "node:crypto";

// src/features/residence/listino.ts
var listino = {
  freccette: ["Freccette", 5e3, "Parete nord"],
  orbita: ["Pixel Invasion", 5e3, "Arcade"],
  prisma: ["Neon Breaker", 7500, "Arcade"],
  maze: ["Zeta Maze", 1e4, "Arcade"],
  rush: ["Zeta Rush", 12500, "Arcade"],
  racer: ["Retro Racer", 15e3, "Arcade"],
  radio: ["Impianto musicale", 2e4, "Console"],
  biliardo: ["Biliardo", 25e3, "Sala giochi"],
  ballo: ["Pista da ballo", 5e4, "Salone"],
  bar: ["Bar premium", 75e3, "Parete nord"],
  luxury: ["Allestimento Luxury", 15e4, "Conversazione"]
};
var articoli = Object.keys(listino);

// servizi/plaza/emporio.ts
var creditoProva = articoli.reduce((s, k) => s + listino[k][1], 0);

// servizi/plaza/vault/conto.ts
var schemaL2 = `CREATE TABLE IF NOT EXISTS l2_ricevute (
 utente TEXT NOT NULL, operazione TEXT NOT NULL, gioco TEXT NOT NULL, istante INTEGER NOT NULL,
 addebito INTEGER NOT NULL CHECK(addebito>=0), accredito INTEGER NOT NULL CHECK(accredito>=0),
 saldo INTEGER NOT NULL CHECK(saldo>=0), causale TEXT NOT NULL, PRIMARY KEY(utente,operazione)) STRICT;
 CREATE INDEX IF NOT EXISTS l2_estratto ON l2_ricevute(utente,istante DESC);
 CREATE TABLE IF NOT EXISTS l2_sessioni(utente TEXT PRIMARY KEY, dati TEXT NOT NULL) STRICT;
 CREATE TABLE IF NOT EXISTS l2_tavoli(id TEXT PRIMARY KEY,dati TEXT NOT NULL) STRICT;`;
var codice = (k) => typeof k === "string" && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(k);

// servizi/plaza/vault/portafoglio.ts
var definitivo = (e) => e?.definitivo === true;
var ServePosta = class extends Error {
  constructor(giro, famiglia, importo) {
    super("Posta da prenotare");
    this.giro = giro;
    this.famiglia = famiglia;
    this.importo = importo;
  }
};
var famiglie = {
  blackjack: "blackjack",
  roulette: "roulette",
  corsa: "virtual",
  lost: "slot",
  khepri: "slot",
  orbita: "slot",
  marea: "slot",
  jungle: "slot",
  eclisse: "slot"
};
function famigliaDi(gioco) {
  const f = Object.entries(famiglie).find(([k]) => gioco.startsWith(k));
  if (!f) throw Error("Gioco non abilitato al portafoglio");
  return f[1];
}
function contoPortafoglio(db, ponte, tempo = Date.now, attese = [400, 1200]) {
  db.exec(
    schemaL2 + `CREATE TABLE IF NOT EXISTS l2_saldi(utente TEXT PRIMARY KEY, conto TEXT NOT NULL,
  saldo INTEGER NOT NULL CHECK(saldo>=0), pausa INTEGER NOT NULL DEFAULT 0, letto INTEGER NOT NULL,
  posta INTEGER NOT NULL DEFAULT 0 CHECK(posta>=0), giro TEXT, voce TEXT, chiave TEXT) STRICT;
 CREATE TABLE IF NOT EXISTS l2_giri(utente TEXT NOT NULL, giro TEXT NOT NULL, voce TEXT NOT NULL,
  famiglia TEXT NOT NULL, esposto INTEGER NOT NULL CHECK(esposto>=0), PRIMARY KEY(utente,giro)) STRICT;
 CREATE TABLE IF NOT EXISTS l2_uscite(n INTEGER PRIMARY KEY AUTOINCREMENT, utente TEXT NOT NULL,
  tipo TEXT NOT NULL, atteso INTEGER NOT NULL CHECK(atteso>=0), dati TEXT NOT NULL) STRICT;
 CREATE INDEX IF NOT EXISTS l2_uscite_di ON l2_uscite(utente,n);`
  );
  const riga = db.prepare("SELECT * FROM l2_saldi WHERE utente=?");
  const inArrivo = db.prepare("SELECT COALESCE(SUM(atteso),0) AS n FROM l2_uscite WHERE utente=?");
  const annota = db.prepare("UPDATE l2_saldi SET saldo=? WHERE utente=?");
  const registra = db.prepare(`INSERT INTO l2_saldi(utente,conto,saldo,pausa,letto) VALUES(?,?,?,?,?)
    ON CONFLICT(utente) DO UPDATE SET saldo=excluded.saldo,pausa=MAX(pausa,excluded.pausa),letto=excluded.letto`);
  const prenotata = db.prepare(
    "UPDATE l2_saldi SET saldo=?,posta=?,giro=?,voce=?,chiave=? WHERE utente=? AND posta=0"
  );
  const consumata = db.prepare(
    "UPDATE l2_saldi SET posta=0,giro=NULL,voce=NULL,chiave=NULL WHERE utente=? AND posta=? AND giro=?"
  );
  const giro = db.prepare("SELECT voce,esposto FROM l2_giri WHERE utente=? AND giro=?");
  const apri = db.prepare("INSERT OR REPLACE INTO l2_giri VALUES(?,?,?,?,?)");
  const chiudi2 = db.prepare("DELETE FROM l2_giri WHERE utente=? AND giro=?");
  const accoda = db.prepare("INSERT INTO l2_uscite(utente,tipo,atteso,dati) VALUES(?,?,?,?)");
  const prima = db.prepare("SELECT n,tipo,dati FROM l2_uscite WHERE utente=? ORDER BY n LIMIT 1");
  const tolta = db.prepare("DELETE FROM l2_uscite WHERE n=?");
  const sospesi = db.prepare("SELECT DISTINCT utente FROM l2_uscite");
  const ricevuta2 = db.prepare("INSERT INTO l2_ricevute VALUES (?,?,?,?,?,?,?,?)");
  const verifica = db.prepare("SELECT causale FROM l2_ricevute WHERE utente=? AND operazione=?");
  const storico = db.prepare(
    "SELECT operazione,gioco,istante,addebito,accredito,saldo,causale FROM l2_ricevute WHERE utente=? ORDER BY istante DESC,rowid DESC LIMIT 40"
  );
  const pausaSessione = db.prepare(
    "SELECT json_extract(dati,'$.prossima') AS fine FROM l2_sessioni WHERE utente=? AND json_extract(dati,'$.fine')='pausa'"
  );
  const impegni = db.prepare(
    "SELECT 1 AS si FROM l2_saldi s JOIN l2_giri g ON g.utente=s.utente WHERE s.conto=? LIMIT 1"
  );
  function leggi(u) {
    const r = riga.get(u);
    return r ? Number(r.saldo) + Number(r.posta) + Number(inArrivo.get(u).n) : 0;
  }
  function transazione(azione2) {
    db.exec("BEGIN IMMEDIATE");
    try {
      const r = azione2();
      db.exec("COMMIT");
      return r;
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  function movimento(u, key, gioco, costo, ritorno, nota, ora = tempo(), g = {}) {
    if (!db.isTransaction || ![costo, ritorno].every((v) => Number.isSafeInteger(v) && v >= 0))
      throw Error("Movimento non valido");
    const saldo = leggi(u);
    if (costo > saldo || !Number.isSafeInteger(saldo - costo + ritorno))
      throw Error("Saldo insufficiente");
    const nome = g.voce ?? gioco;
    const aperto = giro.get(u, nome);
    let voce = aperto && String(aperto.voce), esposto = Number(aperto?.esposto ?? 0);
    if (costo) {
      const r = riga.get(u);
      if (r?.giro !== nome || Number(r.posta) !== costo)
        throw new ServePosta(nome, g.famiglia ?? famigliaDi(gioco), costo);
      voce = String(r.voce);
      if (consumata.run(u, costo, nome).changes !== 1) throw Error("Prenotazione non valida");
      esposto += costo;
    }
    if (!voce && ritorno) throw Error("Incasso senza una posta aperta");
    if (voce) {
      const resta = g.esposto ?? Math.max(0, esposto - ritorno);
      if (resta > esposto) throw Error("Posta residua non valida");
      if (ritorno || resta !== esposto || g.dati !== void 0)
        accoda.run(
          u,
          "movimento",
          ritorno,
          JSON.stringify({
            voce,
            chiave: randomUUID(),
            gioco: g.famiglia ?? famigliaDi(gioco),
            addebito: 0,
            accredito: ritorno,
            esposto: resta,
            rimborso: g.rimborso === true,
            nota: nota.slice(0, 400),
            dati: g.dati
          })
        );
      if (resta) apri.run(u, nome, voce, g.famiglia ?? famigliaDi(gioco), resta);
      else chiudi2.run(u, nome);
    }
    ricevuta2.run(u, key, gioco, ora, costo, ritorno, saldo - costo + ritorno, nota);
    return saldo - costo + ritorno;
  }
  const file = /* @__PURE__ */ new Map();
  function inFila(u, lavoro) {
    const f = file.get(u) ?? { coda: Promise.resolve(), n: 0 };
    if (f.n >= 8) return Promise.reject(Error("Troppe operazioni in attesa"));
    f.n++;
    const p = f.coda.then(lavoro);
    f.coda = p.catch(() => {
    }).finally(() => {
      if (--f.n === 0) file.delete(u);
    });
    file.set(u, f);
    return p;
  }
  const respira = (ms) => new Promise((ok) => setTimeout(ok, ms));
  async function insisti(fn) {
    for (const ms of attese) {
      try {
        return await fn();
      } catch (e) {
        if (definitivo(e)) throw e;
        await respira(ms);
      }
    }
    return fn();
  }
  const conto = (u) => {
    const r = riga.get(u);
    if (!r) throw Error("Giocatore non riconosciuto");
    return String(r.conto);
  };
  function restituisci(u) {
    const r = riga.get(u);
    if (!r || !Number(r.posta)) return;
    transazione(() => {
      accoda.run(u, "annulla", Number(r.posta), JSON.stringify({ chiave: r.chiave }));
      consumata.run(u, Number(r.posta), String(r.giro));
    });
  }
  async function prenota(u, p) {
    const chiave = randomUUID(), voce = String(
      giro.get(u, p.giro)?.voce ?? (/^[0-9a-f-]{36}$/.test(p.giro) ? p.giro : randomUUID())
    );
    try {
      const r = await insisti(
        () => ponte.movimento({
          utente: conto(u),
          voce,
          chiave,
          gioco: p.famiglia,
          addebito: p.importo,
          accredito: 0
        })
      );
      if (!["ok", "ripetuto"].includes(r.esito) || prenotata.run(r.saldo, p.importo, p.giro, voce, chiave, u).changes !== 1)
        throw Error("Posta non prenotata");
    } catch (e) {
      if (definitivo(e)) {
        const r = await ponte.giocatore(conto(u));
        annota.run(r.saldo, u);
        return;
      }
      accoda.run(u, "annulla", 0, JSON.stringify({ chiave }));
      throw e;
    }
  }
  async function esegui(u, azione2) {
    try {
      return await inFila(u, async () => {
        try {
          for (let i = 0; i < 3; i++) {
            try {
              return azione2();
            } catch (e) {
              if (!(e instanceof ServePosta)) throw e;
              restituisci(u);
              await prenota(u, e);
            }
          }
          throw Error("Posta non confermata");
        } finally {
          restituisci(u);
        }
      });
    } finally {
      void scarica();
    }
  }
  const inCorso = /* @__PURE__ */ new Map();
  let riprova, pazienza = 1e3, fermo = false;
  async function scaricaUno(u) {
    for (let x = prima.get(u); x; x = prima.get(u)) {
      const d = JSON.parse(String(x.dati));
      let saldo;
      try {
        const r = x.tipo === "annulla" ? await ponte.annulla(conto(u), d.chiave) : await ponte.movimento({ utente: conto(u), ...d });
        saldo = r.saldo;
        if (r.esito === "ignorato")
          console.warn(
            "Zeta Royale · movimento senza effetto su un giro già chiuso",
            d.voce ?? d.chiave
          );
      } catch (e) {
        if (!definitivo(e)) throw e;
        console.error(
          "Zeta Royale · movimento rifiutato",
          d.voce ?? d.chiave,
          e.message
        );
      }
      transazione(() => {
        tolta.run(Number(x.n));
        if (saldo !== void 0) annota.run(saldo, u);
      });
    }
  }
  async function scarica() {
    const esiti2 = await Promise.all(
      sospesi.all().map(({ utente }) => {
        const u = String(utente);
        const gia = inCorso.get(u);
        if (gia) return gia;
        const invio = inFila(u, () => scaricaUno(u)).then(
          () => true,
          () => false
        ).finally(() => inCorso.delete(u));
        inCorso.set(u, invio);
        return invio;
      })
    );
    clearTimeout(riprova);
    riprova = void 0;
    if (esiti2.every(Boolean)) pazienza = 1e3;
    else if (!fermo) {
      riprova = setTimeout(() => void scarica(), pazienza);
      pazienza = Math.min(3e4, pazienza * 2);
    }
    return !sospesi.all().length;
  }
  return {
    leggi,
    movimento,
    transazione,
    esegui,
    scarica,
    pausa: (u) => Math.max(Number(pausaSessione.get(u)?.fine ?? 0), Number(riga.get(u)?.pausa ?? 0)),
    usata: (u, k) => verifica.get(u, k)?.causale,
    storico: (u) => storico.all(u),
    /** Collega il profilo al suo portafoglio e rilegge il saldo se non è fresco. */
    entra(u, utente, prima2) {
      const r = riga.get(u);
      if (r && tempo() - Number(r.letto) < 4e3) return Promise.resolve();
      return inFila(u, async () => {
        const nuovo = !Number(riga.get(u)?.letto ?? 0);
        const v = await insisti(() => ponte.giocatore(utente));
        if (nuovo) prima2?.(v);
        registra.run(u, utente, v.saldo, v.pausa, tempo());
      });
    },
    /** Una schedina già pagata prima del riavvio. Nessun movimento, solo il segno del giro. */
    riapri(u, utente, voce, famiglia, esposto) {
      db.prepare("INSERT OR IGNORE INTO l2_saldi(utente,conto,saldo,letto) VALUES(?,?,0,0)").run(
        u,
        utente
      );
      apri.run(u, voce, voce, famiglia, esposto);
    },
    impegnato: (utente) => !!impegni.get(utente),
    async ferma(entro = 5e3) {
      fermo = true;
      clearTimeout(riprova);
      const limite = tempo() + entro;
      while (!await scarica() && tempo() < limite) await respira(300);
      return !sospesi.all().length;
    }
  };
}

// servizi/plaza/vault/laterali.ts
function laterali(a, b, c, pp, tre) {
  const seme = (n) => Math.floor(n / 13);
  const [x, y, z] = [a % 13, b % 13, c % 13].sort((a2, b2) => a2 - b2);
  const colore2 = seme(a) === seme(b) && seme(b) === seme(c);
  const tris = x === z;
  const scala = y === x + 1 && z === y + 1 || x === 0 && y === 11 && z === 12;
  const coppia = a % 13 !== b % 13 ? 0 : a === b ? 26 : seme(a) % 2 === seme(b) % 2 ? 13 : 7;
  const combinazione = tris && colore2 ? 101 : scala && colore2 ? 41 : tris ? 31 : scala ? 11 : colore2 ? 6 : 0;
  return {
    pp,
    tre,
    pari: pp * coppia,
    trio: tre * combinazione,
    iniziali: [a, b, c],
    coppia: coppia === 26 ? "Coppia perfetta" : coppia === 13 ? "Stesso colore" : coppia === 7 ? "Coppia mista" : "Nessuna coppia",
    terna: combinazione === 101 ? "Tris dello stesso seme" : combinazione === 41 ? "Scala colore" : combinazione === 31 ? "Tris" : combinazione === 11 ? "Scala" : combinazione === 6 ? "Colore" : "Nessuna combinazione"
  };
}
function descrivi(l) {
  if (!l) return "";
  return (l.pp ? " · PP " + l.pp + " · " + (l.coppia ?? "") + " → " + (l.pari ?? 0) : "") + (l.tre ? " · 21+3 " + l.tre + " · " + (l.terna ?? "") + " → " + (l.trio ?? 0) : "");
}

// servizi/plaza/vault/motore.ts
import { randomInt } from "node:crypto";

// src/features/vault/regole.ts
var cabinet = (t) => t === "lost" || t === "orbita" || t === "marea" || t === "khepri" || t === "jungle";
var piloti = ["Maestrale", "Aurora", "Saetta", "Eclisse"];
var virtuali = {
  navette: { titolo: "Navette", esiti: piloti },
  calcio: { titolo: "Calcio", esiti: ["1 · Nord PZ", "X · Pareggio", "2 · Sud PZ"] },
  cavalli: { titolo: "Cavalli", esiti: ["Levante", "Fulmine", "Rubino", "Cometa"] }
};
var programma = ["Atene", "Roma", "Monaco", "Tokyo"];
var pagamenti = [5, 8, 11, 16, 25];
var rapide = [100, 500, 1e3, 5e3, 1e4];
var posta = [2, 4, 6, 10, 20, 50, ...rapide, 2500, 25e3, 5e4];
var limiti = {
  blackjack: 5e4,
  esposizione: 2e5,
  roulette: 1e4,
  giro: 5e4,
  zone: 16,
  slot: 1e4,
  libro: 1e4
};
var tempiL2 = {
  blackjack: 1e4,
  roulette: 15e3,
  decisione: 18e3,
  ruota: 3e3,
  risultati: 2e3,
  // Due mani, due risultati da leggere.
  divise: 5e3
};
function verificaPosta(t, gioco) {
  return typeof t === "number" && Number.isSafeInteger(t) && t <= limiti[gioco] && (gioco === "blackjack" ? t >= 2 && t % 2 === 0 : gioco === "roulette" ? t > 0 : gioco === "libro" ? t >= 100 && t % 20 === 0 : posta.some((n) => n === t));
}
function incassoSicuro(saldo, costo, massimo) {
  return [saldo, costo, massimo, saldo - costo, saldo - costo + massimo].every(
    (n) => Number.isSafeInteger(n) && n >= 0
  );
}
var lateraleValida = (x) => typeof x === "number" && Number.isSafeInteger(x) && x >= 0 && x <= limiti.blackjack;
function erroreVentuno(posta2, pp, tre, saldo) {
  if (!verificaPosta(posta2, "blackjack")) return "Principale pari da 2 a 50.000 ZC";
  if (!lateraleValida(pp) || !lateraleValida(tre)) return "Ogni laterale da 0 a 50.000 ZC intere";
  if (posta2 + pp + tre > limiti.esposizione) return "Superato il limite complessivo della mano";
  if (posta2 + pp + tre > saldo) return "Saldo disponibile insufficiente";
  if (!incassoSicuro(saldo, posta2 + pp + tre, posta2 * 2.5 + pp * 26 + tre * 101)) return "Importo oltre il limite di sicurezza";
}
var libro = {
  simboli: ["Piuma", "Anfora", "Loto", "Chiave", "Falco", "Codice", "Wild", "Scatter"],
  pesi: [4, 4, 3, 3, 2, 2, 1, 1],
  premi: [
    [5, 14, 44],
    [7, 19, 57],
    [11, 26, 78],
    [15, 34, 105],
    [23, 50, 160],
    [31, 74, 230]
  ],
  scatter: [2, 5, 12],
  linee: [
    "00000",
    "11111",
    "22222",
    "01210",
    "21012",
    "00100",
    "22122",
    "11011",
    "11211",
    "01110",
    "21112",
    "10101",
    "12121",
    "01010",
    "21212",
    "00122",
    "22100",
    "10001",
    "12221",
    "21010"
  ]
};
var numero = (v) => typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 36;
var corona = [
  0,
  32,
  15,
  19,
  4,
  21,
  2,
  25,
  17,
  34,
  6,
  27,
  13,
  36,
  11,
  30,
  8,
  23,
  10,
  5,
  24,
  16,
  33,
  1,
  20,
  14,
  31,
  9,
  22,
  18,
  29,
  7,
  28,
  12,
  35,
  3,
  26
];
var colore = (v) => v === 0 ? "verde" : corona.indexOf(v) % 2 === 1 ? "rosso" : "nero";
var minuti = 10;
var capienza = 12;
var dotazione = 40;
var intervallo = 24 * 36e5;
var durata = minuti * 6e4;
var fineOfferta = (ora) => (Math.floor(ora / durata) + 1) * durata;
var respiro = 2200;
function totale(carte) {
  let somma = 0, asso = false;
  for (const n of carte) {
    const v = n % 13 + 1;
    if (v === 1) asso = true;
    somma += Math.min(10, v);
  }
  return somma + (asso && somma <= 11 ? 10 : 0);
}
function azione(t) {
  return t?.punto === "blackjack" && t.premio === null ? t : void 0;
}

// src/features/vault/tavolo.ts
var stessoRango = (carte) => carte.length === 2 && carte[0] % 13 === carte[1] % 13;
function ostacolo(p, posta2) {
  const dopo = p.mani.reduce((s, h) => s + h.posta, 0) + posta2;
  if (dopo + (p.lati?.pp ?? 0) + (p.lati?.tre ?? 0) > limiti.esposizione) return "limite";
  if (!incassoSicuro(p.punti, posta2, dopo * 2 + (p.lati?.pari ?? 0) + (p.lati?.trio ?? 0)))
    return "saldo";
}
function divisione(p, n) {
  const m = p.mani[n];
  if (!m || m.stop || p.mani.length !== 1 || !stessoRango(m.carte)) return;
  return { costo: m.posta, manca: Math.max(0, m.posta - p.punti), motivo: ostacolo(p, m.posta) };
}
function opzioni(p, n) {
  const m = p.mani[n];
  if (!m || m.stop || m.carte.length < 2 || totale(m.carte) >= 21) return [];
  const a = ["Carta", "Stai"];
  if (m.carte.length === 2 && !ostacolo(p, m.posta)) {
    a.push("Raddoppia");
    if (divisione(p, n)) a.push("Dividi");
  }
  return a;
}
function zone() {
  const elenco = {};
  const tutti = Array.from({ length: 37 }, (_, i) => i);
  for (const n of tutti) {
    elenco[String(n)] = [n];
    if (n === 0) for (let k = 1; k <= 3; k++) elenco["0/" + k] = [0, k];
    if (!n) continue;
    if (n <= 33) elenco[n + "/" + (n + 3)] = [n, n + 3];
    if (n % 3) {
      elenco[n + "/" + (n + 1)] = [n, n + 1];
      if (n <= 32) elenco[n + "…" + (n + 4)] = [n, n + 1, n + 3, n + 4];
    }
    if (n % 3 === 1) {
      elenco[n + "–" + (n + 2)] = [n, n + 1, n + 2];
      if (n <= 31) elenco[n + "–" + (n + 5)] = tutti.slice(n, n + 6);
    }
  }
  elenco["0–3"] = [0, 1, 2, 3];
  elenco["0–2"] = [0, 1, 2];
  elenco["0/2/3"] = [0, 2, 3];
  for (const c of ["rosso", "nero"]) elenco[c] = tutti.filter((n) => colore(n) === c);
  for (let i = 0; i < 3; i++) {
    elenco["Dozzina " + (i + 1)] = tutti.slice(i * 12 + 1, i * 12 + 13);
    elenco["Colonna " + (i + 1)] = tutti.filter((n) => n > 0 && (n - 1) % 3 === i);
  }
  elenco.pari = tutti.filter((n) => n > 0 && n % 2 === 0);
  elenco.dispari = tutti.filter((n) => n % 2);
  elenco["1–18"] = tutti.slice(1, 19);
  elenco["19–36"] = tutti.slice(19);
  return elenco;
}
var zoneEuropee = zone();
var naturale = (p) => p.mani.length === 1 && p.mani[0].carte.length === 2 && totale(p.mani[0].carte) === 21;
function maniPersonali(m) {
  return m.mani ?? [{ carte: m.tue, posta: m.posta, stop: m.premio !== null }];
}
function sceltaValida(v) {
  return numero(v) || typeof v === "string" && !/^\d+$/.test(v) && Object.hasOwn(zoneEuropee, v);
}

// servizi/plaza/vault/motore.ts
function esatte(o, ...chiavi) {
  return Object.keys(o).length === chiavi.length && chiavi.every((k) => Object.hasOwn(o, k));
}
function virtualeValido(disciplina, selezione, valore) {
  return typeof disciplina === "string" && Object.hasOwn(virtuali, disciplina) && typeof selezione === "number" && Number.isSafeInteger(selezione) && selezione >= 0 && selezione < virtuali[disciplina].esiti.length && verificaPosta(valore, "slot");
}
function valida2(v) {
  if (!v || typeof v !== "object" || Array.isArray(v)) return false;
  const o = v;
  if (o.tipo === "leggi") return esatte(o, "tipo");
  if (typeof o.chiave !== "string" || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(o.chiave) || !Number.isSafeInteger(o.versione) || Number(o.versione) < 0)
    return false;
  const base = ["chiave", "versione", "tipo"];
  if ((o.tipo === "blackjack" || o.tipo === "laterali") && (o.tavolo === 1 || o.tavolo === 2))
    base.push("tavolo");
  if (o.tipo === "corsa" && "posta" in o)
    return esatte(o, ...base, "posta", "disciplina", "selezione", "finoA") && Number.isSafeInteger(o.finoA) && virtualeValido(o.disciplina, o.selezione, o.posta);
  if (o.tipo === "corsa" || o.tipo === "carta" || o.tipo === "resta" || o.tipo === "dividi" || o.tipo === "raddoppia" || o.tipo === "fine" || o.tipo === "apri" || o.tipo === "pausa")
    return esatte(o, ...base);
  if (o.tipo === "laterali") return esatte(o, ...base, "posta", "pp", "tre") && verificaPosta(o.posta, "blackjack") && lateraleValida(o.pp) && lateraleValida(o.tre) && o.pp + o.tre > 0;
  if (o.tipo === "lost")
    return o.libro === true && esatte(o, ...base, "posta", "libro") && verificaPosta(o.posta, "libro");
  if (o.tipo === "eclisse") return esatte(o, ...base, "posta") && verificaPosta(o.posta, "libro");
  if (o.tipo === "khepri" && o.libro === true)
    return esatte(o, ...base, "posta", "libro") && verificaPosta(o.posta, "libro");
  if (!verificaPosta(
    o.posta,
    o.tipo === "blackjack" ? "blackjack" : o.tipo === "roulette" ? "roulette" : "slot"
  ))
    return false;
  if (o.tipo === "roulette") return sceltaValida(o.scelta) && esatte(o, ...base, "posta", "scelta");
  return (cabinet(o.tipo) || o.tipo === "blackjack") && esatte(o, ...base, "posta");
}
function moltiplicatore([a, b, c]) {
  if (a === b && b === c) return pagamenti[a];
  return a === b || b === c || a === c ? 1 : 0;
}
function ruota(n, s) {
  if (!sceltaValida(s)) return 0;
  const numeri = zoneEuropee[String(s)];
  return numeri.includes(n) ? 36 / numeri.length : 0;
}
function risolvi(m, estrai) {
  if (m.premio !== null) return;
  const mani = maniPersonali(m);
  const naturale2 = mani.length === 1 && mani[0].carte.length === 2 && totale(mani[0].carte) === 21;
  m.banco.push(estrai(52));
  if (mani.some((h) => totale(h.carte) <= 21)) {
    while (!naturale2 && totale(m.banco) < 17) m.banco.push(estrai(52));
  }
  const b = totale(m.banco), bj = b === 21 && m.banco.length === 2;
  m.premio = 0;
  for (const mano of mani) {
    const n = totale(mano.carte);
    mano.stop = true;
    if (n > 21) {
      mano.esito = "Perde";
      m.esito = "oltre 21";
    } else if (naturale2 && !bj) {
      mano.esito = "Blackjack";
      m.esito = "blackjack";
      m.premio += mano.posta * 5 / 2;
    } else if (n === b && naturale2 === bj) {
      mano.esito = "Parità";
      m.esito = "parità";
      m.premio += mano.posta;
    } else if (b > 21 || n > b) {
      mano.esito = "Vince";
      m.esito = b > 21 ? "banco oltre 21" : "vinci";
      m.premio += mano.posta * 2;
    } else {
      mano.esito = "Perde";
      m.esito = "vince il banco";
    }
  }
  if (mani.length > 1) m.esito = "mani separate";
  delete m.attiva;
}
function chiudi(stato, motivo, ora, estrai) {
  const aperta = azione(stato.turni.at(-1));
  if (aperta) {
    aperta.distribuita ??= aperta.data;
    aperta.data = ora;
    risolvi(aperta, estrai);
    stato.punti += aperta.premio ?? 0;
  }
  stato.fine = motivo;
  if (motivo === "pausa") stato.prossima = Math.max(ora + intervallo, stato.prossima);
}
function sessione(ora, versione) {
  return {
    iniziata: ora,
    versione,
    scade: ora + durata,
    prossima: ora + intervallo,
    fine: "",
    punti: dotazione,
    turni: []
  };
}
var sorteggio = (n) => randomInt(n);
function muovi(s, m, ora, estrai) {
  const t = s.turni.at(-1), mano = azione(t);
  if (m.tipo === "pausa") {
    chiudi(s, "pausa", ora, estrai);
    return;
  }
  if (s.fine || ora >= s.scade || ora < s.iniziata || m.tipo === "apri") return "pausa";
  if (m.tipo === "fine") {
    chiudi(s, "uscita", ora, estrai);
    return;
  }
  if (m.tipo === "carta" || m.tipo === "resta" || m.tipo === "raddoppia" || m.tipo === "dividi") {
    if (!mano) return "turno";
    const mani = maniPersonali(mano), indice = mano.attiva ?? 0;
    const scelta = { carta: "Carta", resta: "Stai", raddoppia: "Raddoppia", dividi: "Dividi" }[m.tipo];
    if (!opzioni({ mani, punti: s.punti, lati: mano.lati }, indice).includes(scelta)) return "turno";
    const h = mani[indice];
    mano.distribuita ??= mano.data;
    if (m.tipo === "dividi" || m.tipo === "raddoppia") {
      s.punti -= h.posta;
      mano.posta += h.posta;
      if (m.tipo === "dividi") {
        h.stop = h.carte[0] % 13 === 0;
        const seconda = h.carte.pop();
        h.carte.push(estrai(52));
        mani.push({ carte: [seconda, estrai(52)], posta: h.posta, stop: h.stop });
      } else {
        h.posta *= 2;
        h.carte.push(estrai(52));
        h.stop = true;
      }
    } else if (m.tipo === "carta") h.carte.push(estrai(52));
    else h.stop = true;
    mano.mani = mani;
    mano.tue = mani[0].carte;
    mano.attiva = mani.findIndex(({ carte, stop }) => !stop && totale(carte) < 21);
    mano.data = ora;
    if (mano.attiva < 0) {
      risolvi(mano, estrai);
      s.punti += mano.premio ?? 0;
    }
  } else {
    if (mano || s.turni.length >= capienza) return "turno";
    if (t && ora - t.data < respiro) return "attesa";
    if (m.tipo === "corsa") {
      let virtuale;
      let costo = 0;
      if ("posta" in m) {
        if (m.finoA !== fineOfferta(ora)) return "aggiorna";
        if (!virtualeValido(m.disciplina, m.selezione, m.posta)) return "dati";
        const quota = virtuali[m.disciplina].esiti.length;
        costo = m.posta;
        if (!incassoSicuro(s.punti, costo, costo * quota)) return "credito";
        virtuale = { disciplina: m.disciplina, selezione: m.selezione, quota };
      }
      let ordine;
      if (virtuale?.disciplina === "calcio") {
        const esito = estrai(3);
        const base = estrai(3), alto = esito === 1 ? base : base + 1 + estrai(2);
        virtuale.gol = esito === 2 ? [base, alto] : [alto, base];
        ordine = [esito];
      } else {
        ordine = [0, 1, 2, 3];
        for (let i = 3; i > 0; i--) {
          const j = estrai(i + 1);
          [ordine[j], ordine[i]] = [ordine[i], ordine[j]];
        }
      }
      const pista = Math.floor(ora / (intervallo / programma.length)) % programma.length;
      const premio = virtuale && virtuale.selezione === ordine[0] ? costo * virtuale.quota : 0;
      s.punti = s.punti - costo + premio;
      s.turni.push({
        punto: "corsa",
        pista,
        ordine,
        data: ora,
        posta: costo,
        premio,
        ...virtuale ? { virtuale } : {}
      });
    } else if ("posta" in m) {
      const moltiplicatoreMax = m.tipo === "roulette" ? 36 : m.tipo === "blackjack" || m.tipo === "laterali" ? 2.5 : m.tipo === "eclisse" ? 225 : m.libro ? 242 : 25;
      if (!incassoSicuro(s.punti, m.posta, m.posta * moltiplicatoreMax)) return "credito";
      if (m.tipo === "roulette") {
        const uscito = estrai(37);
        s.turni.push({
          punto: "roulette",
          scelta: m.scelta,
          uscito,
          premio: m.posta * ruota(uscito, m.scelta),
          posta: m.posta,
          data: ora
        });
      } else if (m.tipo === "blackjack" || m.tipo === "laterali") {
        if (m.tipo === "laterali" && erroreVentuno(m.posta, m.pp, m.tre, s.punti)) return "credito";
        const nuova = {
          punto: "blackjack",
          tue: [estrai(52), estrai(52)],
          banco: [estrai(52)],
          posta: m.posta,
          esito: "in corso",
          premio: null,
          data: ora
        };
        if (m.tipo === "laterali") {
          const l = nuova.lati = laterali(nuova.tue[0], nuova.tue[1], nuova.banco[0], m.pp, m.tre);
          s.punti += l.pari + l.trio - l.pp - l.tre;
        }
        if (totale(nuova.tue) === 21) risolvi(nuova, estrai);
        s.turni.push(nuova);
      } else if (m.tipo === "eclisse") {
        const rulli = Array.from({ length: 15 }, () => {
          let n = estrai(20);
          return pesiEclisse.findIndex((p) => (n -= p) < 0);
        });
        s.turni.push({ punto: "lost", posta: m.posta, data: ora, rulli, ...eclisse(rulli, m.posta) });
      } else if ((m.tipo === "lost" || m.tipo === "khepri") && m.libro) {
        const rulli = Array.from({ length: 15 }, () => {
          let n = estrai(20);
          return libro.pesi.findIndex((p) => (n -= p) < 0);
        });
        s.turni.push({
          punto: m.tipo,
          posta: m.posta,
          data: ora,
          rulli,
          ...m.tipo === "lost" ? codicePerduto(rulli, m.posta) : pagina(rulli, m.posta)
        });
      } else {
        const rulli = [estrai(5), estrai(5), estrai(5)];
        s.turni.push({
          punto: m.tipo,
          rulli,
          posta: m.posta,
          premio: m.posta * moltiplicatore(rulli),
          data: ora
        });
      }
      s.punti += (s.turni.at(-1)?.premio ?? 0) - m.posta;
    } else return "dati";
  }
  if (!azione(s.turni.at(-1))) {
    if (s.turni.length >= capienza) s.fine = "limite";
    else if (s.punti < posta[0]) s.fine = "punti";
  }
}
function pagina(rulli, posta2) {
  if (!verificaPosta(posta2, "libro") || rulli.length !== 15 || !rulli.every((n) => Number.isInteger(n) && n >= 0 && n < 8))
    throw Error("Griglia non valida");
  const scatter = rulli.filter((n) => n === 7).length;
  const dati = {
    linee: [],
    scatter,
    bonus: scatter < 3 ? 0 : posta2 * libro.scatter[Math.min(scatter - 3, 2)]
  };
  let premio = dati.bonus;
  libro.linee.forEach((traccia, indice) => {
    let migliore;
    libro.premi.forEach((quote, simbolo) => {
      let n = 0;
      while (n < 5) {
        const x = rulli[3 * n + Number(traccia[n])];
        if (x !== 6 && x !== simbolo) break;
        n++;
      }
      if (n < 3) return;
      const valore = posta2 / 20 * quote[n - 3];
      if (valore > (migliore?.premio ?? 0))
        migliore = { indice, simbolo, lunghezza: n, premio: valore };
    });
    if (migliore) {
      premio += migliore.premio;
      dati.linee.push(migliore);
    }
  });
  return { libro: dati, premio };
}
function codicePerduto(rulli, posta2) {
  const base = pagina(rulli, posta2);
  if (base.libro.scatter < 3) return base;
  const griglia = rulli.slice(), espansi = [];
  for (let i = 0; i < 5; i++)
    if (rulli.slice(i * 3, i * 3 + 3).includes(5)) {
      espansi.push(i);
      griglia.fill(5, i * 3, i * 3 + 3);
    }
  const migliori = new Map(base.libro.linee.map((l) => [l.indice, l]));
  for (const l of pagina(griglia, posta2).libro.linee)
    if (l.premio > (migliori.get(l.indice)?.premio ?? 0)) migliori.set(l.indice, l);
  const linee = [...migliori.values()].sort((a, b) => a.indice - b.indice);
  return {
    libro: { ...base.libro, espansi, linee },
    premio: linee.reduce((s, l) => s + l.premio, base.libro.bonus)
  };
}
var pesiEclisse = [2, 2, 3, 4, 4, 3, 1, 1];
var premiEclisse = [
  [28, 74, 215],
  [18, 39, 112],
  [11, 28, 72],
  [8, 19, 54],
  [6, 14, 41],
  [15, 34, 90]
];
function eclisse(rulli, posta2) {
  if (!verificaPosta(posta2, "libro") || rulli.length !== 15 || !rulli.every((n) => n in pesiEclisse))
    throw Error("Griglia non valida");
  const scatter = rulli.filter((n) => n === 6).length;
  const bonus = posta2 * (scatter >= 5 ? 10 : scatter === 4 ? 4 : scatter === 3 ? 2 : 0);
  const dati = { linee: [], scatter, bonus };
  libro.linee.forEach((traccia, indice) => {
    let migliore;
    premiEclisse.forEach((quote, simbolo) => {
      let n = 0;
      while (n < 5 && [7, simbolo].includes(rulli[3 * n + Number(traccia[n])])) n++;
      if (n < 3) return;
      const premio = posta2 / 20 * quote[n - 3];
      if (premio > (migliore?.premio ?? 0)) migliore = { indice, simbolo, lunghezza: n, premio };
    });
    if (migliore) dati.linee.push(migliore);
  });
  return {
    tema: "eclisse",
    libro: dati,
    premio: dati.linee.reduce((n, l) => n + l.premio, bonus)
  };
}

// src/features/vault/regiaBanco.ts
var tempoGiro = 520;
var partenzaCarta = (i) => i * 700;
var durataBanco = (n) => n > 1 ? partenzaCarta(n - 1) + tempoGiro : 0;

// src/features/vault/ripeti.ts
var edizionePanno = "zc-gratuite/21-eu/3";
var sommaPile = (pile) => pile.reduce((s, p) => s + p.posta, 0);
function controllaPile(pile, saldo) {
  if (!Array.isArray(pile) || !pile.length) return "Aggiungi almeno una zona";
  if (pile.length > limiti.zone) return "Massimo 16 zone per giro";
  const lette = /* @__PURE__ */ new Set();
  for (const p of pile) {
    if (!p || typeof p.zona !== "string" || !Object.hasOwn(zoneEuropee, p.zona))
      return "Zona non disponibile";
    if (lette.has(p.zona)) return "Una sola pila per zona";
    lette.add(p.zona);
    if (!verificaPosta(p.posta, "roulette")) return "Da 1 a 10.000 ZC per zona";
  }
  const valore = sommaPile(pile);
  if (valore > limiti.giro) return "Superato il limite di 50.000 ZC per giro";
  if (valore > saldo) return "Saldo insufficiente. Modifica le puntate";
  if (!incassoSicuro(saldo, valore, valore * 36)) return "Importo oltre il limite di sicurezza";
  return "";
}

// servizi/plaza/vault/singolo.ts
function singolo(db, c, ora = Date.now, estrai = sorteggio, attesa = durata) {
  let anticipo = 0;
  const cerca = db.prepare("SELECT dati FROM l2_sessioni WHERE utente=?");
  const salva = db.prepare("INSERT OR REPLACE INTO l2_sessioni VALUES(?,?)");
  const daPagare = db.prepare(
    "SELECT utente FROM l2_sessioni WHERE json_extract(dati,'$.bancoFinoA')<=?"
  );
  const scadute = db.prepare(
    "SELECT utente FROM l2_sessioni WHERE json_extract(dati,'$.scade')<=? AND json_extract(dati,'$.turni[#-1].premio') IS NULL AND json_extract(dati,'$.turni[#-1].punto')='blackjack'"
  );
  function richiesta(u, m) {
    if (!valida2(m)) return { ok: false, motivo: "dati" };
    return c.transazione(() => {
      const r = cerca.get(u), adesso = ora() + anticipo, s = r ? JSON.parse(String(r.dati)) : sessione(adesso, 0);
      s.punti = c.leggi(u);
      const ultima = s.turni.at(-1);
      if (s.bancoFinoA && s.bancoFinoA <= adesso && ultima?.punto === "blackjack") {
        c.movimento(
          u,
          "banco/" + s.versione,
          "blackjack",
          0,
          ultima.premio ?? 0,
          "Principale " + ultima.posta + " · " + ultima.esito + " → " + (ultima.premio ?? 0) + descrivi(ultima.lati) + " · Netto " + ((ultima.premio ?? 0) - ultima.posta + (ultima.lati ? ultima.lati.pari + ultima.lati.trio - ultima.lati.pp - ultima.lati.tre : 0)),
          adesso,
          { esposto: 0 }
        );
        s.punti = c.leggi(u);
        delete s.bancoFinoA;
        salva.run(u, JSON.stringify(s));
      }
      function registra(id, nome, costo2, nota2) {
        const ultima2 = s.turni.at(-1);
        if (nome === "blackjack" && ultima2?.punto === "blackjack" && ultima2.premio !== null && ultima2.data === adesso && ultima2.banco.length > 1) {
          s.bancoFinoA = adesso + durataBanco(ultima2.banco.length);
          s.punti -= ultima2.premio;
        }
        const accredito = s.punti - c.leggi(u) + costo2;
        const resta = s.turni.at(-1);
        const aperta = resta?.punto === "blackjack" && (!!azione(resta) || !!s.bancoFinoA);
        c.movimento(u, id, nome, costo2, accredito, nota2, adesso, { esposto: aperta ? resta.posta : 0 });
        s.versione++;
        salva.run(u, JSON.stringify(s));
      }
      if (s.scade <= adesso && azione(s.turni.at(-1))) {
        chiudi(s, "tempo", adesso, estrai);
        registra("termine/" + s.versione, "blackjack", 0, "Fine tempo · banco");
      }
      if (s.fine !== "pausa" || s.prossima <= adesso) {
        s.fine = "";
        s.prossima = 0;
      }
      if (!azione(s.turni.at(-1))) s.scade = adesso + attesa;
      function vista() {
        if (s.bancoFinoA) {
          const pubblico = structuredClone(s);
          const mano2 = pubblico.turni.at(-1);
          if (mano2?.punto === "blackjack") {
            mano2.esito = "in corso";
            mano2.premio = 0;
            mano2.mani?.forEach((m2) => delete m2.esito);
          }
          return { ok: true, ora: adesso, stato: pubblico };
        }
        return { ok: true, ora: adesso, stato: s };
      }
      if (m.tipo === "leggi") return vista();
      const nota = JSON.stringify(m, Object.keys(m).sort()), vecchia = c.usata(u, m.chiave);
      if (vecchia !== void 0) {
        const precedente = m.tipo === "laterali" && vecchia === JSON.stringify([m.tipo, m.versione, m.posta, m.pp, m.tre]);
        return vecchia === nota || precedente ? vista() : { ok: false, motivo: "dati" };
      }
      if (s.bancoFinoA) return { ...vista(), ok: false, motivo: "attesa" };
      if (m.versione !== s.versione || m.tipo === "apri")
        return { ok: false, motivo: "aggiorna", stato: s, ora: adesso };
      if (s.fine === "pausa") return { ok: false, motivo: "pausa", stato: s, ora: adesso };
      const mano = azione(s.turni.at(-1));
      const costo = "posta" in m ? m.posta + (m.tipo === "laterali" ? m.pp + m.tre : 0) : m.tipo === "dividi" || m.tipo === "raddoppia" ? mano?.mani?.[mano.attiva ?? 0]?.posta ?? mano?.posta ?? 0 : 0;
      if (s.turni.length >= capienza && !mano) s.turni.shift();
      const errore = muovi(s, m, adesso, estrai);
      if (errore)
        return {
          ok: false,
          motivo: errore,
          stato: r ? { ...JSON.parse(String(r.dati)), punti: c.leggi(u) } : s,
          ora: adesso
        };
      if (["limite", "punti", "uscita"].includes(s.fine)) s.fine = "";
      if (m.tipo === "fine") s.prossima = 0;
      if ((m.tipo === "laterali" || m.tipo === "blackjack") && m.tavolo) {
        s.proposte21 ??= {};
        s.proposte21[m.tavolo] = {
          tavolo: "solo21/" + m.tavolo,
          gioco: "blackjack",
          edizione: edizionePanno,
          principale: m.posta,
          pp: m.tipo === "laterali" ? m.pp : 0,
          tre: m.tipo === "laterali" ? m.tre : 0
        };
      }
      registra(m.chiave, mano || m.tipo === "laterali" ? "blackjack" : m.tipo, costo, nota);
      return vista();
    });
  }
  function manutenzione(margine = 0) {
    anticipo = margine;
    const adesso = ora() + anticipo, utenti = [...scadute.all(adesso), ...daPagare.all(adesso)];
    for (const r of utenti) richiesta(String(r.utente), { tipo: "leggi" });
    anticipo = 0;
    return utenti.length > 0;
  }
  return { richiesta, manutenzione };
}

// servizi/plaza/vault/tavoli.ts
import { randomInt as randomInt2 } from "node:crypto";

// servizi/plaza/ingressi.ts
function ingressi(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS pass_consumato (
      uso TEXT PRIMARY KEY, fine INTEGER NOT NULL
    ) STRICT;
    CREATE INDEX IF NOT EXISTS scadenza_pass ON pass_consumato(fine)`);
  const usa = db.prepare("INSERT INTO pass_consumato VALUES(?,?) ON CONFLICT(uso) DO NOTHING"), rimuovi = db.prepare("DELETE FROM pass_consumato WHERE fine<=?");
  const pulisci = () => rimuovi.run(Date.now());
  pulisci();
  return {
    pulisci,
    accetta(t) {
      if (!Number.isSafeInteger(t.scade) || t.scade <= Date.now() || !t.uso) return false;
      return usa.run(t.uso, t.scade).changes === 1;
    }
  };
}

// servizi/plaza/vault/tavoli.ts
function crea(id) {
  return {
    id,
    rev: 0,
    giro: 0,
    fase: "attesa",
    scade: 0,
    mano: 0,
    banco: [],
    storico: [],
    posti: [],
    mazzo: []
  };
}
function scopri(t, ora) {
  t.fase = "banco";
  t.turno = void 0;
  t.inizio = ora;
  t.scade = ora + durataBanco(t.banco.length);
}
function esiti(t, ora) {
  t.fase = "risultati";
  t.turno = void 0;
  if (t.uscito !== void 0) t.inizio = ora;
  t.scade = ora + (t.posti.some((p) => p.mani.length > 1) ? tempiL2.divise : tempiL2.risultati);
  const banco = totale(t.banco), bj = banco === 21 && t.banco.length === 2;
  for (const p of t.posti) {
    const prima = p.punti;
    if (t.uscito !== void 0 && p.puntate.length) {
      const n = t.uscito;
      const premio = p.puntate.reduce((s, v) => {
        const a = zoneEuropee[v.zona];
        return s + (a.includes(n) ? v.posta * 36 / a.length : 0);
      }, 0);
      p.punti += premio;
      p.esito = "Ritorno " + premio;
      p.ultimo = "N° " + n + " · " + p.esito + " ZC";
    }
    for (const m of p.mani) {
      const v = totale(m.carte), black = naturale(p);
      const fattore = v > 21 ? 0 : bj ? black ? 1 : 0 : black ? 2.5 : banco > 21 || v > banco ? 2 : v === banco ? 1 : 0;
      m.esito = v > 21 ? "Sballato" : fattore === 0 ? "Perde" : fattore === 1 ? "Parità" : black ? "Blackjack" : "Vince";
      p.punti += m.posta * fattore;
    }
    const principale = p.punti - prima;
    const ritorno = principale + (p.lati?.pari ?? 0) + (p.lati?.trio ?? 0);
    const addebito = impegno(p);
    if (addebito) {
      p.punti = prima + ritorno;
      p.liquidazione = {
        giro: t.giro,
        data: ora,
        addebito,
        principale,
        ritorno,
        netto: ritorno - addebito,
        ...p.lati ? { lati: p.lati } : {},
        ...t.uscito !== void 0 ? { uscito: t.uscito } : {}
      };
    }
    if (p.mani.length)
      p.ultimo = p.mani.map((m) => totale(m.carte) + " " + m.esito).join(" / ") + " · banco " + banco + (banco > 21 ? " sballato" : "") + riepilogo(p);
  }
  t.storico = [t.uscito !== void 0 ? "N° " + t.uscito : "Banco " + banco, ...t.storico].slice(
    0,
    12
  );
}
function prossimo(t, ora, pesca) {
  for (const p of t.posti) {
    if (naturale(p)) continue;
    const i = p.mani.findIndex((m) => !m.stop && totale(m.carte) < 21);
    if (i >= 0) {
      t.turno = p.posto;
      t.mano = i;
      t.fase = "turno";
      t.inizio = ora;
      t.scade = ora + tempiL2.decisione;
      return;
    }
  }
  while (totale(t.banco) < 17) t.banco.push(pesca());
  scopri(t, ora);
}
function scadenza(t, ora, estrai = (n) => randomInt2(n)) {
  if (!t.scade || ora < t.scade) return false;
  const fineBanco = t.fase === "banco";
  const pesca = () => t.mazzo.pop();
  if (t.fase === "risultati") {
    t.scade = 0;
    t.fase = "attesa";
    t.banco = [];
    t.uscito = void 0;
    t.bersaglio = void 0;
    t.singolo = void 0;
    t.inizio = void 0;
    t.mazzo = [];
    for (const p of t.posti) {
      p.mani = [];
      p.lati = void 0;
      p.puntate = [];
      p.esito = void 0;
      p.passi = [];
      p.pronto = false;
      p.ammesso = true;
    }
  } else if (t.fase === "banco") {
    esiti(t, ora);
  } else if (t.fase === "turno") {
    t.posti.find((p) => p.posto === t.turno).mani[t.mano].stop = true;
    prossimo(t, ora, pesca);
  } else if (t.id.startsWith("roulette")) {
    if (t.fase === "ruota") {
      t.uscito = t.bersaglio;
      esiti(t, ora);
    } else {
      t.bersaglio = estrai(37);
      t.fase = "ruota";
      t.inizio = ora;
      t.scade = ora + tempiL2.ruota;
    }
  } else {
    t.mazzo = Array.from({ length: 6 * 52 }, (_, i) => i % 52);
    for (let i = t.mazzo.length - 1; i > 0; i--) {
      const j = estrai(i + 1);
      [t.mazzo[i], t.mazzo[j]] = [t.mazzo[j], t.mazzo[i]];
    }
    for (let i = 0; i < 2; i++) {
      for (const p of t.posti) if (p.mani.length) p.mani[0].carte.push(pesca());
      t.banco.push(pesca());
    }
    for (const p of t.posti) if (p.lati && p.mani.length) {
      const [a, b] = p.mani[0].carte;
      p.lati = laterali(a, b, t.banco[0], p.lati.pp, p.lati.tre);
    }
    if (totale(t.banco) === 21) scopri(t, ora);
    else prossimo(t, ora, pesca);
  }
  if (!fineBanco) t.gesto = ora;
  t.rev++;
  return true;
}
function apriGiro(t, ora, r) {
  if (t.fase === "attesa") {
    t.giro++;
    t.inizio = ora;
    t.fase = "puntate";
    for (const g of t.posti) g.ammesso = g.online;
    t.singolo = t.posti.filter((g) => g.ammesso).length === 1;
    t.scade = t.singolo ? 0 : ora + (r ? tempiL2.roulette : tempiL2.blackjack);
  }
}
function gioca(t, p, m, ora) {
  if (m?.pile !== void 0 && !["attesa", "puntate"].includes(t.fase)) return false;
  if (!m || m.rev !== t.rev || !t.posti.includes(p) || !p.online || t.scade && ora >= t.scade)
    return false;
  if (t.fase === "attesa" || t.fase === "puntate") {
    const r = t.id.startsWith("roulette");
    const { pp = 0, tre = 0 } = m;
    if (![pp, tre].every(lateraleValida) || (r || m.tipo !== "Punta") && (pp || tre)) return false;
    if (t.fase === "puntate" && (p.ammesso === false || p.pronto)) return false;
    if (m.pile !== void 0) {
      if (!r || m.tipo !== "Conferma" || m.edizione !== edizionePanno || m.zona !== void 0 || m.posta !== void 0 || impegno(p) || controllaPile(m.pile, p.punti)) return false;
      const costo = sommaPile(m.pile);
      p.puntate = m.pile.map(({ zona, posta: posta2 }) => ({ zona, posta: posta2 }));
      p.passi = structuredClone(p.puntate);
      p.punti -= costo;
      p.pronto = true;
      apriGiro(t, ora, true);
    } else if (m.tipo === "Annulla" || m.tipo === "Cancella") {
      if (!r || !p.puntate.length || t.fase !== "puntate") return false;
      p.passi ??= structuredClone(p.puntate);
      if (m.tipo === "Cancella") {
        p.punti += impegno(p);
        p.passi = [];
        p.puntate = [];
      } else {
        const ultimo = p.passi.pop();
        const pila = p.puntate.find((x) => x.zona === ultimo.zona);
        pila.posta -= ultimo.posta;
        p.punti += ultimo.posta;
        p.puntate = p.puntate.filter((x) => x.posta);
      }
      if (!t.posti.some((g) => impegno(g))) {
        t.fase = "attesa";
        t.scade = 0;
        t.singolo = void 0;
        t.inizio = void 0;
        for (const g of t.posti) {
          g.pronto = false;
          g.ammesso = true;
        }
      }
      t.rev++;
      return true;
    } else if (m.tipo === "Conferma") {
      if (t.fase !== "puntate") return false;
      p.pronto = true;
    } else {
      const c = m.posta;
      if (m.tipo !== "Punta" || !verificaPosta(c, r ? "roulette" : "blackjack") || !incassoSicuro(p.punti, c + pp + tre, r ? (impegno(p) + c) * 36 : c * 2.5 + pp * 26 + tre * 101))
        return false;
      if (r) {
        const zona = m.zona;
        if (typeof zona !== "string" || !Object.hasOwn(zoneEuropee, zona) || impegno(p) + c > limiti.giro)
          return false;
        const pila = p.puntate.find((x) => x.zona === zona);
        if ((pila?.posta ?? 0) + c > limiti.roulette || !pila && p.puntate.length >= limiti.zone)
          return false;
        p.passi ??= structuredClone(p.puntate);
        p.passi.push({ zona, posta: c });
        if (pila) pila.posta += c;
        else p.puntate.push({ zona, posta: c });
      } else {
        if (p.mani.length || erroreVentuno(c, pp, tre, p.punti)) return false;
        if (pp || tre) p.lati = { pp, tre };
        p.mani.push({ posta: c, carte: [], stop: false });
        p.pronto = true;
      }
      apriGiro(t, ora, r);
      p.punti -= c + pp + tre;
    }
    if (t.posti.every((g) => g.ammesso === false || g.pronto)) t.scade = ora;
  } else {
    if (t.fase !== "turno" || p.posto !== t.turno || !opzioni(p, t.mano).includes(m.tipo))
      return false;
    const mano = p.mani[t.mano], pesca = () => t.mazzo.pop();
    if (m.tipo === "Dividi") {
      p.punti -= mano.posta;
      mano.stop = mano.carte[0] % 13 === 0;
      p.mani.push({ posta: mano.posta, stop: mano.stop, carte: [mano.carte.pop(), pesca()] });
      mano.carte.push(pesca());
    } else {
      if (m.tipo === "Raddoppia") {
        p.punti -= mano.posta;
        mano.posta *= 2;
      }
      if (m.tipo !== "Stai") mano.carte.push(pesca());
      mano.stop = m.tipo !== "Carta";
    }
    prossimo(t, ora, pesca);
  }
  t.gesto = ora;
  t.rev++;
  return true;
}
var riepilogo = (p) => descrivi(p.lati);
var impegno = (p) => (p.lati?.pp ?? 0) + (p.lati?.tre ?? 0) + [...p.mani, ...p.puntate].reduce((s, m) => s + m.posta, 0);
var momento = (t, u) => {
  const p = t.posti.find((g) => g.alias === u);
  const quando = t.fase === "attesa" || t.fase === "puntate" ? ["puntate", t.fase === "attesa" ? t.giro + 1 : t.giro] : [t.fase, t.giro, t.turno, t.mano];
  return JSON.stringify([quando, p?.mani, p?.puntate, p?.lati]);
};
function sala(db, c, id) {
  db.exec(`CREATE TABLE IF NOT EXISTS l2_ripeti (
    utente TEXT NOT NULL, tavolo TEXT NOT NULL, dati TEXT NOT NULL,
    PRIMARY KEY (utente,tavolo)) STRICT`);
  const ricorda = db.prepare("INSERT OR REPLACE INTO l2_ripeti VALUES (?,?,?)");
  const precedente = db.prepare("SELECT dati FROM l2_ripeti WHERE utente=? AND tavolo=?");
  const r = db.prepare("SELECT dati FROM l2_tavoli WHERE id=?").get(id);
  const salva = db.prepare("INSERT OR REPLACE INTO l2_tavoli VALUES(?,?)");
  let attuale2 = r ? JSON.parse(String(r.dati)) : crea(id);
  for (const p of attuale2.posti) {
    p.online = false;
    p.assente ??= Date.now();
  }
  const recenti = [attuale2];
  function rivista(rev, u) {
    const visto = recenti.find((t) => t.rev === rev);
    return visto && momento(visto, u) === momento(attuale2, u) ? attuale2.rev : void 0;
  }
  function modifica(fn, ora = Date.now(), azione2, estrai) {
    const t = structuredClone(attuale2);
    const risultato = c.transazione(() => {
      const prima = /* @__PURE__ */ new Map();
      for (const p of t.posti) {
        p.punti = c.leggi(p.alias);
        prima.set(p.alias, p.punti);
      }
      let costo = 0, nota = "";
      if (azione2) {
        const { u, m } = azione2;
        if (!m || !codice(m.chiave) || !Number.isSafeInteger(m.rev) || typeof m.tipo !== "string" || m.tipo.length > 12 || m.posta !== void 0 && !Number.isSafeInteger(m.posta) || m.zona !== void 0 && (typeof m.zona !== "string" || m.zona.length > 24))
          return "dati";
        if (![m.pp, m.tre].every((n) => n === void 0 || lateraleValida(n)) || (m.pp || m.tre) && (m.tipo !== "Punta" || !id.startsWith("blackjack"))) return "dati";
        if (m.pile !== void 0 && (m.tipo !== "Conferma" || m.edizione !== edizionePanno || !id.startsWith("roulette") || controllaPile(m.pile, 1e7))) return "dati";
        if (m.edizione !== void 0 && m.edizione !== edizionePanno) return "dati";
        nota = JSON.stringify([
          id,
          m.rev,
          m.tipo,
          m.zona,
          m.posta,
          ...m.pp || m.tre ? [m.pp, m.tre] : [],
          ...m.pile ? [m.edizione, m.pile.map((p2) => [p2.zona, p2.posta])] : []
        ]);
        const gia = c.usata(u, m.chiave);
        if (gia !== void 0) return gia === nota ? "duplicata" : "dati";
        const p = t.posti.find((g) => g.alias === u);
        const rev = azione2.rev ?? m.rev;
        if (!p || rev !== t.rev) return "aggiorna";
        if (m.pile && sommaPile(m.pile) > p.punti) return "credito";
        if ((m.pile || ["Punta", "Dividi", "Raddoppia"].includes(m.tipo)) && c.pausa(u) > ora) return "pausa";
        if (m.tipo === "Punta" && verificaPosta(m.posta, id.startsWith("roulette") ? "roulette" : "blackjack") && p.punti < m.posta + (m.pp ?? 0) + (m.tre ?? 0))
          return "credito";
        if (m.tipo === "Punta" && !verificaPosta(m.posta, id.startsWith("roulette") ? "roulette" : "blackjack")) return "dati";
        const pre = impegno(p);
        if (!gioca(t, p, { ...m, rev }, ora)) return "turno";
        if (t.fase === "puntate" && t.scade && t.scade <= ora) scadenza(t, ora, estrai);
        costo = Math.max(0, impegno(p) - pre);
        if (m.tipo === "Punta" && id.startsWith("blackjack")) {
          ricorda.run(u, id, JSON.stringify({
            tavolo: id,
            edizione: edizionePanno,
            gioco: "blackjack",
            principale: m.posta,
            pp: m.pp ?? 0,
            tre: m.tre ?? 0
          }));
        }
      } else if (!fn(t) && !scadenza(t, ora, estrai)) return "invariata";
      const chiusura = t.fase === "risultati" && attuale2.fase !== "risultati";
      for (const p of t.posti) {
        const u = p.alias, io = azione2?.u === u, spesa = io ? costo : 0;
        const delta = p.punti - (prima.get(u) ?? p.punti);
        if (io)
          c.movimento(u, azione2.m.chiave, id, spesa, chiusura ? 0 : delta + spesa, nota, ora, {
            esposto: chiusura ? void 0 : impegno(p),
            rimborso: ["Annulla", "Cancella"].includes(azione2.m.tipo)
          });
        if (t.fase === "ruota" && attuale2.fase !== "ruota" && p.puntate.length) {
          ricorda.run(u, id, JSON.stringify({
            tavolo: id,
            edizione: edizionePanno,
            gioco: "roulette",
            pile: p.puntate
          }));
        }
        if (chiusura && impegno(p)) {
          const dettagli = t.uscito !== void 0 ? "N° " + t.uscito : "Banco " + totale(t.banco) + " · " + p.mani.map((m) => totale(m.carte) + " " + m.esito).join(", ") + riepilogo(p);
          const liquidata = p.liquidazione;
          if (!liquidata || liquidata.giro !== t.giro || liquidata.ritorno !== delta + spesa)
            throw Error("Liquidazione non riconciliata");
          c.movimento(
            u,
            id + "/" + t.giro,
            id,
            0,
            liquidata.ritorno,
            dettagli + " · Principale " + liquidata.principale + " · Netto " + liquidata.netto,
            ora,
            { esposto: 0 }
          );
        }
      }
      salva.run(id, JSON.stringify(t));
      return "ok";
    });
    if (risultato === "ok") {
      attuale2 = t;
      recenti.push(t);
      if (recenti.length > 24) recenti.shift();
    }
    return risultato;
  }
  return {
    ultima(u) {
      const row = precedente.get(u, id);
      return row ? JSON.parse(String(row.dati)) : void 0;
    },
    get stato() {
      return attuale2;
    },
    rivista,
    modifica
  };
}
function tavoli(io, db, chiave, c, conferma) {
  const spazio = io.of("/tavoli-l2"), pass = ingressi(db), firma = firmaVault(chiave);
  const sale = new Map(
    ["blackjack1", "blackjack2", "roulette1", "roulette2"].map((id) => [id, sala(db, c, id)])
  );
  const utenti = /* @__PURE__ */ new Map();
  let attivo = true;
  const gesti = /* @__PURE__ */ new Map();
  function comunica(t) {
    const { mazzo, posti, banco, ...pubblico } = t;
    for (const g of posti) {
      const s = utenti.get(g.alias);
      if (!s || s.data.tavolo !== t.id) continue;
      const vista = {
        ...pubblico,
        ora: Date.now(),
        io: g.posto,
        ultima: sale.get(t.id)?.ultima(g.alias),
        pausa: c.pausa(g.alias),
        banco: t.fase === "turno" ? banco.slice(0, 1) : banco,
        posti: posti.map(({ alias, assente, passi, ...p }) => ({
          ...p,
          liquidazione: alias === g.alias ? p.liquidazione : void 0,
          punti: alias === g.alias ? c.leggi(alias) : 0
        }))
      };
      s.emit("quadro", vista);
    }
  }
  async function confermato(x) {
    try {
      await conferma?.();
      if (attivo) comunica(x.stato);
      return true;
    } catch {
      if (attivo) spazio.disconnectSockets(true);
      return false;
    }
  }
  spazio.use(async (s, next) => {
    try {
      const p = await firma.leggi(s.handshake.auth?.ticket), id = s.handshake.auth?.tavolo;
      if (!p.cassa || !p.modello || !sale.has(id) || p.scade <= Date.now() || !pass.accetta(p) || s.conn.readyState !== "open")
        throw Error();
      s.data = { id: p.id, modello: p.modello, tavolo: id };
      next();
    } catch {
      next(Error("Accesso non disponibile"));
    }
  });
  function ritira(t, p, ora) {
    if (!t.singolo || t.fase !== "puntate" || !p.puntate.length) return;
    const online = p.online;
    p.online = true;
    const importo = impegno(p);
    if (gioca(t, p, { tipo: "Cancella", rev: t.rev }, ora))
      c.movimento(
        p.alias,
        t.id + "/rimborso/" + t.giro,
        t.id,
        0,
        importo,
        "Tappeto annullato",
        ora,
        { esposto: 0, rimborso: true }
      );
    p.online = online;
  }
  spazio.on("connection", (s) => {
    const u = s.data.id, x = sale.get(s.data.tavolo);
    function nega(m) {
      s.emit("avviso", m);
      s.disconnect(true);
    }
    if (!x.stato.posti.some((p) => p.alias === u) && x.stato.posti.length >= 3)
      return nega("Tavolo al completo. Prova il secondo tavolo.");
    for (const altro of sale.values())
      if (altro !== x) {
        const p = altro.stato.posti.find((g) => g.alias === u);
        if (!p) continue;
        if (impegno(p) && altro.stato.fase !== "risultati")
          return nega("Turno in corso a " + altro.stato.id + ". Rientra al tuo tavolo.");
        altro.modifica((t) => {
          t.posti = t.posti.filter((p2) => p2.alias !== u);
          t.rev++;
          return true;
        });
        comunica(altro.stato);
      }
    const ex = utenti.get(u);
    utenti.set(u, s);
    ex?.disconnect(true);
    x.modifica((t) => {
      let p = t.posti.find((p2) => p2.alias === u);
      if (!p) {
        p = {
          alias: u,
          ammesso: t.fase === "attesa",
          posto: [1, 2, 3].find((n) => t.posti.every((g) => g.posto !== n)),
          punti: c.leggi(u),
          online: true,
          mani: [],
          puntate: []
        };
        t.posti.push(p);
        t.posti.sort((a, b) => a.posto - b.posto);
      }
      p.online = true;
      p.modello = s.data.modello;
      p.assente = void 0;
      t.rev++;
      return true;
    });
    comunica(x.stato);
    const max = setTimeout(() => {
      s.emit("rinnova");
      s.disconnect(true);
    }, 12 * 6e4);
    let alzato = false, ultima = 0;
    s.on("gesto", (nome) => {
      const t = x.stato, io2 = t.posti.find((p) => p.alias === u);
      if (!io2?.online || alzato || utenti.get(u) !== s || Date.now() < (gesti.get(u) ?? 0) || t.fase === "banco" || t.fase === "ruota" || !["hello", "clap", "laugh", "wonder", "like", "palm", "tease", "win", "sad", "gg"].includes(nome)) return;
      gesti.set(u, Date.now() + 4e3);
      for (const p of t.posti) if (p.online) utenti.get(p.alias)?.emit("gesto", { nome, posto: io2.posto });
    });
    s.on("mossa", async (m, ack) => {
      if (utenti.get(u) !== s) return;
      const ora = Date.now();
      const rispondi = (r) => {
        if (typeof ack === "function") ack(r);
        else if (r !== "ok" && r !== "duplicata")
          s.emit("avviso", "Azione non confermata. Verifica il tavolo.");
      };
      if (ora - ultima < 180) return rispondi("attesa");
      ultima = ora;
      try {
        const r = await c.esegui(
          u,
          () => x.modifica(() => false, Date.now(), { u, m, rev: x.rivista(m?.rev, u) })
        );
        if (r === "ok" || r === "duplicata") {
          if (!await confermato(x)) return rispondi("servizio");
        } else comunica(x.stato);
        rispondi(r);
      } catch {
        rispondi("servizio");
      }
    });
    s.on("aggiorna", () => {
      if (Date.now() - ultima > 900) {
        ultima = Date.now();
        comunica(x.stato);
      }
    });
    s.once("alzati", () => {
      alzato = true;
      s.disconnect();
    });
    s.once("disconnect", () => {
      clearTimeout(max);
      if (utenti.get(u) !== s) return;
      utenti.delete(u);
      x.modifica((t) => {
        const p = t.posti.find((g) => g.alias === u);
        if (!p) return false;
        if (alzato) ritira(t, p, Date.now());
        p.online = false;
        p.assente = alzato ? 0 : Date.now();
        if (alzato && (t.fase === "risultati" || !impegno(p))) {
          t.posti = t.posti.filter((g) => g !== p);
          if (t.fase === "puntate" && t.posti.every((g) => g.ammesso === false || g.pronto))
            t.scade = Date.now();
        }
        t.rev++;
        return true;
      });
      void confermato(x);
    });
  });
  const timer = setInterval(() => {
    const ora = Date.now();
    for (const [id, fino] of gesti) if (ora >= fino) gesti.delete(id);
    for (const x of sale.values()) {
      const t = x.stato;
      const esce = (p) => !p.online && ora - (p.assente ?? ora) >= 45e3 && (!impegno(p) || t.singolo && t.fase === "puntate");
      if (!(t.scade && ora >= t.scade) && !t.posti.some(esce)) continue;
      if (x.modifica((s) => {
        const n = s.posti.length;
        for (const p of s.posti) if (esce(p)) ritira(s, p, ora);
        s.posti = s.posti.filter((p) => !esce(p));
        if (n === s.posti.length) return false;
        s.rev++;
        return true;
      }, ora) === "ok")
        void confermato(x);
    }
  }, 200);
  return () => {
    attivo = false;
    clearInterval(timer);
    spazio.disconnectSockets(true);
  };
}

// servizi/plaza/vault/reale.ts
var ammessi = /* @__PURE__ */ new Set([
  "leggi",
  "apri",
  "fine",
  "pausa",
  "corsa",
  "roulette",
  "blackjack",
  "laterali",
  "carta",
  "resta",
  "dividi",
  "raddoppia",
  "lost",
  "khepri",
  "orbita",
  "marea",
  "jungle",
  "eclisse"
]);
function bancoRoyale(opz) {
  const db = new DatabaseSync(":memory:");
  const conto = contoPortafoglio(db, opz.ponte);
  const solo = singolo(db, conto, Date.now, sorteggio, 5 * 6e4);
  const firma = firmaVault(opz.chiave);
  const io = new Server(opz.http, {
    path: opz.percorso,
    transports: ["websocket"],
    serveClient: false,
    maxHttpBufferSize: 8192,
    destroyUpgrade: false,
    cors: { origin: [...opz.origini] },
    allowRequest: (req, done) => done(null, opz.origini.includes(req.headers.origin ?? "") && opz.pronto())
  });
  const conferma = async () => void conto.scarica();
  const fermaTavoli = tavoli(io, db, opz.chiave, conto, conferma);
  const timer = setInterval(() => {
    if (solo.manutenzione()) void conto.scarica();
  }, 1500);
  const inPausa = db.prepare("INSERT OR IGNORE INTO l2_sessioni VALUES(?,?)");
  return {
    db,
    conto,
    alias: (utente) => firma.alias(utente),
    async entra(u, utente, schede) {
      await conto.entra(u, utente, (v) => {
        if (v.pausa > Date.now())
          inPausa.run(
            u,
            JSON.stringify({ ...sessione(Date.now(), 0), fine: "pausa", prossima: v.pausa })
          );
        schede(u, v.schede);
      });
    },
    async gioca(u, m) {
      const tipo = m?.tipo;
      if (typeof tipo !== "string" || !ammessi.has(tipo))
        return { ok: false, motivo: "dati" };
      return conto.esegui(u, () => solo.richiesta(u, m));
    },
    posto: async (u, modello) => ({
      ticket: await firma.emetti({ id: u, modello, cassa: true })
    }),
    ferma() {
      clearInterval(timer);
      solo.manutenzione(6e4);
      fermaTavoli();
      io.disconnectSockets(true);
      io.engine.close();
    }
  };
}
async function personaggioDi(url, chiave, token) {
  const supabase = createClient(url, chiave, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    global: { headers: { Authorization: "Bearer " + token } }
  });
  const { data } = await supabase.auth.getUser(token);
  const user = data.user;
  if (!user) return modelliIniziali[0];
  const [xp, acquisti] = await Promise.all([
    supabase.from("wallets").select("zeta_prestige").eq("user_id", user.id).single(),
    supabase.from("pz_model_purchases").select("model_id").eq("user_id", user.id)
  ]);
  if (xp.error || acquisti.error) return modelliIniziali[0];
  const { owned } = inventory(
    xp.data.zeta_prestige,
    dirittiStorici(user),
    acquisti.data.map((m) => m.model_id)
  );
  return equipped(user.user_metadata.pz_model, owned) ?? modelliIniziali[0];
}
export {
  bancoRoyale,
  personaggioDi
};
