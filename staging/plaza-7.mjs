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
  const h = XP_PASSO / 2, b2 = XP_BASE - h;
  let l = ultimo + Math.floor((-b2 + Math.sqrt(b2 * b2 + 4 * h * (xp - XP_TABLE[ultimo - 1]))) / (2 * h));
  while (xpForLevel(l + 1) <= xp) l++;
  while (xpForLevel(l) > xp) l--;
  return l;
}
function levelProgress(xp) {
  const level = levelFromXp(xp);
  const floor = xpForLevel(level);
  const ceil = xpForLevel(level + 1);
  const current = xp - floor;
  const needed = ceil - floor;
  return { level, current, needed, ratio: needed > 0 ? current / needed : 0 };
}
var XP_AWARDS = {
  handPlayed: 25,
  handWon: 75,
  // in aggiunta a handPlayed
  sessionProfit: 100,
  // tavolo lasciato in utile
  twisterWin: 300,
  tournament: { first: 1e3, second: 500, third: 200 },
  missionClaimed: 150,
  cityCompleted: 500
};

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
function modelloRitirato(id2) {
  return typeof id2 === "string" && id2.length <= 64 && /^(?:pink[ _-]?panther|hoopz)$/i.test(id2.trim());
}

// src/features/players/collection.ts
function reward(city) {
  const stop = JOURNEY_STOPS.find((s) => s.id === city);
  if (!stop) throw Error("Destinazione Journey sconosciuta");
  const ingresso3 = stop.id === "pz-arena";
  const end = ingresso3 ? stop.levelStart - 1 : stop.levelEnd;
  return { city, name: stop.name, end, ingresso: ingresso3, livello: end + 1 };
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
var isSpecial = (id2) => id2 === "eclipse" || id2 === "onyx";
var grantKey = (id2) => "pz_journey_owned_" + id2;
var tappe = new Map(
  Object.entries(destinations).map(([id2, city]) => [id2, reward(city)])
);
var personaggi = [...models, ...opere];
var catalogo = Object.fromEntries(personaggi.map((id2) => [
  id2,
  { name: isModel(id2) ? nomi[id2] : artOnly[id2].name, stop: tappe.get(id2) ?? null }
]));
var roster = Object.fromEntries(models.map((id2) => [id2, catalogo[id2]]));
var personaggiDi = (city) => personaggi.filter((id2) => catalogo[id2].stop?.city === city);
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
    const id2 = idPersonaggio(s);
    if (id2) ordini.add(id2);
  }
  return [...ordini];
}
function inventarioAlLivello(level, grants = {}, acquired = []) {
  if (!Number.isSafeInteger(level) || level < 1) throw new RangeError("Livello non valido");
  const purchased = acquistiCanonici(acquired);
  const titoli2 = new Set(purchased);
  const prefisso = "pz_journey_owned_";
  for (const [flag, valore] of Object.entries(grants)) {
    if (!flag.startsWith(prefisso) || valore !== true) continue;
    const id2 = idPersonaggio(flag.slice(prefisso.length));
    if (id2 && !isSpecial(id2)) titoli2.add(id2);
  }
  const guadagnati = [];
  for (const id2 of viaggio) {
    if (level < catalogo[id2].stop.livello || titoli2.has(id2)) continue;
    guadagnati.push(id2);
    titoli2.add(id2);
  }
  for (const id2 of starters) titoli2.add(id2);
  return {
    owned: models.filter((id2) => titoli2.has(id2)),
    unlockedArt: opere.filter((id2) => titoli2.has(id2)),
    purchased,
    ereditati: Array.isArray(grants.pz_riporto_88b3990) ? acquistiCanonici(grants.pz_riporto_88b3990).filter((id2) => titoli2.has(id2)) : [],
    earned: guadagnati.filter(isModel),
    guadagnati
  };
}
function inventory(xp, grants, purchased = []) {
  if (!Number.isSafeInteger(xp) || xp < 0) throw new RangeError("XP non validi");
  return inventarioAlLivello(levelFromXp(xp), grants, purchased);
}
function equipped(value, owned) {
  const id2 = modelloRitirato(value) ? "giarack" : idPersonaggio(value);
  return isModel(id2) && owned.includes(id2) ? id2 : null;
}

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
var fila = ["orbita", "prisma", "maze", "rush", "racer"];
function zona(id2, b2 = false) {
  const x2 = Number(b2);
  const forma = (x, z, rx, rz, h, yaw = 0) => ({
    x,
    z,
    rx,
    rz,
    h,
    yaw
  });
  switch (id2) {
    case "biliardo":
      return forma(23.62 + 0.32 * x2, 11.5, 1.435, 0.787, 0.9);
    case "bar":
      return forma(18.91 - 0.18 * x2, 7.85, 3.54, 1.31, 1.17);
    case "ballo":
      return forma(17.06 + 0.12 * x2, 12.74, 2.25, 2.25, 0);
    case "freccette":
      return forma(24.46 + 0.42 * x2, 6.91, 0.85, 0.23, 2.82);
    case "radio":
      return forma(12.74, 13.39 - 0.25 * x2, 0.46, 1.2, 1.12, Math.PI / 2);
    case "luxury":
      return forma(27.47, 16.96 + 0.34 * x2, 0.205, 1.9, 2.54, -Math.PI / 2);
    default:
      return forma(
        27.02 - 0.23 * x2,
        8.82 + fila.indexOf(id2) * 1.235,
        0.57,
        0.47,
        2.07,
        -Math.PI / 2
      );
  }
}
function ingombri(posti) {
  return articoli.filter((id2) => posti[id2] !== 0 && id2 !== "ballo").map((id2) => zona(id2, posti[id2] === 2));
}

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

// servizi/plaza/vault/fonti.ts
var stati = ["programmato", "in corso", "sospeso", "annullato", "terminato"];
function riga(e) {
  const chiuso = e.stato === "sospeso" || e.stato === "annullato";
  const punteggio = !chiuso && Array.isArray(e.risultato) && e.risultato.length === 2 && e.risultato.every((n) => Number.isSafeInteger(n) && n >= 0) ? e.risultato.join(" – ") : void 0;
  return {
    id: e.id,
    titolo: e.titolo.trim().slice(0, 140),
    inizio: e.inizio,
    settore: e.settore,
    stato: e.stato,
    punteggio
  };
}
async function palinsesto(settore2, fonte2, ora = Date.now()) {
  if (settore2 === "corsa" || settore2 === "virtuale") {
    const oggi = Math.floor(ora / 864e5) * 864e5;
    return {
      simulato: true,
      eventi: programma.map((titolo2, i) => ({
        id: "navette-" + i,
        inizio: oggi + i * 216e5,
        titolo: titolo2,
        settore: "corsa"
      }))
    };
  }
  if (!fonte2 || !(fonte2.autorizzataFinoA > ora))
    return { simulato: false, eventi: [], disponibile: false };
  const elenco = await fonte2.leggi(settore2, AbortSignal.timeout(3500));
  const mappa = /* @__PURE__ */ new Map();
  for (const e of elenco) {
    if (!e || e.settore !== settore2 || !Number.isSafeInteger(e.inizio) || Math.abs(e.inizio) > 864e13 || typeof e.id !== "string" || e.id.length > 96 || !e.id.trim() || typeof e.titolo !== "string" || !e.titolo.trim() || e.stato !== void 0 && !stati.includes(e.stato) || !Number.isSafeInteger(e.revisione ?? 0))
      continue;
    const prima = mappa.get(e.id);
    const delta2 = (e.revisione ?? 0) - (prima?.revisione ?? 0);
    if (prima && (delta2 < 0 || !delta2 && (prima.stato === "annullato" || prima.stato === "sospeso" && e.stato !== "annullato")))
      continue;
    mappa.set(e.id, e);
  }
  const eventi = Array.from(mappa.values()).sort((a, b2) => a.inizio - b2.inizio).slice(0, 100).map(riga);
  return { simulato: false, eventi, disponibile: true };
}
function tabellone(fonte2) {
  const memoria = /* @__PURE__ */ new Map();
  let prossimo2 = 0, fallimenti = 0;
  return async (settore2) => {
    const ora = Date.now();
    if (settore2 === "corsa" || settore2 === "virtuale")
      return { ...await palinsesto(settore2), stato: "simulazione" };
    if (!fonte2 || ora >= fonte2.autorizzataFinoA) return { stato: "scollegato", eventi: [] };
    const esistente = memoria.get(settore2);
    if (ora < prossimo2) return { stato: "riconnessione", eventi: [] };
    try {
      let r2 = esistente;
      const versione2 = fonte2.versione?.();
      if (!r2 || r2.fino <= ora || r2.versione !== versione2) {
        r2 = {
          versione: versione2,
          fino: ora + (settore2 === "diretta" ? 5e3 : 6e4),
          risposta: palinsesto(settore2, fonte2, ora)
        };
        memoria.set(settore2, r2);
      }
      const data = await r2.risposta;
      if (Date.now() >= fonte2.autorizzataFinoA) throw Error();
      if (memoria.get(settore2) !== r2 || fonte2.versione?.() !== versione2)
        return { stato: "aggiornamento", eventi: [] };
      fallimenti = 0;
      return { ...data, stato: "collegato" };
    } catch {
      memoria.delete(settore2);
      prossimo2 = Date.now() + Math.min(6e4, 2e3 * 2 ** Math.min(5, fallimenti++));
      return { stato: "riconnessione", eventi: [] };
    }
  };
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
  for (const id2 of inclusi) {
    const chiave = grantKey(id2);
    if (!Object.hasOwn(diritti, chiave)) diritti[chiave] = true;
    if (diritti[chiave] === true) elenco.add(id2);
  }
  diritti.pz_riporto_88b3990 = Array.from(elenco);
  return diritti;
}

// src/features/plaza/identita.server.ts
async function verificaProfilo(context) {
  const { supabase, userId } = context;
  const [profilo, account, livello, modelli, amici] = await Promise.all([
    supabase.from("profiles").select("display_name,username").eq("id", userId).single(),
    supabase.auth.getUser(),
    supabase.from("wallets").select("zeta_prestige").eq("user_id", userId).single(),
    supabase.from("pz_model_purchases").select("model_id").eq("user_id", userId),
    supabase.rpc("i_miei_amici")
  ]);
  if (profilo.error || livello.error || modelli.error || amici.error || account.data.user?.id !== userId)
    throw Error("Presenza non disponibile");
  const username = profilo.data.username?.trim() || void 0;
  const nome = (profilo.data.display_name?.trim() || username || "").replace(/[\p{Cc}\u202a-\u202e\u2066-\u2069]/gu, "").slice(0, 32);
  if (!nome) throw Error("Completa il profilo");
  const inventario = context.tester ? [...models] : inventory(
    livello.data.zeta_prestige,
    dirittiStorici(account.data.user),
    modelli.data.map((m) => m.model_id)
  ).owned;
  const owned = context.tester ? inventario : inventario.filter((m) => !isSpecial(m));
  return { nome, username, owned, amici, userId, inventario };
}

// servizi/plaza/prova-integrata.ts
import { createServer as createServer2 } from "node:http";
import { randomBytes as randomBytes3 } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

// src/features/plaza/conferma.ts
function codiceConferma(v) {
  if (v === void 0) return;
  if (typeof v !== "string" || !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(v))
    throw Error("Richiesta di presenza non valida");
  return v;
}
var CONFERMA = "presenza:verifica";

// src/features/plaza/nomi.ts
var nomiPiani = {
  plaza: "Zeta Plaza",
  club: "Poker Lounge",
  future: "Zeta Royale",
  fashion: "Zeta Shop",
  prestige: "Zeta Residence"
};
var salaSport = "Zeta Bet";

// src/features/residence/pianta.ts
var salone = { sinistra: 12.22, destra: 27.74, fondo: 6.62, vetri: 20.48, y: -3.78 };
var scala = { x: 13.42, r: 1.064, da: 1.17, a: 8.73, n: 21 };
var ingressoCasa = { x: 20.48, z: 15.26, yaw: Math.PI + 0.073 };
var discesa = (z) => Math.min(1, Math.max(0, (z - scala.da) / (scala.a - scala.da)));
function quota(x, z) {
  if (x >= salone.sinistra && x <= scala.x + scala.r + 0.14 && z > scala.da)
    return discesa(z) * salone.y;
  return x >= salone.sinistra && z > salone.fondo - 0.15 ? salone.y : 0;
}
function interno(x, z, r2) {
  if (Math.abs(x - scala.x) < scala.r - r2 && z > -0.1 && z < scala.a + 1.5) return true;
  return x > salone.sinistra + r2 && x < salone.destra - r2 && z < salone.vetri - r2 && z > salone.fondo + r2 && (x > scala.x + scala.r + 0.13 + r2 || z > scala.a + r2);
}
var iniziali = {
  surface: 0,
  plan: 0,
  accent: 0,
  lamps: true,
  foliage: 0,
  ambience: 0
};
var catalogo2 = {
  giada: {
    nome: "Giada",
    categoria: "Verde",
    asset: "giada-2.glb",
    r: 0.5,
    h: 1.55,
    uso: "Fioriera",
    zona: "vetri",
    prezzo: null
  },
  meridiana: {
    nome: "Meridiana",
    categoria: "Luci",
    asset: "meridiana-2.glb",
    r: 0.36,
    h: 1.66,
    uso: "Luce da lettura",
    zona: "salotto",
    prezzo: null
  },
  selene: {
    nome: "Selene",
    categoria: "Tavolini",
    asset: "selene-2.glb",
    r: 0.6,
    h: 0.51,
    uso: "Tavolino da salotto",
    zona: "salotto",
    prezzo: null
  },
  lapis: {
    nome: "Lapis",
    categoria: "Sedute",
    asset: "lapis-2.glb",
    r: 0.47,
    h: 0.48,
    uso: "Siediti",
    zona: "salotto",
    prezzo: null
  }
};
var dotazione2 = Object.keys(catalogo2);
function originale() {
  return {
    finiture: { ...iniziali },
    arredi: [
      { id: "giada", x: 13.5, z: 19.5, giro: 0, variante: 0 },
      { id: "meridiana", x: 18.75, z: 19.25, giro: 4, variante: 0 },
      { id: "selene", x: 16.5, z: 18.5, giro: 1, variante: 0 },
      { id: "lapis", x: 15, z: 18, giro: 4, variante: 0 }
    ]
  };
}
function materiali(d) {
  if (!d || typeof d !== "object") return;
  const { surface, plan, accent, lamps, foliage, ambience } = d;
  if (typeof lamps !== "boolean" || [surface, plan, accent, foliage, ambience].some(
    (n, i) => !Number.isInteger(n) || n < 0 || n >= [3, 3, 4, 3, 4][i]
  ))
    return;
  return { surface, plan, accent, lamps, foliage, ambience };
}
function inZona(p) {
  const ing = catalogo2[p.id];
  if (!ing) return false;
  const m = ing.r + 0.08;
  return p.z <= salone.vetri - m && p.z >= (ing.zona === "vetri" ? 17.5 : 15.42) + m && p.x >= salone.sinistra + m && (p.x <= 19.91 - m || p.x >= 21.12 + m && p.x <= 24.28 - m && p.z >= 18 + m);
}
function convalida(d, posseduti = dotazione2) {
  if (!d || typeof d !== "object") return;
  const { arredi, finiture } = d;
  const f = materiali(finiture);
  if (!f || !Array.isArray(arredi) || arredi.length !== posseduti.length) return;
  const lista = [];
  for (const a of arredi) {
    if (!a || !Object.hasOwn(catalogo2, a.id) || !posseduti.includes(a.id)) return;
    const { id: id2, x, z, giro, variante } = a;
    if (!Number.isInteger(x * 4) || !Number.isInteger(z * 4) || typeof x !== "number" || typeof z !== "number" || !Number.isInteger(giro) || giro < 0 || giro > 7 || !Number.isInteger(variante) || variante < 0 || variante > 2)
      return;
    const p = { id: id2, x, z, giro, variante };
    if (!inZona(p) || lista.some(
      (m) => m.id === id2 || Math.hypot(x - m.x, z - m.z) < catalogo2[id2].r + catalogo2[m.id].r + 0.15
    ))
      return;
    lista.push(p);
  }
  const seduta = lista.find((m) => m.id === "lapis");
  if (seduta) {
    const angolo = seduta.giro * Math.PI / 4;
    const x = seduta.x + Math.sin(angolo) * 1.13, z = seduta.z + Math.cos(angolo) * 1.13;
    if (!interno(x, z, 0.49) || lista.some((a) => a !== seduta && Math.hypot(a.x - x, a.z - z) < catalogo2[a.id].r + 0.48) || x > 24.4 && z < 18.9 || z < 15.2)
      return;
  }
  return { arredi: lista, finiture: f };
}
function occupato(casa, x, z) {
  return casa.arredi.some((m) => Math.hypot(m.x - x, m.z - z) < catalogo2[m.id].r + 0.395);
}

// src/features/plaza/piani.ts
var ingresso = { x: -1.04, z: 6.62, yaw: Math.PI - 0.094 };
var ascensore = { x: 5.61, z: -4.46 };
var piano = {
  accesso: "pubblico",
  carico: "su ingresso",
  ingresso: ascensore,
  spawn: ingresso,
  permessi: ["presenza", "gruppo"]
};
var piani = [
  {
    ...piano,
    id: "plaza",
    name: nomiPiani.plaza,
    icon: "orbit",
    activity: "The Journey · Reception · Lounge",
    mete: ["journey", "map", "radio"],
    audio: "plaza",
    istanza: "atrio"
  },
  {
    ...piano,
    id: "club",
    name: nomiPiani.club,
    icon: "club",
    activity: "Quattro sale · Academy · Amici",
    spawn: { x: 0, z: 7.64, yaw: Math.PI },
    mete: ["games", "academy", "amici"],
    audio: "club",
    istanza: "poker"
  },
  {
    ...piano,
    id: "future",
    name: nomiPiani.future,
    icon: "vault",
    activity: "Blackjack · Roulette · Slot · Sport · Corse",
    mete: ["tables", "roulette", "slots", "sports", "virtual"],
    audio: "future",
    istanza: "vault"
  },
  {
    ...piano,
    id: "fashion",
    name: nomiPiani.fashion,
    icon: "shirt",
    activity: "Boutique · The Mirror",
    spawn: { x: -1.62, z: 6.98, yaw: Math.PI - 0.042 },
    mete: ["atelier", "fit"],
    audio: "fashion",
    istanza: "atelier"
  },
  {
    ...piano,
    id: "prestige",
    name: nomiPiani.prestige,
    icon: "home",
    activity: "Salone privato · Camera · Museo",
    spawn: ingressoCasa,
    mete: ["home", "salone", "museum", "studio"],
    accesso: "proprietario",
    permessi: ["proprietario", "invitati", "amici", "gruppo"],
    audio: "residence",
    istanza: "casa"
  }
];
function areaPubblica(id2) {
  return piani.some((p) => p.id === id2 && p.accesso === "pubblico");
}
function pianoPer(id2) {
  return piani.find((p) => p.id === id2);
}

// src/features/plaza/domande.ts
var id = (v) => typeof v === "string" && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(v);
var ingressoPubblico = (v) => {
  const { area, gruppo, vicini: vicini2, conferma } = v ?? {};
  if (!areaPubblica(area) || typeof gruppo !== "string" || !/^[a-f0-9]{64}$/.test(gruppo))
    throw Error("Destinazione non disponibile");
  return { area, gruppo, vicini: vicini2 === true, conferma: codiceConferma(conferma) };
};
var ingressoResidence = (data) => {
  if (!data || data.gruppo !== void 0 && !id(data.gruppo) || data.visita && (!id(data.visita.da) || !id(data.visita.codice)))
    throw Error("Visita non valida");
  return { gruppo: data.gruppo, visita: data.visita, conferma: codiceConferma(data.conferma) };
};
var autorizzaOspite = (v) => {
  if (!id(v)) throw Error("Amico non selezionato");
  return v;
};
var visitaArcade = (pagina2) => {
  if (!Number.isSafeInteger(pagina2) || pagina2 < 0 || pagina2 > 500) throw Error("Pagina non valida");
  return pagina2;
};

// src/features/plaza/pass.server.ts
function firmatario(segreto, ambito, valido3) {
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
  async function emetti(dati2) {
    const payload = JSON.stringify({
      ...dati2,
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
    if (!valido3(t) || !(t.scade > Date.now()) || !t.uso || !t.id) throw Error();
    return t;
  }
  return { alias, emetti, leggi };
}
function firmaPlaza(segreto, conferma) {
  return firmatario(
    segreto,
    conferma ? "pz7/verifica/plaza/" + conferma + "/" : "pz7/accesso/",
    (t) => areaPubblica(t.area) && (t.cerchia === void 0 || t.cerchia === "amici" || t.cerchia === "visita") && !!t.nome && Array.isArray(t.modelli) && /^[a-f0-9]{64}$/.test(t.gruppo) && (t.preferiti === void 0 || Array.isArray(t.preferiti) && t.preferiti.length <= 40 && t.preferiti.every((id2) => typeof id2 === "string" && /^[a-f0-9-]{36}$/.test(id2)))
  );
}
function firmaCasa(segreto, conferma) {
  return firmatario(
    segreto,
    conferma ? "pz7/verifica/casa/" + conferma + "/" : "pz7/casa/",
    (t) => !!t.proprietario && !!t.nome && Array.isArray(t.modelli) && (t.proprietario === t.id ? !t.invito : !!t.invito)
  );
}
function firmaContatto(segreto) {
  return firmatario(
    segreto,
    "pz7/amico/",
    (t) => !!t.contatto?.per && !!t.contatto.nome && t.id !== t.contatto.per
  );
}
function firmaArcade(segreto) {
  return firmatario(
    segreto,
    "pz7/arcade/",
    (t) => !!t.nome && Array.isArray(t.amici) && t.amici.length <= 80 && t.amici.every((id2) => typeof id2 === "string" && id2.length === 36)
  );
}
function firmaSupporto(segreto) {
  return firmatario(
    segreto,
    "pz7/supporto/",
    (t) => typeof t.id === "string" && /^[a-f0-9-]{36}$/.test(t.id)
  );
}
function firmaVault(segreto) {
  return firmatario(
    segreto,
    "pz7/vault-esercizio/",
    (t) => typeof t.id === "string" && /^[a-f0-9-]{36}$/.test(t.id)
  );
}
function firmaAlbum(segreto) {
  return firmatario(
    segreto,
    "pz7/album/",
    (t) => typeof t.id === "string" && /^[a-f0-9-]{36}$/.test(t.id)
  );
}

// src/features/plaza/biglietti.server.ts
async function ingressoPubblico2(context, data, chiave) {
  const { alias, emetti } = firmaPlaza(chiave, data.conferma);
  const { nome, username, owned, amici, userId } = await verificaProfilo(context);
  const contatti = Object.fromEntries(
    await Promise.all(amici.data.map(async (a) => [a.id, await alias(a.id)]))
  );
  const ticket = await emetti({
    area: data.area,
    gruppo: data.gruppo,
    ...data.vicini ? { preferiti: Object.values(contatti).slice(0, 40) } : {},
    id: await alias(userId),
    nome,
    username,
    modelli: owned
  });
  return { ticket, contatti };
}
async function ingressoResidence2(context, data, chiave) {
  const { alias, emetti } = firmaCasa(chiave, data.conferma);
  const { nome, owned, amici, userId } = await verificaProfilo(context);
  const utente2 = await alias(userId);
  if (data.visita && !amici.data.some((a) => a.id === data.visita.da))
    throw Error("Amicizia non confermata");
  const ticket = await emetti({
    nome,
    id: utente2,
    modelli: owned,
    gruppo: data.gruppo ? await alias("casa/gruppo/" + data.gruppo) : void 0,
    proprietario: data.visita ? await alias(data.visita.da) : utente2,
    invito: data.visita?.codice
  });
  const amiciCasa = data.visita ? [] : await Promise.all(
    amici.data.map(async (a) => ({
      id: a.id,
      alias: await alias(a.id),
      nome: (a.display_name?.trim() || a.username || "").slice(0, 32)
    }))
  );
  return { ticket, amici: amiciCasa };
}
async function autorizzaOspite2(context, data, chiave) {
  const { alias, emetti } = firmaContatto(chiave);
  const { data: amici, error } = await context.supabase.rpc("i_miei_amici");
  const a = amici?.find((a2) => a2.id === data);
  if (!a || error) throw Error("Amicizia non confermata");
  const nome = (a.display_name?.trim() || a.username || "").replace(/[\p{Cc}\u202a-\u202e\u2066-\u2069]/gu, "").slice(0, 32);
  if (!nome) throw Error("Profilo non disponibile");
  return emetti({ id: await alias(context.userId), contatto: { per: await alias(a.id), nome } });
}
async function visitaArcade2(context, data, chiave) {
  const { alias, emetti } = firmaArcade(chiave);
  const { supabase, userId } = context;
  const [me, amici] = await Promise.all([
    supabase.from("profiles").select("display_name,username").eq("id", userId).single(),
    supabase.rpc("i_miei_amici")
  ]);
  if (me.error || amici.error) throw Error("Rubrica non disponibile");
  const nome = (me.data.display_name?.trim() || me.data.username?.trim() || "").replace(/[\p{Cc}\u202a-\u202e\u2066-\u2069]/gu, "").slice(0, 32);
  if (!nome) throw Error("Profilo incompleto");
  const rubrica = [...new Set((amici.data ?? []).map((a) => a.id))].sort();
  const ticket = await emetti({
    nome,
    id: await alias(userId),
    amici: await Promise.all(rubrica.slice(80 * data, 80 * (data + 1)).map(alias))
  });
  return { ticket, altra: rubrica.length > 80 * (data + 1) };
}

// src/features/progresso/scope.ts
async function keyFor(id2) {
  const input = new TextEncoder().encode("pz6.local:" + id2);
  const bits = await crypto.subtle.digest("SHA-256", input);
  return Array.from(new Uint8Array(bits), (n) => n.toString(16).padStart(2, "0")).join("");
}

// src/features/vault/serie.ts
var esiti = ["1", "X", "2"];
var leghe = {
  serieA: ["Italia", "Serie A", "soccer_italy_serie_a"],
  serieB: ["Italia", "Serie B", "soccer_italy_serie_b"],
  coppa: ["Italia", "Coppa Italia", "soccer_italy_coppa_italia"],
  premier: ["Inghilterra", "Premier League", "soccer_epl"],
  liga: ["Spagna", "La Liga", "soccer_spain_la_liga"],
  bundesliga: ["Germania", "Bundesliga", "soccer_germany_bundesliga"],
  ligue: ["Francia", "Ligue 1", "soccer_france_ligue_one"],
  champions: ["UEFA", "Champions League", "soccer_uefa_champs_league"],
  europa: ["UEFA", "Europa League", "soccer_uefa_europa_league"],
  conference: ["UEFA", "Conference League", "soccer_uefa_europa_conference_league"]
};
var mercati = {
  h2h: ["1", "X", "2"],
  double_chance: ["1X", "12", "X2"],
  btts: ["GG", "NG"],
  totals: ["O1.5", "U1.5", "O2.5", "U2.5", "O3.5", "U3.5"]
};

// servizi/plaza/emporio.ts
var creditoProva = articoli.reduce((s, k) => s + listino[k][1], 0);
function emporio(db) {
  const prezzi = Object.fromEntries(articoli.map((k) => [k, listino[k][1]]));
  const credito = creditoProva;
  db.exec(`CREATE TABLE IF NOT EXISTS prova_credito (
   utente TEXT PRIMARY KEY, saldo INTEGER NOT NULL CHECK(saldo>=0), revisione INTEGER NOT NULL) STRICT;
 CREATE TABLE IF NOT EXISTS prova_beni (
   utente TEXT NOT NULL, id TEXT NOT NULL, prezzo INTEGER NOT NULL CHECK(prezzo>0), data INTEGER NOT NULL,
   posto INTEGER NOT NULL CHECK(posto BETWEEN 0 AND 2), PRIMARY KEY(utente,id)) STRICT;`);
  const apri = db.prepare("INSERT OR IGNORE INTO prova_credito VALUES(?,?,0)");
  const righe = db.prepare(
    "SELECT id,prezzo,data,posto FROM prova_beni WHERE utente=? ORDER BY data DESC"
  );
  const conto = db.prepare("SELECT saldo,revisione FROM prova_credito WHERE utente=?");
  const addebita = db.prepare(
    "UPDATE prova_credito SET saldo=saldo-?,revisione=revisione+1 WHERE utente=? AND revisione=? AND saldo>=?"
  );
  const compra = db.prepare("INSERT INTO prova_beni VALUES(?,?,?,?,1)");
  const colloca = db.prepare("UPDATE prova_beni SET posto=? WHERE utente=? AND id=?");
  const acquisti = (u) => righe.all(u);
  const posti = (u) => Object.fromEntries(acquisti(u).map((a) => [a.id, a.posto]));
  function leggi(u) {
    const { saldo, revisione } = conto.get(u);
    return {
      saldo: Number(saldo),
      revisione: Number(revisione),
      acquisti: acquisti(u),
      posti: posti(u),
      prezzi
    };
  }
  function esegui(u, d, occupato2) {
    if (d !== null && (!d || typeof d !== "object" || Array.isArray(d))) throw Error();
    const c = d;
    db.exec("BEGIN IMMEDIATE");
    try {
      apri.run(u, credito);
      const v = leggi(u);
      let errore2;
      if (c) {
        if (typeof c.id !== "string" || !Object.hasOwn(prezzi, c.id) || !Number.isSafeInteger(c.revisione))
          throw Error();
        const k = c.id;
        if (c.revisione !== v.revisione) errore2 = "Inventario aggiornato. Controlla il tuo ordine.";
        else if (c.azione === "compra") {
          const p = prezzi[k];
          if (Object.hasOwn(v.posti, k)) errore2 = "Già in inventario.";
          else if (occupato2?.(k)) errore2 = "Esci dalla Residence prima di acquistare.";
          else if (c.prezzo !== p) errore2 = "Prezzo aggiornato. Conferma di nuovo.";
          else if (!addebita.run(p, u, c.revisione, p).changes)
            errore2 = "Saldo di prova insufficiente.";
          else compra.run(u, k, p, Date.now());
        } else if (c.azione === "installa" && [0, 1, 2].includes(c.posto)) {
          if (!Object.hasOwn(v.posti, k)) errore2 = "Oggetto assente dall’inventario.";
          else if (occupato2?.(k)) errore2 = "Termina prima la sessione nella Residence.";
          else if (v.posti[k] !== c.posto) {
            if (!colloca.run(c.posto, u, k).changes || !addebita.run(0, u, c.revisione, 0).changes)
              throw Error();
          }
        } else throw Error();
      }
      const nuovo = leggi(u);
      db.exec("COMMIT");
      return { ...nuovo, errore: errore2 };
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  return { esegui, posti };
}

// servizi/plaza/vault/conto.ts
var schemaL2 = `CREATE TABLE IF NOT EXISTS l2_ricevute (
 utente TEXT NOT NULL, operazione TEXT NOT NULL, gioco TEXT NOT NULL, istante INTEGER NOT NULL,
 addebito INTEGER NOT NULL CHECK(addebito>=0), accredito INTEGER NOT NULL CHECK(accredito>=0),
 saldo INTEGER NOT NULL CHECK(saldo>=0), causale TEXT NOT NULL, PRIMARY KEY(utente,operazione)) STRICT;
 CREATE INDEX IF NOT EXISTS l2_estratto ON l2_ricevute(utente,istante DESC);
 CREATE TABLE IF NOT EXISTS l2_sessioni(utente TEXT PRIMARY KEY, dati TEXT NOT NULL) STRICT;
 CREATE TABLE IF NOT EXISTS l2_tavoli(id TEXT PRIMARY KEY,dati TEXT NOT NULL) STRICT;`;
function contoL2(db) {
  db.exec(schemaL2);
  const primo = db.prepare("INSERT OR IGNORE INTO prova_credito VALUES(?,?,0)");
  const saldo = db.prepare("SELECT saldo FROM prova_credito WHERE utente=?");
  const usa = db.prepare(
    "UPDATE prova_credito SET saldo=saldo-?+?,revisione=revisione+1 WHERE utente=? AND saldo>=?"
  );
  const ricevuta2 = db.prepare("INSERT INTO l2_ricevute VALUES (?,?,?,?,?,?,?,?)");
  const verifica2 = db.prepare("SELECT causale FROM l2_ricevute WHERE utente=? AND operazione=?");
  const storico = db.prepare(
    "SELECT operazione, gioco, istante, addebito, accredito, saldo, causale FROM l2_ricevute WHERE utente=? ORDER BY istante DESC,rowid DESC LIMIT 40"
  );
  const pausa2 = db.prepare(
    "SELECT json_extract(dati,'$.prossima') AS fine FROM l2_sessioni WHERE utente=? AND json_extract(dati,'$.fine')='pausa'"
  );
  function leggi(u) {
    primo.run(u, creditoProva);
    return Number(saldo.get(u).saldo);
  }
  function movimento(u, key, gioco, costo, ritorno, nota, ora = Date.now(), _giro) {
    if (!db.isTransaction || ![costo, ritorno].every((v) => Number.isSafeInteger(v) && v >= 0))
      throw Error("Movimento non valido");
    const prima = leggi(u);
    if (costo > prima || !Number.isSafeInteger(prima - costo + ritorno))
      throw Error("Saldo di prova insufficiente");
    if ((costo || ritorno) && usa.run(costo, ritorno, u, costo).changes !== 1)
      throw Error("Operazione non confermata");
    ricevuta2.run(u, key, gioco, ora, costo, ritorno, prima - costo + ritorno, nota);
    return prima - costo + ritorno;
  }
  function transazione(azione2) {
    db.exec("BEGIN IMMEDIATE");
    try {
      const r2 = azione2();
      db.exec("COMMIT");
      return r2;
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  return {
    leggi,
    movimento,
    transazione,
    pausa: (u) => Number(pausa2.get(u)?.fine ?? 0),
    usata: (u, k) => verifica2.get(u, k)?.causale,
    storico: (u) => storico.all(u),
    // Qui la posta è già nello stesso archivio: nessuna prenotazione da attendere.
    esegui: async (_u, azione2) => azione2()
  };
}
var codice = (k) => typeof k === "string" && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(k);

// servizi/plaza/vault/fonte.ts
var esempi = {
  simulato: true,
  async leggi(ora, lega = "serieA") {
    return [-1, 0, 1, 2].map((n) => {
      const inizio = (Math.floor(ora / 3e5) + n) * 3e5;
      const i = inizio / 3e5 % 3;
      const squadre = [
        ["Zeta Viola", "Club Ciano"],
        ["Orbite", "Comete"],
        ["Aurora", "Eclisse"]
      ][i];
      const stato = inizio > ora ? "aperto" : ora - inizio < 12e4 ? "in corso" : "finale";
      return {
        lega,
        id: "esempio-" + lega + "-" + inizio,
        casa: squadre[0],
        ospite: squadre[1],
        inizio,
        stato,
        aggiornato: ora,
        fonte: "Calendario dimostrativo",
        ...stato === "aperto" ? { quote: [2120, 3100, 3460] } : stato === "finale" ? { gol: [i, 1] } : {}
      };
    });
  }
};
function normalizza(linee, risultati, ora, lega = "serieA") {
  const campionato = leghe[lega][2];
  const m = /* @__PURE__ */ new Map();
  for (const p of [...linee, ...risultati]) {
    if (p.sport_key !== campionato || !/^\w{1,100}$/.test(p.id) || ![p.home_team, p.away_team].every((s) => typeof s === "string" && s.length && s.length <= 100))
      continue;
    const inizio = Date.parse(p.commence_time);
    if (!Number.isFinite(inizio)) continue;
    const id2 = campionato + "-" + p.id;
    let e = m.get(id2);
    if (!e || e.inizio !== inizio || e.casa !== p.home_team || e.ospite !== p.away_team) {
      e = {
        id: id2,
        lega,
        casa: p.home_team,
        ospite: p.away_team,
        inizio,
        aggiornato: ora,
        fonte: "The Odds API",
        stato: inizio > ora ? "sospeso" : "in corso"
      };
      m.set(id2, e);
    }
    for (const b2 of p.bookmakers ?? []) {
      for (const market of b2.markets) {
        if (!["totals", "alternate_totals", "double_chance", "btts"].includes(market.key) || inizio <= ora)
          continue;
        const t = Date.parse(market.last_update ?? b2.last_update);
        if (!(t <= ora && ora - t <= 12e4)) {
          e.scadute = true;
          continue;
        }
        for (const o of market.outcomes) {
          const q = Math.round(o.price * 1e3);
          if (!Number.isSafeInteger(q) || q <= 1e3 || q > 1e6 || q / 1e3 !== o.price)
            continue;
          let segno;
          if (market.key === "btts")
            segno = o.name === "Yes" ? "GG" : o.name === "No" ? "NG" : void 0;
          else if (market.key === "double_chance") {
            const alias = /* @__PURE__ */ new Map([
              ["Home or Draw", "1X"],
              ["Draw or Away", "X2"],
              ["Home or Away", "12"],
              ["1X", "1X"],
              ["X2", "X2"],
              ["12", "12"],
              [e.casa + " or Draw", "1X"],
              ["Draw or " + e.ospite, "X2"],
              [e.casa + " or " + e.ospite, "12"]
            ]);
            segno = alias.get(o.name);
          } else if ([1.5, 2.5, 3.5].includes(o.point) && ["Over", "Under"].includes(o.name))
            segno = o.name[0] + o.point;
          if (!segno) continue;
          const prezzi2 = e.prezzi ??= [];
          const i = prezzi2.findIndex((x) => x.segno === segno);
          const r2 = {
            segno,
            quota: q,
            fonte: "The Odds API · " + b2.key,
            aggiornato: t
          };
          if (i < 0) prezzi2.push(r2);
          else if (t > prezzi2[i].aggiornato) prezzi2[i] = r2;
          e.stato = "aperto";
        }
      }
      const h = b2.markets.find((k) => k.key === "h2h");
      if (!h || h.outcomes.length !== 3 || inizio <= ora) continue;
      const quando = Date.parse(h.last_update ?? b2.last_update);
      if (quando <= ora && ora - quando > 12e4 && !e.quote) e.scadute = true;
      if (!(quando <= ora && ora - quando <= 12e4) || e.quote && quando <= e.aggiornato)
        continue;
      const prezzi = [e.casa, "Draw", e.ospite].map(
        (n) => h.outcomes.find((o) => o.name === n)?.price
      );
      if (!prezzi.every(
        (v) => typeof v === "number" && v > 1 && v <= 1e3 && Math.round(v * 1e3) / 1e3 === v
      ))
        continue;
      e.quote = prezzi.map((v) => Math.round(v * 1e3));
      delete e.scadute;
      e.stato = "aperto";
      e.aggiornato = quando;
      e.fonte = "The Odds API · " + b2.key;
    }
    if (p.scores?.length === 2) {
      const reti = [e.casa, e.ospite].map((n) => p.scores.find((x) => x.name === n)?.score);
      if (reti.every((v) => typeof v === "string" && /^\d{1,2}$/.test(v)))
        e.gol = [Number(reti[0]), Number(reti[1])];
    }
    const status = p.status?.toLowerCase();
    if (status === "postponed") e.stato = "rinviato";
    else if (["canceled", "cancelled", "abandoned"].includes(status ?? "")) e.stato = "annullato";
    else if (status === "suspended") e.stato = "sospeso";
    else if (p.completed) e.stato = e.gol ? "finale" : "sospeso";
    else if (e.gol) e.stato = "in corso";
    if (e.stato !== "aperto") {
      delete e.quote;
      delete e.prezzi;
    }
  }
  return Array.from(m.values());
}
var Limite = class extends Error {
  attesa;
  motivo;
  constructor(attesa, motivo = "frequenza") {
    super("Aggiornamenti sospesi");
    this.attesa = attesa;
    this.motivo = motivo;
  }
};
function fonte(chiave = process.env.THE_ODDS_API_KEY, trasporto = fetch) {
  const apiKey = chiave?.trim();
  if (!apiKey) return esempi;
  const limite2 = Number(process.env.PZ7_LIMITE_ODDS ?? 470);
  const tetto = Number.isSafeInteger(limite2) && limite2 >= 0 ? Math.min(limite2, 490) : 470;
  let orologio = Date.now(), prenotati = 0, blocco, fino = 0, ultimo = 0;
  let coda = Promise.resolve();
  const feed = {
    simulato: false,
    async catalogo() {
      const dati2 = await ottieni("", { all: "true" }, 0);
      return Object.keys(leghe).filter(
        (k) => dati2.some((x) => x.key === leghe[k][2] && x.active)
      );
    },
    async leggi(ora, lega = "serieA", lettura, evento, mercato2 = "h2h") {
      orologio = ora;
      const sport = leghe[lega][2], percorso = sport + "/";
      const params = { regions: "eu", markets: "h2h", oddsFormat: "decimal" };
      if (lettura === "extra") {
        const id2 = evento?.slice(sport.length + 1);
        if (!id2 || !/^\w{1,100}$/.test(id2) || !evento?.startsWith(sport + "-") || !Object.hasOwn(mercati, mercato2))
          throw Error();
        return normalizza(
          await ottieni(
            percorso + "events/" + id2 + "/odds",
            { ...params, markets: mercato2 === "totals" ? "alternate_totals" : mercato2 },
            1,
            true
          ),
          [],
          ora,
          lega
        );
      }
      const odds = lettura === "risultati" ? [] : await ottieni(percorso + "odds", params, 1);
      const scores = lettura === "lista" ? [] : await ottieni(percorso + "scores", { daysFrom: "3" }, 2);
      return normalizza(odds, scores, ora, lega);
    }
  };
  async function ottieni(path, extra, costo, singolo2 = false) {
    const prima = coda;
    let fine;
    coda = new Promise((r2) => {
      fine = r2;
    });
    await prima;
    try {
      if (blocco && orologio < fino) throw blocco;
      if (costo && !feed.crediti && process.env.RENDER_SERVICE_NAME === "pz7-sala-prova-709c")
        await scarica("", { all: "true" }, 0, false);
      if (costo && Date.now() - ultimo > 864e5 && feed.crediti && (feed.crediti.usati + costo > tetto || feed.crediti.residui >= 0 && feed.crediti.residui < 10 + costo))
        await scarica("", { all: "true" }, 0, false);
      const c = feed.crediti;
      if (costo && process.env.RENDER_SERVICE_NAME === "pz7-sala-prova-709c" && (!c || !Number.isSafeInteger(c.residui) || c.residui < 0 || !Number.isSafeInteger(c.usati) || c.usati < 0))
        throw new Limite(36e5, "crediti");
      if (costo && (prenotati + costo > tetto || c && (c.residui >= 0 && c.residui < 10 + costo + prenotati || c.usati + prenotati + costo > tetto)))
        throw new Limite(36e5, "crediti");
      prenotati += costo;
      return await scarica(path, extra, costo, singolo2);
    } catch (e) {
      if (e instanceof Limite) {
        blocco = e;
        fino = orologio + e.attesa;
      }
      throw e;
    } finally {
      fine();
    }
  }
  async function scarica(path, extra, costo, singolo2) {
    const url = new URL("https://api.the-odds-api.com/v4/sports/" + path + (path ? "/" : ""));
    url.search = new URLSearchParams({ ...extra, dateFormat: "iso", apiKey }).toString();
    try {
      const r2 = await trasporto(url, { redirect: "error", signal: AbortSignal.timeout(4900) });
      const numero2 = (k) => Number(r2.headers.get("x-requests-" + k) ?? -1);
      feed.crediti = {
        residui: numero2("remaining"),
        usati: numero2("used"),
        ultimi: numero2("last")
      };
      if (feed.crediti.usati >= 0 && feed.crediti.residui >= 0) {
        prenotati = 0;
        ultimo = Date.now();
      }
      if (process.env.RENDER)
        console.info(
          "PZ7 feed",
          path.split("/")[0] || "catalogo",
          path.split("/").at(-1) || "sport",
          r2.status,
          feed.crediti.residui,
          feed.crediti.ultimi
        );
      if (!r2.ok) {
        const codice2 = (await r2.json().catch(() => null))?.error_code;
        if (codice2 === "OUT_OF_USAGE_CREDITS" || feed.crediti.residui === 0)
          throw new Limite(36e5, "crediti");
        if (r2.status === 429 || codice2 === "EXCEEDED_FREQ_LIMIT") {
          const secondi = Number(r2.headers.get("retry-after"));
          throw new Limite(Number.isFinite(secondi) ? Math.max(6e4, secondi * 1e3) : 6e4);
        }
        if ([401, 403].includes(r2.status) || ["INVALID_KEY", "DEACTIVATED_KEY", "MISSING_KEY"].includes(codice2))
          throw new Limite(36e5, "accesso");
        throw Error();
      }
      const dati2 = await r2.json();
      if (singolo2 && dati2?.id) return [dati2];
      if (!Array.isArray(dati2)) throw Error();
      return dati2;
    } catch (err) {
      if (process.env.RENDER && !(err instanceof Limite))
        console.warn(
          "PZ7 feed",
          err instanceof Error && err.name === "TimeoutError" ? "timeout" : "indisponibile"
        );
      if (err instanceof Limite) throw err;
      throw Error("Fonte non disponibile");
    }
  }
  return feed;
}

// servizi/plaza/vault/pronostici.ts
var giorno = 864e5;
var blocchi = {
  accesso: "Accesso rifiutato dal fornitore. Quote sospese.",
  crediti: "Crediti del fornitore esauriti. Quote sospese.",
  frequenza: "Limite di richieste al fornitore. Quote temporaneamente sospese.",
  indisponibile: "Dati esterni non disponibili. Quote sospese."
};
function sospendi(e, ora) {
  if (e.stato !== "aperto") return e;
  const valido3 = (t) => e.inizio > ora && t <= ora && ora - t < 12e4;
  const prezzi = e.prezzi?.filter((p) => valido3(p.aggiornato));
  const quote = valido3(e.aggiornato) ? e.quote : void 0;
  return {
    ...e,
    prezzi,
    quote,
    ...!quote && !prezzi?.length ? { stato: e.inizio <= ora ? "in corso" : "sospeso", scadute: e.inizio > ora } : {}
  };
}
function prezzo(e, segno) {
  const q = e.quote?.[esiti.indexOf(segno)];
  return q ? { quota: q, fonte: e.fonte } : e.prezzi?.find((p) => p.segno === segno);
}
function calcola(righe, posta2) {
  const n = righe.reduce((a, r2) => a * BigInt(r2.quota), 1n), d = 1000n ** BigInt(righe.length);
  return { quota: Number(n * 1000n / d), ritorno: Number(BigInt(posta2) * n / d) };
}
function vincente(s, a, b2) {
  if (s === "GG" || s === "NG") return (a > 0 && b2 > 0) === (s === "GG");
  if (/^[OU]/.test(s)) return a + b2 > Number(s.slice(1)) === (s[0] === "O");
  return s.includes(a > b2 ? "1" : a < b2 ? "2" : "X");
}
var titolo = (e) => e.casa + " – " + e.ospite;
function mercato(db, c, conferma, provider = fonte(), tempo = Date.now) {
  db.exec(`CREATE TABLE IF NOT EXISTS l2_eventi(id TEXT PRIMARY KEY,dati TEXT NOT NULL) STRICT;
 CREATE TABLE IF NOT EXISTS l2_pronostici(utente TEXT NOT NULL,chiave TEXT NOT NULL,evento TEXT NOT NULL,aperto INTEGER NOT NULL,dati TEXT NOT NULL,PRIMARY KEY(utente,chiave)) STRICT;
 CREATE INDEX IF NOT EXISTS l2_pendenti ON l2_pronostici(aperto,evento);`);
  const aggiorna = db.prepare("INSERT OR REPLACE INTO l2_eventi VALUES(?,?)");
  const leggi = db.prepare("SELECT dati FROM l2_eventi WHERE id=?");
  const leggiEvento = (id2) => JSON.parse(String(leggi.get(id2)?.dati ?? "null"));
  const registra = db.prepare("INSERT INTO l2_pronostici VALUES(?,?,?,1,?)");
  const pendenti = db.prepare("SELECT utente,dati FROM l2_pronostici WHERE aperto=1");
  const aperti = db.prepare("SELECT 1 FROM l2_pronostici WHERE aperto=1 LIMIT 1");
  const chiudi2 = db.prepare(
    "UPDATE l2_pronostici SET aperto=0,dati=? WHERE utente=? AND chiave=? AND aperto=1"
  );
  const miei = db.prepare(
    "SELECT dati FROM l2_pronostici WHERE utente=? ORDER BY aperto DESC,rowid DESC LIMIT 50"
  );
  const salva = db.prepare(
    "UPDATE l2_pronostici SET dati=? WHERE utente=? AND chiave=? AND aperto=1"
  );
  const cache = /* @__PURE__ */ new Map(), inVolo = /* @__PURE__ */ new Map();
  let fermo = false, disponibili;
  const lista = (k) => k + "/lista";
  function liquida(ora) {
    for (const r2 of pendenti.all()) {
      const p = JSON.parse(String(r2.dati)), u = String(r2.utente);
      const righe = p.righe ?? [p];
      for (const g of righe) {
        if (g.stato !== "in attesa") continue;
        const e = leggiEvento(g.evento);
        if (e && (e.inizio !== g.inizio || titolo(e) !== g.titolo || e.stato === "annullato" || e.stato === "rinviato"))
          g.stato = "rimborso";
        else if (e?.stato === "finale" && e.gol) {
          g.gol = e.gol;
          g.stato = vincente(g.segno, ...e.gol) ? "vinto" : "perso";
        } else if (ora >= g.inizio + 3 * giorno) g.stato = "rimborso";
      }
      if (righe.some((g) => g.stato === "in attesa")) {
        if (JSON.stringify(p) !== r2.dati) salva.run(JSON.stringify(p), u, p.chiave);
        continue;
      }
      const valide2 = righe.filter((g) => g.stato !== "rimborso");
      p.stato = !valide2.length ? "rimborso" : valide2.some((g) => g.stato === "perso") ? "perso" : "vinto";
      p.ritorno = p.stato === "perso" ? 0 : calcola(valide2, p.posta).ritorno;
      if (chiudi2.run(JSON.stringify(p), u, p.chiave).changes === 1)
        c.movimento(u, "esito/" + p.chiave, "Sport", 0, p.ritorno, p.titolo + " · " + p.stato, ora);
    }
  }
  function aggiornaCache(lega, modo, d) {
    const key = modo === "extra" ? lega + "/" + d?.evento + "/" + d?.mercato : modo === "risultati" ? lega + "/risultati" : lista(lega);
    const precedente = cache.get(key);
    if (fermo || precedente && tempo() < precedente.prossima) return Promise.resolve();
    const attiva = inVolo.get(key);
    if (attiva) return attiva;
    async function carica() {
      const voce = { lista: [], prossima: 0 };
      try {
        const dati2 = await provider.leggi(tempo(), lega, modo, d?.evento, d?.mercato);
        if (fermo) return;
        const ora = tempo();
        voce.lettura = ora;
        const vicino = dati2.some(
          (e) => e.stato === "in corso" || e.inizio > ora && e.inizio - ora < 72e5
        );
        voce.prossima = ora + (provider.simulato ? 1e4 : provider.crediti?.residui === 0 ? 36e5 : modo === "risultati" ? 18e5 : vicino ? 6e4 : dati2.some((e) => e.inizio > ora) ? 9e5 : 36e5);
        c.transazione(() => {
          voce.lista = dati2.map((r2) => {
            const vecchio = leggiEvento(r2.id);
            if (vecchio?.stato === "finale" || vecchio?.stato === "annullato") return vecchio;
            if (modo === "risultati" && r2.inizio > ora && r2.stato === "sospeso" && vecchio?.inizio === r2.inizio && !r2.gol)
              return vecchio;
            const e = sospendi({ ...r2, lega }, ora);
            if (modo === "extra" && vecchio && vecchio.inizio === e.inizio && titolo(vecchio) === titolo(e) && e.inizio > ora && (e.stato === "aperto" || e.stato === "sospeso")) {
              if (vecchio.stato === "rinviato" || vecchio.stato === "in corso") return vecchio;
              e.stato = "aperto";
              e.quote = vecchio.quote;
              e.aggiornato = vecchio.aggiornato;
              e.fonte = vecchio.fonte;
              e.prezzi = [
                ...(vecchio.prezzi ?? []).filter(
                  (p2) => !mercati[d.mercato].some((s) => s === p2.segno)
                ),
                ...e.prezzi ?? []
              ];
            }
            aggiorna.run(e.id, JSON.stringify(e));
            return e;
          });
        });
        if (process.env.RENDER)
          console.info(
            "PZ7 palinsesto",
            lega,
            modo ?? "iniziale",
            dati2.length,
            dati2.filter((e) => e.quote).length,
            dati2.filter((e) => e.gol).length,
            d?.mercato ?? "h2h",
            dati2.reduce((n, e) => n + (e.prezzi?.length ?? 0), 0),
            new Date(ora).toISOString()
          );
      } catch (e) {
        voce.blocco = e instanceof Limite ? e.motivo : "indisponibile";
        voce.prossima = tempo() + (e instanceof Limite ? e.attesa : 6e4);
      }
      if (fermo) return;
      if (modo === "extra" && d?.evento && d.mercato && !voce.lista.some((x) => x.id === d.evento)) {
        const vecchio = leggiEvento(d.evento);
        if (vecchio?.prezzi) {
          vecchio.prezzi = vecchio.prezzi.filter(
            (p2) => !mercati[d.mercato].some((s) => s === p2.segno)
          );
          aggiorna.run(vecchio.id, JSON.stringify(vecchio));
        }
      }
      if (cache.size > 240) {
        for (const [id2, v] of cache)
          if (v.prossima < tempo() && id2.split("/").length === 3) cache.delete(id2);
      }
      cache.set(key, voce);
      if (!modo && provider.catalogo && !voce.blocco)
        cache.set(lega + "/risultati", { ...voce, prossima: tempo() + 18e5 });
      c.transazione(() => liquida(tempo()));
      await conferma?.();
    }
    const p = carica().finally(() => inVolo.delete(key));
    inVolo.set(key, p);
    return p;
  }
  function banca(k, ora) {
    const base = cache.get(lista(k));
    return base?.lista.map((x) => sospendi(leggiEvento(x.id) ?? x, ora)) ?? [];
  }
  function ordina(u, d, ora) {
    const { scelte, posta: posta2, chiave } = d;
    const confermata = d.azione === "conferma";
    const errore2 = (messaggio) => ({ messaggio });
    if (!Array.isArray(scelte) || !scelte.length || scelte.length > 8 || new Set(scelte.map((x) => x?.evento)).size !== scelte.length || !posta2 || ![2, 4, 6].includes(posta2) || confermata && !codice(chiave))
      return errore2("Richiesta non valida. Un solo esito per incontro.");
    if (confermata && c.usata(u, chiave) !== void 0) {
      const dati2 = db.prepare("SELECT dati FROM l2_pronostici WHERE utente=? AND chiave=?").get(u, chiave)?.dati;
      const p2 = dati2 ? JSON.parse(String(dati2)) : void 0;
      const v = p2?.righe ?? (p2 ? [p2] : []);
      return errore2(
        p2?.posta === posta2 && v.length === scelte.length && v.every(
          (x, i) => x.evento === scelte[i]?.evento && x.inizio === scelte[i].inizio && x.quota === scelte[i].quota && x.segno === scelte[i].segno
        ) ? "Pronostico già registrato. Controlla lo storico." : "Codice già utilizzato. Nessun nuovo addebito."
      );
    }
    if (c.pausa(u) > ora) return errore2("Pausa attiva.");
    if (c.leggi(u) < posta2) return errore2("Saldo di prova insufficiente.");
    const righe = [];
    for (const x of scelte) {
      if (!x || typeof x.lega !== "string" || !Object.hasOwn(leghe, x.lega) || !Object.values(mercati).flat().includes(x.segno))
        return errore2("Selezione non valida.");
      const e = banca(x.lega, ora).find((e2) => e2.id === x.evento);
      if (!e) return errore2("Mercato chiuso.");
      if (e.inizio !== x.inizio)
        return errore2("Orario o quota cambiati. Seleziona e conferma di nuovo.");
      const q = prezzo(e, x.segno);
      if (!q || e.stato !== "aperto") return errore2("Mercato sospeso o partita iniziata.");
      if (q.quota !== x.quota || x.fonte !== q.fonte)
        return errore2("Orario o quota cambiati. Seleziona e conferma di nuovo.");
      righe.push({
        evento: e.id,
        lega: x.lega,
        inizio: e.inizio,
        titolo: titolo(e),
        stato: "in attesa",
        segno: x.segno,
        ...q
      });
    }
    const totale2 = calcola(righe, posta2);
    if (!Number.isSafeInteger(totale2.quota) || totale2.ritorno > 1e7)
      return errore2("Ritorno massimo di prova 10.000.000 ZC.");
    if (!confermata) return { preventivo: totale2 };
    const p = {
      ...righe[0],
      chiave,
      simulato: provider.simulato,
      quota: totale2.quota,
      posta: posta2,
      righe,
      registrato: ora,
      titolo: righe.length === 1 ? righe[0].titolo : "Multipla · " + righe.length
    };
    registra.run(u, p.chiave, p.evento, JSON.stringify(p));
    c.movimento(u, p.chiave, "Sport", posta2, 0, p.titolo, ora);
    return { messaggio: "Pronostico registrato." };
  }
  return {
    async verifica() {
      if (fermo) return;
      if (!provider.catalogo) {
        console.info("PZ7 feed demo");
        return;
      }
      disponibili = await provider.catalogo();
      console.info("PZ7 catalogo attivo", disponibili.join(","));
      if (!fermo && disponibili.includes("serieA") && !leggi.get("@sports2-verifica")) {
        aggiorna.run("@sports2-verifica", JSON.stringify({ ora: tempo() }));
        await conferma?.();
        await aggiornaCache("serieA");
        const evento = banca("serieA", tempo()).filter((e) => e.quote && e.stato === "aperto").sort((a, b2) => a.inizio - b2.inizio)[0]?.id;
        if (evento && (provider.crediti?.residui ?? 0) > 40) {
          for (const mercato2 of ["totals", "double_chance", "btts"]) {
            if (fermo || (provider.crediti?.residui ?? 0) <= 40) break;
            await aggiornaCache("serieA", "extra", {
              azione: "extra",
              lega: "serieA",
              evento,
              mercato: mercato2
            });
          }
        }
      }
    },
    async consulta(u, p) {
      const d = p, legacy = !(d && typeof d.azione === "string");
      const k = legacy ? "serieA" : d.lega;
      if (typeof k !== "string" || !Object.hasOwn(leghe, k) || fermo) throw Error();
      const oraIn = tempo();
      let key = lista(k), richiesta2;
      if (legacy) {
        await aggiornaCache(k);
        const x = p;
        if (x)
          richiesta2 = {
            azione: "conferma",
            lega: k,
            scelte: [
              {
                ...x,
                lega: k,
                fonte: banca(k, tempo()).find((e) => e.id === x.evento)?.fonte ?? ""
              }
            ],
            chiave: x.chiave,
            posta: x.posta
          };
      } else if (d.azione === "lista" || d.azione === "risultati") {
        if (d.azione === "risultati") key = k + "/risultati";
        if (!disponibili || disponibili.includes(k)) await aggiornaCache(k, d.azione);
      } else if (d.azione === "extra") {
        if (typeof d.mercato !== "string" || !Object.hasOwn(mercati, d.mercato) || d.mercato === "h2h" || !banca(k, oraIn).some((e) => e.id === d.evento && e.inizio > oraIn))
          throw Error();
        await aggiornaCache(k, "extra", d);
      } else if (d.azione === "conferma" || d.azione === "preventivo") richiesta2 = d;
      else if (d.azione !== "storico") throw Error();
      if (fermo) throw Error();
      const ora = tempo();
      const esito = richiesta2 ? c.transazione(() => ordina(u, richiesta2, ora)) : {};
      const v = cache.get(key), blocco = (d?.azione === "extra" ? cache.get(k + "/" + d.evento + "/" + d.mercato)?.blocco : void 0) ?? v?.blocco;
      const eventi = (d?.azione === "risultati" ? v?.lista ?? [] : banca(k, ora)).slice().sort((a, b2) => a.inizio - b2.inizio);
      const statoFonte = blocco ?? (provider.simulato ? "demo" : eventi.some((e) => e.quote || e.prezzi?.length) ? "collegato" : provider.crediti?.residui === 0 ? "crediti" : !eventi.length ? "vuoto" : eventi.some((e) => e.scadute) ? "scadute" : "senza-quote");
      if (richiesta2?.azione === "conferma") await conferma?.();
      return {
        ora,
        lega: k,
        disponibili,
        simulato: provider.simulato,
        residui: provider.crediti?.residui,
        statoFonte,
        ultimaLettura: v?.lettura,
        prossimaLettura: v?.prossima,
        errore: blocco ? blocchi[blocco] : statoFonte === "crediti" ? blocchi.crediti : "",
        ...esito,
        eventi,
        storico: miei.all(u).map((r2) => JSON.parse(String(r2.dati))),
        saldo: c.leggi(u),
        pausa: c.pausa(u)
      };
    },
    // Il palinsesto dei virtuali appartiene al servizio Odds, che lo collega qui.
    sala: void 0,
    async aggiorna() {
      if (fermo || !aperti.get()) return;
      const ora = tempo(), attese = /* @__PURE__ */ new Set();
      for (const r2 of pendenti.all()) {
        const p = JSON.parse(String(r2.dati));
        for (const g of p.righe ?? [{ ...p, lega: "serieA" }])
          if (g.stato === "in attesa" && g.inizio + (provider.catalogo ? 105 * 6e4 : 0) <= ora)
            attese.add(g.lega);
      }
      for (const k of attese) await aggiornaCache(k, provider.catalogo ? "risultati" : void 0);
    },
    chiudi() {
      fermo = true;
    }
  };
}

// servizi/plaza/visiera.ts
function visiere(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS prova_visiere (
    alias TEXT PRIMARY KEY, modelli TEXT NOT NULL, versione INTEGER NOT NULL CHECK(versione>0)
  ) STRICT`);
  const leggi = db.prepare("SELECT modelli,versione FROM prova_visiere WHERE alias=?");
  const inizia = db.prepare("INSERT OR IGNORE INTO prova_visiere VALUES(?,?,1)");
  const cambia = db.prepare(
    "UPDATE prova_visiere SET modelli=?,versione=versione+1 WHERE alias=? AND versione=?"
  );
  return (alias, richiesta2) => {
    const row = leggi.get(alias);
    const corrente = {
      modelli: row ? JSON.parse(String(row.modelli)).filter(isModel) : [],
      versione: Number(row?.versione ?? 0)
    };
    if (richiesta2 === null) return corrente;
    if (!richiesta2 || typeof richiesta2 !== "object" || Array.isArray(richiesta2)) throw Error();
    const { modello, indossata, versione: versione2, ...altro } = richiesta2;
    if (Object.keys(altro).length || !Number.isSafeInteger(versione2) || typeof indossata !== "boolean" || typeof modello !== "string" || !isModel(modello))
      throw Error();
    if (corrente.modelli.includes(modello) === indossata) return corrente;
    if (versione2 !== corrente.versione) return { ...corrente, conflitto: true };
    const modelli = corrente.modelli.filter((id2) => id2 !== modello);
    if (indossata) modelli.push(modello);
    const testo = JSON.stringify(modelli);
    const esito = row ? cambia.run(testo, alias, corrente.versione) : inizia.run(alias, testo);
    if (!esito.changes) throw Error();
    return { modelli, versione: corrente.versione + 1 };
  };
}

// src/features/carte/collezione.ts
var incisioni = [
  ["neon-core", "PZ Neon Core", "Ciano e ametista su circuiti incisi", "#62f5fb"],
  ["royal-gold", "Royal Gold", "Filigrana d’oro su lacca borgogna", "#ffd77d"],
  ["black-diamond", "Black Diamond", "Taglio a brillante su onice lucida", "#dce9ff"],
  ["cosmic-vault", "Cosmic Vault", "Un astrolabio tra le stelle", "#61e1eb"],
  ["zeta-eclipse", "Zeta Eclipse", "Corona di luce su ossidiana", "#ff947a"],
  ["championship", "Championship Edition", "Alloro e smalto blu notte", "#fce5a4"]
];
var indiceDorso = (d) => incisioni.findIndex(([id2]) => id2 === d);
var dorsoValido = (x) => indiceDorso(x) >= 0;

// servizi/plaza/mazzo.ts
function mazzo(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS prova_dorsi (
    alias TEXT PRIMARY KEY, dorso TEXT, versione INTEGER NOT NULL CHECK(versione>0)
  ) STRICT`);
  const leggi = db.prepare("SELECT dorso,versione FROM prova_dorsi WHERE alias=?");
  const inizia = db.prepare("INSERT OR IGNORE INTO prova_dorsi VALUES(?,?,1)");
  const cambia = db.prepare(
    "UPDATE prova_dorsi SET dorso=?,versione=versione+1 WHERE alias=? AND versione=?"
  );
  return (alias, richiesta2) => {
    const row = leggi.get(alias);
    const corrente = {
      dorso: dorsoValido(row?.dorso) ? row.dorso : null,
      versione: Number(row?.versione ?? 0)
    };
    if (richiesta2 === null) return corrente;
    if (!richiesta2 || typeof richiesta2 !== "object" || Array.isArray(richiesta2)) throw Error();
    const r2 = richiesta2;
    if (Object.keys(r2).length !== 2 || !Number.isSafeInteger(r2.versione) || r2.dorso !== null && !dorsoValido(r2.dorso))
      throw Error();
    if (corrente.dorso === r2.dorso) return corrente;
    if (r2.versione !== corrente.versione) return { ...corrente, conflitto: true };
    const esito = row ? cambia.run(r2.dorso, alias, corrente.versione) : inizia.run(alias, r2.dorso);
    if (!esito.changes) throw Error();
    return { dorso: r2.dorso, versione: corrente.versione + 1 };
  };
}

// servizi/plaza/guardaroba.ts
function guardaroba(db) {
  db.exec(
    "CREATE TABLE IF NOT EXISTS equipaggiato (alias TEXT PRIMARY KEY, modello TEXT NOT NULL, versione INTEGER NOT NULL CHECK(versione>0)) STRICT"
  );
  const leggi = db.prepare("SELECT modello,versione FROM equipaggiato WHERE alias=?");
  const inserisci = db.prepare("INSERT OR IGNORE INTO equipaggiato VALUES(?,?,1)");
  const cambia = db.prepare(
    "UPDATE equipaggiato SET modello=?, versione=versione+1 WHERE alias=? AND versione=?"
  );
  return (alias, disponibili, richiesta2) => {
    const attuale2 = leggi.get(alias);
    const versione2 = Number(attuale2?.versione ?? 0);
    const modello = equipped(attuale2?.modello, disponibili);
    if (richiesta2 === null) return { versione: versione2, modello };
    if (!richiesta2 || typeof richiesta2 !== "object" || Array.isArray(richiesta2)) throw Error();
    const r2 = richiesta2;
    const id2 = r2.modello === null ? null : idPersonaggio(r2.modello);
    if (Object.keys(r2).length !== 2 || !Number.isSafeInteger(r2.versione) || id2 !== null && (!isModel(id2) || !disponibili.includes(id2)))
      throw Error();
    if (id2 === modello && attuale2) return { versione: versione2, modello };
    if (r2.versione !== versione2) return { versione: versione2, modello, conflitto: true };
    const v = id2 ?? "";
    const esito = versione2 ? cambia.run(v, alias, versione2) : inserisci.run(alias, v);
    if (!esito.changes) throw Error();
    return { versione: versione2 + 1, modello: id2 };
  };
}

// servizi/plaza/conferma.ts
var durata2 = 5 * 6e4;
function verificaContinua(socket, accetta2, ora = Date.now) {
  let scadenza2 = ora() + durata2;
  let prossimo2 = scadenza2 - 45e3;
  let inCorso = false;
  const valida3 = () => socket.connected && ora() < scadenza2;
  async function controlla() {
    inCorso = true;
    try {
      const codice2 = crypto.randomUUID();
      const risposta = await socket.timeout(1e4).emitWithAck(CONFERMA, codice2);
      if (!valida3() || typeof risposta !== "string") return;
      if (!await accetta2(risposta, codice2)) {
        scadenza2 = 0;
        return;
      }
      if (!valida3()) return;
      scadenza2 = ora() + durata2;
      prossimo2 = scadenza2 - 45e3;
    } catch {
    } finally {
      inCorso = false;
    }
  }
  function verifica2() {
    if (!valida3()) return false;
    if (!inCorso && ora() >= prossimo2) {
      prossimo2 = ora() + 26e3;
      void controlla();
    }
    return true;
  }
  return { valida: valida3, verifica: verifica2 };
}

// servizi/plaza/album.ts
import { randomUUID } from "node:crypto";

// src/features/progresso/registro.ts
var modi = ["cash", "omaha", "tournament", "twister", "private"];
var moduli = [
  "inizio",
  "punti",
  "posizioni",
  "bui",
  "preflop",
  "strade",
  "azioni",
  "all-in",
  "split",
  "omaha",
  "tornei",
  "poker-zeta"
];
var modulo = (id2) => `lezione/${id2}`;

// src/features/progresso/quaderno.ts
var tracce = [
  ...moduli.map(modulo),
  ...piani.map((p) => `luogo/${p.id}`),
  ...JOURNEY_STOPS.map((t) => `arena/${t.id}`),
  ...modi.map((m) => `modo/${m}`),
  "gruppo",
  "visita",
  "insieme",
  "mano/1",
  "mano/2",
  "mano/3"
];
var giornoMs = 864e5;
var giornoUtc = (ora) => Math.floor(ora / giornoMs);
var note = new Set(tracce);
function edizioneValida(ed) {
  return typeof ed === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(ed);
}
function valide(v, oggi) {
  if (!Array.isArray(v) || v.length > tracce.length) return false;
  const viste = /* @__PURE__ */ new Set();
  for (const r2 of v) {
    if (!Array.isArray(r2) || r2.length !== 3) return false;
    const [chiave, prima, elenco] = r2;
    if (typeof chiave !== "string" || !note.has(chiave) || viste.has(chiave) || !Number.isSafeInteger(prima) || prima < 1 || prima > oggi || !Array.isArray(elenco) || elenco.length > 8)
      return false;
    let precedente = 0;
    for (const d of elenco) {
      if (!Number.isSafeInteger(d) || d < prima || d > oggi || d <= precedente) return false;
      precedente = d;
    }
    viste.add(chiave);
  }
  return true;
}
function richiestaValida(m, oggi) {
  if (!m || typeof m !== "object" || Array.isArray(m)) return false;
  const r2 = m, n = Object.keys(r2).length;
  if (r2.azione === "collega") return n === 1;
  if (!edizioneValida(r2.edizione)) return false;
  if (r2.azione === "rimuovi") return n === 2;
  return r2.azione === "unisci" && n === 3 && valide(r2.voci, oggi);
}
function giorniRecenti(prima, date, oggi) {
  return [...new Set([prima, ...date].filter((d) => d >= oggi - 7 && d <= oggi))].sort(
    (a, b2) => a - b2
  );
}
function unisciVoci(a, b2, oggi) {
  const v = /* @__PURE__ */ new Map();
  for (const [k, d, elenco] of [...a, ...b2]) {
    const precedente = v.get(k);
    const prima = Math.min(d, precedente?.[1] ?? d);
    v.set(k, [k, prima, giorniRecenti(prima, [...precedente?.[2] ?? [], d, ...elenco], oggi)]);
  }
  return tracce.flatMap((k) => v.has(k) ? [v.get(k)] : []);
}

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

// servizi/plaza/operazione.ts
function unaRichiesta(io, db, spazio, leggi, azione2) {
  const n = io.of(spazio);
  const pass = ingressi(db), accessi2 = /* @__PURE__ */ new Map();
  n.use(async (s, via) => {
    try {
      const t = await leggi(s.handshake.auth?.ticket);
      const ora = Date.now();
      const ultimi = (accessi2.get(t.id) ?? []).filter((ts) => ts > ora - 15e3);
      if (ultimi.length >= 14 || t.scade <= ora || s.conn.readyState !== "open") throw Error();
      accessi2.set(t.id, ultimi.concat(ora));
      if (!pass.accetta(t)) throw Error("Permesso non valido.");
      s.data.permesso = t;
      via();
    } catch {
      via(new Error("Accesso non disponibile."));
    }
  });
  n.on("connection", (s) => {
    const scade = setTimeout(() => s.disconnect(true), 9e3);
    s.once("disconnect", () => clearTimeout(scade));
    s.once("richiesta", (m, rispondi) => {
      if (typeof rispondi !== "function") {
        s.disconnect(true);
        return;
      }
      try {
        if (s.data.permesso.scade <= Date.now()) throw Error();
        rispondi(azione2(s.data.permesso, m));
      } catch {
        rispondi({ ok: false, motivo: "servizio" });
      }
    });
  });
  const timer = setInterval(() => {
    for (const [k, v] of accessi2) if (v[v.length - 1] < Date.now() - 15e3) accessi2.delete(k);
  }, 3e4);
  return () => clearInterval(timer);
}

// servizi/plaza/album.ts
function archivioAlbum(db, ora = Date.now) {
  db.exec(`CREATE TABLE IF NOT EXISTS album_personale(
    persona TEXT PRIMARY KEY, edizione TEXT NOT NULL, voci TEXT NOT NULL
  ) STRICT`);
  const trova = db.prepare("SELECT edizione,voci FROM album_personale WHERE persona=?");
  const crea2 = db.prepare("INSERT INTO album_personale VALUES(?,?,'[]')");
  const scrivi = db.prepare("UPDATE album_personale SET voci=? WHERE persona=? AND edizione=?");
  const rimuovi = db.prepare("DELETE FROM album_personale WHERE persona=? AND edizione=?");
  return (persona2, m) => {
    const oggi = giornoUtc(ora());
    if (!richiestaValida(m, oggi)) return { ok: false, motivo: "dati" };
    db.exec("BEGIN IMMEDIATE");
    try {
      const esistente = trova.get(persona2);
      const edizione = esistente?.edizione ?? randomUUID();
      if (!edizioneValida(edizione)) throw Error();
      if (m.azione !== "collega" && (!esistente || edizione !== m.edizione)) {
        db.exec("ROLLBACK");
        return { ok: false, motivo: "scollegato" };
      }
      if (m.azione === "rimuovi") {
        if (rimuovi.run(persona2, edizione).changes !== 1) throw Error();
        db.exec("COMMIT");
        return { ok: true, rimossa: true };
      }
      if (!esistente) crea2.run(persona2, edizione);
      const storico = String(esistente?.voci ?? "[]");
      const salvate = JSON.parse(storico);
      if (!valide(salvate, oggi)) throw Error();
      const voci = unisciVoci(salvate, m.azione === "unisci" ? m.voci : [], oggi);
      const dati2 = JSON.stringify(voci);
      if (dati2 !== storico && scrivi.run(dati2, persona2, edizione).changes !== 1) throw Error();
      db.exec("COMMIT");
      return { ok: true, edizione, voci };
    } catch {
      if (db.isTransaction) db.exec("ROLLBACK");
      return { ok: false, motivo: "servizio" };
    }
  };
}
function albumPersonale(io, db, chiave) {
  const gestisci = archivioAlbum(db);
  return unaRichiesta(io, db, "/album", firmaAlbum(chiave).leggi, (t, m) => gestisci(t.id, m));
}

// servizi/plaza/percorso.ts
import { readFileSync } from "node:fs";
import { inflateRawSync } from "node:zlib";
var dati = JSON.parse(readFileSync(new URL("./pavimenti.json", import.meta.url), "utf8"));
var {
  lato,
  centro,
  passo,
  quota: quota2,
  ascensore: [cx, cz]
} = dati;
function decodifica(str) {
  const b2 = inflateRawSync(Buffer.from(str, "base64"), { maxOutputLength: 2 * lato * lato });
  if (b2.length !== 2 * lato * lato) throw Error("Pianta incompleta");
  return b2;
}
var piante = /* @__PURE__ */ new Map();
for (const p of dati.piani) {
  if (!areaPubblica(p.id) || piante.has(p.id) || p.mappe.length !== (p.id === "plaza" ? piani.length : 1))
    throw Error("Piano pubblico incoerente");
  const mappe = p.mappe.map(decodifica);
  piante.set(p.id, { mappe, sedute: p.sedute });
}
if (!piani.every((p) => !areaPubblica(p.id) || piante.has(p.id))) throw Error("Pianta mancante");
function cabina({ wing, x, z }) {
  return wing === "plaza" && (x - cx) ** 2 + (z - cz) ** 2 < 1.65;
}
function aTerra(p) {
  const { wing, x, y, z, seat } = p, m = piante.get(wing);
  if (!m || y < -0.035 || y > quota2 * (piani.length - 1) + 0.035) return false;
  const u = Math.round(x * passo) + centro, v = Math.round(z * passo) + centro;
  if (u < 0 || v < 0 || u >= lato || v >= lato) return false;
  if (seat > 0 && m.sedute.some(
    ([a, b2, c]) => Math.abs(y - b2 / 1e3) < 0.14 && (x - a / 1e3) ** 2 + (z - c / 1e3) ** 2 < 1.15 ** 2
  ))
    return true;
  if (seat > 0.76) return false;
  const k = 2 * (v * lato + u);
  for (const b2 of m.mappe) {
    const altezza = b2.readInt16LE(k);
    if (altezza === -32768) continue;
    if (Math.abs(altezza - y * 1e3) <= 145 || cabina(p)) return true;
  }
  return false;
}
var attici = dati.attici.map(({ plan, foliage, codice: codice2, sedute }, i) => {
  if (plan !== Math.floor(i / 2) || foliage !== i % 2 * 2 || sedute.length !== 6)
    throw Error("Attico incoerente");
  return { mappa: decodifica(codice2), sedute };
});
if (attici.length !== 6) throw Error("Configurazione della Residence incompleta");
function siSiede(p, x, y, z, yaw) {
  if (p.seat <= 0 || Math.abs(y - p.y) > 0.105) return false;
  const dx = p.x - x, dz = p.z - z;
  const profondita = dx * Math.sin(yaw) + dz * Math.cos(yaw);
  const laterale = dx * Math.cos(yaw) - dz * Math.sin(yaw);
  return profondita >= -0.085 && profondita <= 1.05 && Math.abs(laterale) <= 0.33;
}
function aCasa(casa, p, posti) {
  if (posti && Math.abs(p.y - salone.y) < 0.15 && ingombri(posti).some(
    (o) => Math.abs(p.x - o.x) < o.rx + 0.16 && Math.abs(p.z - o.z) < o.rz + 0.16
  ))
    return false;
  const { plan, foliage } = casa.finiture;
  const attico = attici[plan * 2 + Number(foliage === 2)];
  const u = Math.round((p.x - dati.origineCasa) * passo) + centro, v = Math.round(p.z * passo) + centro;
  if (!attico || p.wing !== "prestige" || p.x < 11.2 || u < 0 || u >= lato || v < 0 || v >= lato)
    return false;
  const seduto = p.seat > 0 && attico.sedute.some(([x, y, z, yaw]) => siSiede(p, x / 1e3, y / 1e3, z / 1e3, yaw / 1e3));
  const h = attico.mappa.readInt16LE(2 * (v * lato + u));
  if (!seduto && (h === -32768 || Math.abs(h - p.y * 1e3) > 145)) return false;
  let pouf = false;
  if (p.z > 15.1 && Math.abs(p.y - salone.y) < 0.15) {
    for (const a of casa.arredi) {
      if (a.id === "lapis" && siSiede(p, a.x, salone.y, a.z, a.giro * Math.PI / 4)) {
        pouf = true;
        continue;
      }
      if (Math.hypot(p.x - a.x, p.z - a.z) < catalogo2[a.id].r + 0.185) return false;
    }
  }
  return p.seat <= 0.76 || seduto || pouf;
}
function controlloCasa(casa, posti) {
  return segui((p) => aCasa(casa(), p, posti));
}
function controlloPercorso() {
  return segui(aTerra);
}
function segui(accetta2) {
  let da, istante = 0, budget = 0;
  return (a, ora) => {
    if (!accetta2(a)) return;
    let salto = false;
    if (da) {
      if (da.wing !== a.wing || ora < istante) return;
      const secondi = (ora - istante) / 1e3;
      const d = Math.hypot(a.x - da.x, a.z - da.z);
      const h = Math.abs(a.y - da.y);
      const disponibile = budget + secondi * 7.5;
      if (d > disponibile) return;
      const ascensore2 = cabina(da) && cabina(a);
      if (!ascensore2 && h > disponibile + 0.2) return;
      salto = d > 2.94 || !ascensore2 && h > 1.21 || secondi > 0.9;
      if (!salto) {
        const n = Math.ceil(Math.max(d, h) * passo);
        const b2 = { ...a };
        for (let i = 1; i < n; i++) {
          const k = i / n;
          b2.x = da.x + (a.x - da.x) * k;
          b2.y = da.y + (a.y - da.y) * k;
          b2.z = da.z + (a.z - da.z) * k;
          b2.seat = da.seat + (a.seat - da.seat) * k;
          if (!accetta2(b2)) {
            if (secondi < 0.6) return;
            salto = true;
            break;
          }
        }
      }
      budget = Math.max(0, Math.min(1.25, disponibile - d));
    } else budget = 1.25;
    istante = ora;
    da = a;
    return salto ? "salto" : "passo";
  };
}

// src/features/plaza/padiglioni.ts
var padiglioni = [
  { id: "cash", nome: "Texas Hold’em", indice: 3, tinta: 13209087, tavoli: [1, 5], segno: "♠" },
  { id: "omaha", nome: "Omaha", indice: 1, tinta: 6485489, tavoli: [3, 7], segno: "♦" },
  { id: "twister", nome: "Twister", indice: 15, tinta: 16745106, tavoli: [8, 9], segno: "♥" },
  {
    id: "tournament",
    nome: "Tournaments",
    indice: 13,
    tinta: 16764025,
    tavoli: [2, 6],
    segno: "♣"
  }
];
var limiteL1 = 29;
var corridoioL1 = 16.48;
var pareteL1 = 27.24;
var fiancoL1 = 6.546;
var centroL1 = (corridoioL1 + pareteL1) / 2;
var stanzeL1 = padiglioni.map((p) => {
  const a = p.indice * Math.PI / 8;
  const s = Math.sin(a), c = Math.cos(a);
  return { ...p, a, s, c, x: -s * centroL1, z: -c * centroL1 };
});
function salaIn(x, z, r2 = 0) {
  for (const p of stanzeL1) {
    const d = -p.s * x - p.c * z;
    if (d < 10.37 || d > pareteL1 - r2) continue;
    const u = Math.abs(p.c * x - p.s * z);
    if (u < 1.65 - r2 || d > corridoioL1 + r2 && u < fiancoL1 - r2) return p;
  }
}
var isoleL1 = stanzeL1.flatMap(
  (p) => p.tavoli.map((n, i) => {
    const k = i === 0 ? -1 : 1;
    const centro3 = k * 3.262;
    return {
      x: p.x + p.c * centro3,
      z: p.z - p.s * centro3,
      yaw: p.a - k * Math.PI / 2,
      n,
      ala: p,
      indice: i
    };
  })
);

// src/features/plaza/gallerie.ts
var ala = {
  sports: { indice: 4, nome: salaSport, tinta: "#66ecff" },
  virtual: { indice: 2, nome: "Virtual Arena", tinta: "#74ffd0" },
  tables: { indice: 0, nome: "Blackjack Hall", tinta: "#ffcb81" },
  roulette: { indice: 14, nome: "Roulette Hall", tinta: "#ff86a7" },
  slots: { indice: 12, nome: "Slot Gallery", tinta: "#ce94ff" }
};
var gallerie = Object.keys(ala);
var soglia = 1.65;
var ingresso2 = 14.92;
var fondo = ingresso2 + 8.22;
var fianco = 5.84;
var centro2 = (ingresso2 + fondo) / 2;
var assi = gallerie.map((id2) => {
  const a = ala[id2].indice * Math.PI / 8;
  return { id: id2, s: Math.sin(a), c: Math.cos(a) };
});
function galleriaIn(x, z, r2 = 0) {
  for (const { id: id2, s, c } of assi) {
    const avanti = -s * x - c * z;
    if (avanti < 10.37 || avanti > fondo - r2) continue;
    const lato2 = Math.abs(c * x - s * z);
    if (lato2 < soglia - r2 || avanti > ingresso2 + r2 && lato2 < fianco - r2) return id2;
  }
}
function dentroGalleria(x, z, r2 = 0) {
  return galleriaIn(x, z, r2) !== void 0;
}
function pianoGalleria(id2, p) {
  return Math.abs(p.y) < 0.03 && (id2 === "future" && dentroGalleria(p.x, p.z) || id2 === "club" && !!salaIn(p.x, p.z));
}

// src/features/players/gesti.ts
var durate = {
  hello: 2.86,
  clap: 3.33,
  laugh: 3.4,
  wonder: 2.78,
  like: 2.4,
  palm: 2.93,
  win: 3.26,
  bow: 2.62,
  tease: 2.72,
  dance: 3.84,
  sad: 3.6,
  gg: 2.81,
  pump: 2.79,
  observe: 4.65,
  pause: 4.56,
  upset: 2.95,
  cross: 4.7,
  point: 2.8,
  shake: 2.75,
  five: 2.18
};
var attesaGesto = 4e3;
function limiteGesti() {
  let id2 = "", fine = 0, prossimo2 = -Infinity, eta = 0;
  return function filtra(p, ora) {
    const nome = p.emote;
    if (!nome || !Object.hasOwn(durate, nome)) {
      p.emote = "";
      p.age = p.weight = 0;
      id2 = "";
      return;
    }
    const durata4 = durate[nome];
    if (ora >= prossimo2 && (id2 !== nome || p.age + 0.05 < eta || ora >= fine)) {
      id2 = nome;
      eta = 0;
      fine = ora + durata4 * 1e3 + 120;
      prossimo2 = ora + attesaGesto;
    }
    if (id2 !== nome || ora > fine || p.age + 0.05 < eta || p.age > durata4 + 0.15) {
      p.emote = "";
      p.age = p.weight = 0;
    } else eta = p.age;
  };
}

// src/features/plaza/posizione.ts
var azioni = /* @__PURE__ */ new Set(["", ...Object.keys(durate)]);
var limiti2 = {
  x: [-limiteL1, limiteL1],
  y: [-0.1, 17.94],
  z: [-limiteL1, 16.9],
  yaw: [-3.142, 3.142],
  phase: [0, 1],
  walk: [0, 1],
  run: [0, 1],
  dx: [-1, 1],
  dz: [-1, 1],
  lean: [-3, 3],
  turn: [-10, 10],
  seat: [0, 1],
  relax: [0, 1],
  surface: [0.18, 1],
  wave: [0, 1],
  age: [0, 7],
  weight: [0, 1]
};
function posizione(value) {
  if (!value || typeof value !== "object") return;
  const obj = value;
  const wing = obj.wing === void 0 ? "plaza" : obj.wing;
  if (!areaPubblica(wing) || obj.busy || typeof obj.pilot !== "string" || !/^[a-z0-9-]{1,48}$/.test(obj.pilot) || typeof obj.emote !== "string" || !azioni.has(obj.emote))
    return;
  const out = { pilot: obj.pilot, emote: obj.emote, available: false, wing };
  if (obj.visiera === true) out.visiera = true;
  for (const key of Object.keys(limiti2)) {
    const v = obj[key], [min, max] = limiti2[key];
    if (typeof v !== "number" || !Number.isFinite(v) || v < min || v > max) return;
    out[key] = Math.round(v * 1e3) / 1e3;
  }
  const atrio = wing === "plaza";
  if (!atrio && out.y > 4.47) return;
  if (Math.hypot(out.x, out.z) > 11.8 && !pianoGalleria(wing, out) && (Math.abs(out.z) > 16.9 || Math.abs(out.x) > 1.324 || (atrio ? -out.z : out.z) <= 11 || Math.abs(out.y - (atrio ? Math.round(out.y / 4.45) * 4.45 : 0)) >= 0.03))
    return;
  return out;
}
function quiete(a, b2) {
  return !!a && !a.emote && !b2.emote && a.pilot === b2.pilot && a.visiera === b2.visiera && a.walk === 0 && b2.walk === 0 && !a.run && !b2.run && !a.wave && !b2.wave && Math.abs(a.turn) < 0.01 && Math.abs(b2.turn) < 0.01 && a.x === b2.x && a.y === b2.y && a.z === b2.z && a.yaw === b2.yaw && a.seat === b2.seat && a.surface === b2.surface && a.relax === b2.relax;
}

// servizi/plaza/campioni.ts
function flusso() {
  let ultimo = -Infinity, origine = 0, spesa = 0, marca = -Infinity;
  return (ora, relativo) => {
    const recente = typeof relativo === "number" && Number.isSafeInteger(relativo) && relativo >= 0 && relativo < 2 ** 40;
    const gap = Math.max(0, ora - ultimo);
    const costo = Math.max(0, spesa - gap) + 95;
    if (costo > 285) return;
    let t;
    if (recente) {
      t = relativo;
      if (gap > 1e3) origine = t - ora;
      else if (t - marca < 60 || Math.abs(t - ora - origine) > 550) return;
      origine += Math.max(-2, Math.min(2, t - ora - origine));
    } else {
      if (gap < 95 || relativo !== void 0) return;
      t = Number.isFinite(marca) ? marca + Math.round(gap) : 0;
      origine = t - ora;
    }
    spesa = costo;
    ultimo = ora;
    marca = t;
    return t;
  };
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

// src/features/vault/regiaBanco.ts
var tempoGiro = 520;
var partenzaCarta = (i) => i * 700;
var durataBanco = (n) => n > 1 ? partenzaCarta(n - 1) + tempoGiro : 0;

// servizi/plaza/vault/tavoli.ts
import { randomInt } from "node:crypto";

// servizi/plaza/vault/laterali.ts
function laterali(a, b2, c, pp, tre) {
  const seme = (n) => Math.floor(n / 13);
  const [x, y, z] = [a % 13, b2 % 13, c % 13].sort((a2, b3) => a2 - b3);
  const colore2 = seme(a) === seme(b2) && seme(b2) === seme(c);
  const tris = x === z;
  const scala2 = y === x + 1 && z === y + 1 || x === 0 && y === 11 && z === 12;
  const coppia = a % 13 !== b2 % 13 ? 0 : a === b2 ? 26 : seme(a) % 2 === seme(b2) % 2 ? 13 : 7;
  const combinazione = tris && colore2 ? 101 : scala2 && colore2 ? 41 : tris ? 31 : scala2 ? 11 : colore2 ? 6 : 0;
  return {
    pp,
    tre,
    pari: pp * coppia,
    trio: tre * combinazione,
    iniziali: [a, b2, c],
    coppia: coppia === 26 ? "Coppia perfetta" : coppia === 13 ? "Stesso colore" : coppia === 7 ? "Coppia mista" : "Nessuna coppia",
    terna: combinazione === 101 ? "Tris dello stesso seme" : combinazione === 41 ? "Scala colore" : combinazione === 31 ? "Tris" : combinazione === 11 ? "Scala" : combinazione === 6 ? "Colore" : "Nessuna combinazione"
  };
}
function descrivi(l) {
  if (!l) return "";
  return (l.pp ? " · PP " + l.pp + " · " + (l.coppia ?? "") + " → " + (l.pari ?? 0) : "") + (l.tre ? " · 21+3 " + l.tre + " · " + (l.terna ?? "") + " → " + (l.trio ?? 0) : "");
}

// servizi/plaza/vault/tavoli.ts
function crea(id2) {
  return {
    id: id2,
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
function esiti2(t, ora) {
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
function scadenza(t, ora, estrai = (n) => randomInt(n)) {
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
    esiti2(t, ora);
  } else if (t.fase === "turno") {
    t.posti.find((p) => p.posto === t.turno).mani[t.mano].stop = true;
    prossimo(t, ora, pesca);
  } else if (t.id.startsWith("roulette")) {
    if (t.fase === "ruota") {
      t.uscito = t.bersaglio;
      esiti2(t, ora);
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
      const [a, b2] = p.mani[0].carte;
      p.lati = laterali(a, b2, t.banco[0], p.lati.pp, p.lati.tre);
    }
    if (totale(t.banco) === 21) scopri(t, ora);
    else prossimo(t, ora, pesca);
  }
  if (!fineBanco) t.gesto = ora;
  t.rev++;
  return true;
}
function apriGiro(t, ora, r2) {
  if (t.fase === "attesa") {
    t.giro++;
    t.inizio = ora;
    t.fase = "puntate";
    for (const g of t.posti) g.ammesso = g.online;
    t.singolo = t.posti.filter((g) => g.ammesso).length === 1;
    t.scade = t.singolo ? 0 : ora + (r2 ? tempiL2.roulette : tempiL2.blackjack);
  }
}
function gioca(t, p, m, ora) {
  if (m?.pile !== void 0 && !["attesa", "puntate"].includes(t.fase)) return false;
  if (!m || m.rev !== t.rev || !t.posti.includes(p) || !p.online || t.scade && ora >= t.scade)
    return false;
  if (t.fase === "attesa" || t.fase === "puntate") {
    const r2 = t.id.startsWith("roulette");
    const { pp = 0, tre = 0 } = m;
    if (![pp, tre].every(lateraleValida) || (r2 || m.tipo !== "Punta") && (pp || tre)) return false;
    if (t.fase === "puntate" && (p.ammesso === false || p.pronto)) return false;
    if (m.pile !== void 0) {
      if (!r2 || m.tipo !== "Conferma" || m.edizione !== edizionePanno || m.zona !== void 0 || m.posta !== void 0 || impegno(p) || controllaPile(m.pile, p.punti)) return false;
      const costo = sommaPile(m.pile);
      p.puntate = m.pile.map(({ zona: zona2, posta: posta2 }) => ({ zona: zona2, posta: posta2 }));
      p.passi = structuredClone(p.puntate);
      p.punti -= costo;
      p.pronto = true;
      apriGiro(t, ora, true);
    } else if (m.tipo === "Annulla" || m.tipo === "Cancella") {
      if (!r2 || !p.puntate.length || t.fase !== "puntate") return false;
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
      if (m.tipo !== "Punta" || !verificaPosta(c, r2 ? "roulette" : "blackjack") || !incassoSicuro(p.punti, c + pp + tre, r2 ? (impegno(p) + c) * 36 : c * 2.5 + pp * 26 + tre * 101))
        return false;
      if (r2) {
        const zona2 = m.zona;
        if (typeof zona2 !== "string" || !Object.hasOwn(zoneEuropee, zona2) || impegno(p) + c > limiti.giro)
          return false;
        const pila = p.puntate.find((x) => x.zona === zona2);
        if ((pila?.posta ?? 0) + c > limiti.roulette || !pila && p.puntate.length >= limiti.zone)
          return false;
        p.passi ??= structuredClone(p.puntate);
        p.passi.push({ zona: zona2, posta: c });
        if (pila) pila.posta += c;
        else p.puntate.push({ zona: zona2, posta: c });
      } else {
        if (p.mani.length || erroreVentuno(c, pp, tre, p.punti)) return false;
        if (pp || tre) p.lati = { pp, tre };
        p.mani.push({ posta: c, carte: [], stop: false });
        p.pronto = true;
      }
      apriGiro(t, ora, r2);
      p.punti -= c + pp + tre;
    }
    if (t.posti.every((g) => g.ammesso === false || g.pronto)) t.scade = ora;
  } else {
    if (t.fase !== "turno" || p.posto !== t.turno || !opzioni(p, t.mano).includes(m.tipo))
      return false;
    const mano2 = p.mani[t.mano], pesca = () => t.mazzo.pop();
    if (m.tipo === "Dividi") {
      p.punti -= mano2.posta;
      mano2.stop = mano2.carte[0] % 13 === 0;
      p.mani.push({ posta: mano2.posta, stop: mano2.stop, carte: [mano2.carte.pop(), pesca()] });
      mano2.carte.push(pesca());
    } else {
      if (m.tipo === "Raddoppia") {
        p.punti -= mano2.posta;
        mano2.posta *= 2;
      }
      if (m.tipo !== "Stai") mano2.carte.push(pesca());
      mano2.stop = m.tipo !== "Carta";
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
function sala(db, c, id2) {
  db.exec(`CREATE TABLE IF NOT EXISTS l2_ripeti (
    utente TEXT NOT NULL, tavolo TEXT NOT NULL, dati TEXT NOT NULL,
    PRIMARY KEY (utente,tavolo)) STRICT`);
  const ricorda = db.prepare("INSERT OR REPLACE INTO l2_ripeti VALUES (?,?,?)");
  const precedente = db.prepare("SELECT dati FROM l2_ripeti WHERE utente=? AND tavolo=?");
  const r2 = db.prepare("SELECT dati FROM l2_tavoli WHERE id=?").get(id2);
  const salva = db.prepare("INSERT OR REPLACE INTO l2_tavoli VALUES(?,?)");
  let attuale2 = r2 ? JSON.parse(String(r2.dati)) : crea(id2);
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
        if (![m.pp, m.tre].every((n) => n === void 0 || lateraleValida(n)) || (m.pp || m.tre) && (m.tipo !== "Punta" || !id2.startsWith("blackjack"))) return "dati";
        if (m.pile !== void 0 && (m.tipo !== "Conferma" || m.edizione !== edizionePanno || !id2.startsWith("roulette") || controllaPile(m.pile, 1e7))) return "dati";
        if (m.edizione !== void 0 && m.edizione !== edizionePanno) return "dati";
        nota = JSON.stringify([
          id2,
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
        if (m.tipo === "Punta" && verificaPosta(m.posta, id2.startsWith("roulette") ? "roulette" : "blackjack") && p.punti < m.posta + (m.pp ?? 0) + (m.tre ?? 0))
          return "credito";
        if (m.tipo === "Punta" && !verificaPosta(m.posta, id2.startsWith("roulette") ? "roulette" : "blackjack")) return "dati";
        const pre = impegno(p);
        if (!gioca(t, p, { ...m, rev }, ora)) return "turno";
        if (t.fase === "puntate" && t.scade && t.scade <= ora) scadenza(t, ora, estrai);
        costo = Math.max(0, impegno(p) - pre);
        if (m.tipo === "Punta" && id2.startsWith("blackjack")) {
          ricorda.run(u, id2, JSON.stringify({
            tavolo: id2,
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
        const delta2 = p.punti - (prima.get(u) ?? p.punti);
        if (io)
          c.movimento(u, azione2.m.chiave, id2, spesa, chiusura ? 0 : delta2 + spesa, nota, ora, {
            esposto: chiusura ? void 0 : impegno(p),
            rimborso: ["Annulla", "Cancella"].includes(azione2.m.tipo)
          });
        if (t.fase === "ruota" && attuale2.fase !== "ruota" && p.puntate.length) {
          ricorda.run(u, id2, JSON.stringify({
            tavolo: id2,
            edizione: edizionePanno,
            gioco: "roulette",
            pile: p.puntate
          }));
        }
        if (chiusura && impegno(p)) {
          const dettagli = t.uscito !== void 0 ? "N° " + t.uscito : "Banco " + totale(t.banco) + " · " + p.mani.map((m) => totale(m.carte) + " " + m.esito).join(", ") + riepilogo(p);
          const liquidata = p.liquidazione;
          if (!liquidata || liquidata.giro !== t.giro || liquidata.ritorno !== delta2 + spesa)
            throw Error("Liquidazione non riconciliata");
          c.movimento(
            u,
            id2 + "/" + t.giro,
            id2,
            0,
            liquidata.ritorno,
            dettagli + " · Principale " + liquidata.principale + " · Netto " + liquidata.netto,
            ora,
            { esposto: 0 }
          );
        }
      }
      salva.run(id2, JSON.stringify(t));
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
      const row = precedente.get(u, id2);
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
    ["blackjack1", "blackjack2", "roulette1", "roulette2"].map((id2) => [id2, sala(db, c, id2)])
  );
  const utenti = /* @__PURE__ */ new Map();
  let attivo = true;
  const gesti = /* @__PURE__ */ new Map();
  function comunica(t) {
    const { mazzo: mazzo2, posti, banco, ...pubblico } = t;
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
      const p = await firma.leggi(s.handshake.auth?.ticket), id2 = s.handshake.auth?.tavolo;
      if (!p.cassa || !p.modello || !sale.has(id2) || p.scade <= Date.now() || !pass.accetta(p) || s.conn.readyState !== "open")
        throw Error();
      s.data = { id: p.id, modello: p.modello, tavolo: id2 };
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
        t.posti.sort((a, b2) => a.posto - b2.posto);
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
      const rispondi = (r2) => {
        if (typeof ack === "function") ack(r2);
        else if (r2 !== "ok" && r2 !== "duplicata")
          s.emit("avviso", "Azione non confermata. Verifica il tavolo.");
      };
      if (ora - ultima < 180) return rispondi("attesa");
      ultima = ora;
      try {
        const r2 = await c.esegui(
          u,
          () => x.modifica(() => false, Date.now(), { u, m, rev: x.rivista(m?.rev, u) })
        );
        if (r2 === "ok" || r2 === "duplicata") {
          if (!await confermato(x)) return rispondi("servizio");
        } else comunica(x.stato);
        rispondi(r2);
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
    for (const [id2, fino] of gesti) if (ora >= fino) gesti.delete(id2);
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

// servizi/plaza/vault/motore.ts
import { randomInt as randomInt2 } from "node:crypto";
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
function moltiplicatore([a, b2, c]) {
  if (a === b2 && b2 === c) return pagamenti[a];
  return a === b2 || b2 === c || a === c ? 1 : 0;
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
  const b2 = totale(m.banco), bj = b2 === 21 && m.banco.length === 2;
  m.premio = 0;
  for (const mano2 of mani) {
    const n = totale(mano2.carte);
    mano2.stop = true;
    if (n > 21) {
      mano2.esito = "Perde";
      m.esito = "oltre 21";
    } else if (naturale2 && !bj) {
      mano2.esito = "Blackjack";
      m.esito = "blackjack";
      m.premio += mano2.posta * 5 / 2;
    } else if (n === b2 && naturale2 === bj) {
      mano2.esito = "Parità";
      m.esito = "parità";
      m.premio += mano2.posta;
    } else if (b2 > 21 || n > b2) {
      mano2.esito = "Vince";
      m.esito = b2 > 21 ? "banco oltre 21" : "vinci";
      m.premio += mano2.posta * 2;
    } else {
      mano2.esito = "Perde";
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
function sessione(ora, versione2) {
  return {
    iniziata: ora,
    versione: versione2,
    scade: ora + durata,
    prossima: ora + intervallo,
    fine: "",
    punti: dotazione,
    turni: []
  };
}
var sorteggio = (n) => randomInt2(n);
function muovi(s, m, ora, estrai) {
  const t = s.turni.at(-1), mano2 = azione(t);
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
    if (!mano2) return "turno";
    const mani = maniPersonali(mano2), indice = mano2.attiva ?? 0;
    const scelta = { carta: "Carta", resta: "Stai", raddoppia: "Raddoppia", dividi: "Dividi" }[m.tipo];
    if (!opzioni({ mani, punti: s.punti, lati: mano2.lati }, indice).includes(scelta)) return "turno";
    const h = mani[indice];
    mano2.distribuita ??= mano2.data;
    if (m.tipo === "dividi" || m.tipo === "raddoppia") {
      s.punti -= h.posta;
      mano2.posta += h.posta;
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
    mano2.mani = mani;
    mano2.tue = mani[0].carte;
    mano2.attiva = mani.findIndex(({ carte, stop }) => !stop && totale(carte) < 21);
    mano2.data = ora;
    if (mano2.attiva < 0) {
      risolvi(mano2, estrai);
      s.punti += mano2.premio ?? 0;
    }
  } else {
    if (mano2 || s.turni.length >= capienza) return "turno";
    if (t && ora - t.data < respiro) return "attesa";
    if (m.tipo === "corsa") {
      let virtuale;
      let costo = 0;
      if ("posta" in m) {
        if (m.finoA !== fineOfferta(ora)) return "aggiorna";
        if (!virtualeValido(m.disciplina, m.selezione, m.posta)) return "dati";
        const quota3 = virtuali[m.disciplina].esiti.length;
        costo = m.posta;
        if (!incassoSicuro(s.punti, costo, costo * quota3)) return "credito";
        virtuale = { disciplina: m.disciplina, selezione: m.selezione, quota: quota3 };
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
  const dati2 = {
    linee: [],
    scatter,
    bonus: scatter < 3 ? 0 : posta2 * libro.scatter[Math.min(scatter - 3, 2)]
  };
  let premio = dati2.bonus;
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
      dati2.linee.push(migliore);
    }
  });
  return { libro: dati2, premio };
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
  const linee = [...migliori.values()].sort((a, b2) => a.indice - b2.indice);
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
  const dati2 = { linee: [], scatter, bonus };
  libro.linee.forEach((traccia, indice) => {
    let migliore;
    premiEclisse.forEach((quote, simbolo) => {
      let n = 0;
      while (n < 5 && [7, simbolo].includes(rulli[3 * n + Number(traccia[n])])) n++;
      if (n < 3) return;
      const premio = posta2 / 20 * quote[n - 3];
      if (premio > (migliore?.premio ?? 0)) migliore = { indice, simbolo, lunghezza: n, premio };
    });
    if (migliore) dati2.linee.push(migliore);
  });
  return {
    tema: "eclisse",
    libro: dati2,
    premio: dati2.linee.reduce((n, l) => n + l.premio, bonus)
  };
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
  function richiesta2(u, m) {
    if (!valida2(m)) return { ok: false, motivo: "dati" };
    return c.transazione(() => {
      const r2 = cerca.get(u), adesso = ora() + anticipo, s = r2 ? JSON.parse(String(r2.dati)) : sessione(adesso, 0);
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
      function registra(id2, nome, costo2, nota2) {
        const ultima2 = s.turni.at(-1);
        if (nome === "blackjack" && ultima2?.punto === "blackjack" && ultima2.premio !== null && ultima2.data === adesso && ultima2.banco.length > 1) {
          s.bancoFinoA = adesso + durataBanco(ultima2.banco.length);
          s.punti -= ultima2.premio;
        }
        const accredito = s.punti - c.leggi(u) + costo2;
        const resta = s.turni.at(-1);
        const aperta = resta?.punto === "blackjack" && (!!azione(resta) || !!s.bancoFinoA);
        c.movimento(u, id2, nome, costo2, accredito, nota2, adesso, { esposto: aperta ? resta.posta : 0 });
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
          const mano3 = pubblico.turni.at(-1);
          if (mano3?.punto === "blackjack") {
            mano3.esito = "in corso";
            mano3.premio = 0;
            mano3.mani?.forEach((m2) => delete m2.esito);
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
      const mano2 = azione(s.turni.at(-1));
      const costo = "posta" in m ? m.posta + (m.tipo === "laterali" ? m.pp + m.tre : 0) : m.tipo === "dividi" || m.tipo === "raddoppia" ? mano2?.mani?.[mano2.attiva ?? 0]?.posta ?? mano2?.posta ?? 0 : 0;
      if (s.turni.length >= capienza && !mano2) s.turni.shift();
      const errore2 = muovi(s, m, adesso, estrai);
      if (errore2)
        return {
          ok: false,
          motivo: errore2,
          stato: r2 ? { ...JSON.parse(String(r2.dati)), punti: c.leggi(u) } : s,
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
      registra(m.chiave, mano2 || m.tipo === "laterali" ? "blackjack" : m.tipo, costo, nota);
      return vista();
    });
  }
  function manutenzione(margine = 0) {
    anticipo = margine;
    const adesso = ora() + anticipo, utenti = [...scadute.all(adesso), ...daPagare.all(adesso)];
    for (const r2 of utenti) richiesta2(String(r2.utente), { tipo: "leggi" });
    anticipo = 0;
    return utenti.length > 0;
  }
  return { richiesta: richiesta2, manutenzione };
}

// src/features/supporto/regole.ts
var motivi = {
  bug: "Segnala un problema tecnico",
  giocatore: "Segnala un giocatore",
  aiuto: "Richiedi assistenza",
  dati: "Dati personali"
};
var motiviPlaza = {
  molestie: "Molestie",
  nome: "Nome offensivo",
  abuso: "Abuso del servizio"
};
function motivoPlaza(v) {
  return typeof v === "string" && Object.hasOwn(motiviPlaza, v);
}
var versione = "Poker Zeta 7.0";
var validitaGiorni = 30;
var browserAmmessi = [
  "Samsung Internet",
  "Firefox",
  "Chrome",
  "Safari",
  "Edge",
  "Altro"
];
var uuid = (v) => typeof v === "string" && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v);
var pulito = (v, min, max) => typeof v === "string" && v.length >= min && v.length <= max && v === v.trim() && !/[\p{Cc}\p{Cf}]/u.test(v.replace(/\n/g, "")) && !/(?:@|https?:|www\.|\bBearer\b|\beyJ[A-Za-z0-9_-]{9,}|(?:password|token|segreto|codice di accesso|chiave)\s*[:=]|(?:\d[ -]?){9}|[A-Za-z0-9+/_-]{32,})/i.test(
  v
);
function validaMisura(d) {
  const ok = (v) => Number.isInteger(v) && v > 0 && v <= 16384;
  return d && d.versione === versione && browserAmmessi.includes(d.browser) && ok(d.larghezza) && ok(d.altezza) && typeof d.online === "boolean" && typeof d.riduzione === "boolean" && Object.keys(d).length === 6;
}
function accetta(r2) {
  const q = r2;
  if (!q || typeof q !== "object" || typeof q.tipo !== "string" || !Object.hasOwn(motivi, q.tipo) || !pulito(q.testo, 10, 1100))
    return false;
  if (Object.keys(q).some((k) => !["testo", "tipo", "nome", "diagnosi", "consenso"].includes(k)))
    return false;
  if (q.tipo === "giocatore" ? !pulito(q.nome, 2, 32) || q.nome.includes("\n") : q.nome !== void 0)
    return false;
  if (q.diagnosi !== void 0)
    return q.tipo === "bug" && q.consenso === true && !!validaMisura(q.diagnosi);
  return q.consenso === void 0;
}

// servizi/plaza/supporto.ts
import { randomUUID as randomUUID2 } from "node:crypto";
var giorno2 = 864e5;
function archivioSupporto(db, ora = Date.now) {
  db.exec(`CREATE TABLE IF NOT EXISTS richiesta_supporto(
  codice TEXT PRIMARY KEY,contatto TEXT NOT NULL,chiave TEXT NOT NULL, tipo TEXT NOT NULL, testo TEXT, nome TEXT, diagnosi TEXT,
  creata INTEGER NOT NULL,aggiornata INTEGER NOT NULL,stato TEXT NOT NULL,risposta TEXT,UNIQUE(contatto,chiave));
 CREATE INDEX IF NOT EXISTS per_contatto_supporto ON richiesta_supporto(contatto,creata DESC);
 CREATE INDEX IF NOT EXISTS scade_supporto ON richiesta_supporto(creata);`);
  const stato = db.prepare(
    // Gli unici testi condivisi sono le voci di elenco composte dal server.
    `SELECT codice,tipo,creata,aggiornata,stato,risposta,
    CASE WHEN chiave LIKE 'plaza/%' AND stato <> 'ritirata' THEN testo END AS sala
    FROM richiesta_supporto WHERE contatto=? ORDER BY creata DESC,rowid DESC`
  );
  const stessaPersona = db.prepare(
    `SELECT codice FROM richiesta_supporto WHERE contatto=? AND nome=? AND chiave LIKE 'plaza/%'
     AND creata>=? AND stato <> 'ritirata' ORDER BY creata DESC LIMIT 1`
  );
  const esistente = db.prepare(
    "SELECT codice FROM richiesta_supporto WHERE contatto=? AND chiave=?"
  );
  const nuova = db.prepare(
    "INSERT INTO richiesta_supporto VALUES(?,?,?,?,?,?,?,?,?,'ricevuta',NULL)"
  );
  const quota3 = db.prepare(
    "SELECT count(*) AS n,max(creata) AS ultima FROM richiesta_supporto WHERE contatto=? AND creata>?"
  );
  const ritira = db.prepare(
    "UPDATE richiesta_supporto SET stato='ritirata',testo=NULL,nome=NULL,diagnosi=NULL,risposta=NULL,aggiornata=? WHERE codice=? AND contatto=? AND stato NOT IN ('ritirata','chiusa')"
  );
  const pulisci = db.prepare("DELETE FROM richiesta_supporto WHERE creata<=?");
  const scadenza2 = () => pulisci.run(ora() - validitaGiorni * giorno2);
  function limite2(id2, t) {
    const uso = quota3.get(id2, t - giorno2);
    return Number(uso.n) >= 5 || uso.ultima !== null && t - Number(uso.ultima) < 3e4;
  }
  function dallaPlaza(id2, altro, area, tipo) {
    if (!uuid(id2) || !uuid(altro) || id2 === altro || !areaPubblica(area) || !motivoPlaza(tipo))
      return { ok: false, motivo: "dati" };
    const t = ora();
    scadenza2();
    const prima = stessaPersona.get(id2, altro, Math.floor(t / giorno2) * giorno2);
    if (prima) return { ok: true, ricevuta: String(prima.codice), esistente: true };
    if (limite2(id2, t)) return { ok: false, motivo: "limite" };
    const ricevuta2 = randomUUID2();
    nuova.run(
      ricevuta2,
      id2,
      "plaza/" + randomUUID2(),
      "giocatore",
      motiviPlaza[tipo] + " · " + pianoPer(area).name,
      altro,
      null,
      t,
      t
    );
    return { ok: true, ricevuta: ricevuta2, esistente: false };
  }
  function operazione(id2, m) {
    const q = m;
    const rifiuto = { ok: false, motivo: "dati" };
    if (!q || !uuid(id2)) return rifiuto;
    const t = ora();
    scadenza2();
    let ricevuta2;
    if (q.azione === "apri" && Object.keys(q).length === 3) {
      if (!uuid(q.chiave) || !accetta(q.dati)) return rifiuto;
      const prima = esistente.get(id2, q.chiave);
      if (prima) ricevuta2 = String(prima.codice);
      else {
        if (limite2(id2, t)) return { ok: false, motivo: "limite" };
        ricevuta2 = randomUUID2();
        const d = q.dati;
        nuova.run(
          ricevuta2,
          id2,
          q.chiave,
          d.tipo,
          d.testo,
          d.nome ?? null,
          d.consenso && d.diagnosi ? JSON.stringify(d.diagnosi) : null,
          t,
          t
        );
      }
    } else if (q.azione === "ritira" && uuid(q.codice) && Object.keys(q).length === 2) {
      if (!ritira.run(t, q.codice, id2).changes) return rifiuto;
    } else if (q.azione !== "storico" || Object.keys(q).length !== 1) return rifiuto;
    const pratiche = stato.all(id2).map(
      (v) => ({
        ...v,
        sala: v.sala || void 0,
        risposta: v.risposta || void 0
      })
    );
    return { ok: true, pratiche, ricevuta: ricevuta2 };
  }
  scadenza2();
  return { operazione, scadenza: scadenza2, dallaPlaza };
}
function assistenza(io, db, chiave, s = archivioSupporto(db)) {
  const chiudi2 = unaRichiesta(
    io,
    db,
    "/supporto",
    firmaSupporto(chiave).leggi,
    (t, q) => s.operazione(t.id, q)
  );
  const timer = setInterval(s.scadenza, 36e5);
  return () => {
    chiudi2();
    clearInterval(timer);
  };
}

// servizi/plaza/arcade.ts
import { randomInt as randomInt3, randomUUID as randomUUID3 } from "node:crypto";

// src/features/arcade/percorsi.ts
var delta = [-1, 1, -11, 11];
var casella = (i) => ({ x: 30 + 30 * (i % 11), y: 54 + 30 * Math.floor(i / 11) });
function pedina(i) {
  return { ...casella(i), da: i, a: i, passo: 0 };
}
var vicini = (i) => delta.map((d) => i + d);
var Labirinto = class {
  libere = /* @__PURE__ */ new Set();
  gemme = /* @__PURE__ */ new Set();
  cariche = /* @__PURE__ */ new Set();
  io = pedina(71);
  guardie = [pedina(12), pedina(130)];
  direzione = 0;
  richiesta = 0;
  constructor(random) {
    const pila = [12];
    this.libere.add(12);
    while (pila.length) {
      const i = pila[pila.length - 1];
      const scelte = delta.map((d) => i + 2 * d).filter(
        (q2) => q2 > 10 && q2 < 132 && q2 % 11 > 0 && q2 % 11 < 10 && Math.abs(q2 % 11 - i % 11) <= 2 && !this.libere.has(q2)
      );
      if (!scelte.length) {
        pila.pop();
        continue;
      }
      const q = scelte[Math.floor(random() * scelte.length)];
      this.libere.add((i + q) / 2);
      this.libere.add(q);
      pila.push(q);
    }
    for (let i = 12; i <= 130; i++) {
      const x = i % 11, y = Math.floor(i / 11);
      if (x > 0 && x < 10 && (x + y) % 2 && random() < 0.45) this.libere.add(i);
    }
    this.libere.add(71);
    this.gemme = new Set(this.libere);
    this.gemme.delete(71);
    this.cariche = /* @__PURE__ */ new Set([20, 122]);
  }
  muovi(p, durata4, scegli) {
    if (p.passo === 0) {
      const a2 = scegli(p.a);
      p.da = p.a;
      p.a = a2;
    }
    if (p.da === p.a) return;
    const a = casella(p.da), b2 = casella(p.a);
    const t = ++p.passo / durata4;
    p.x = a.x + (b2.x - a.x) * t;
    p.y = a.y + (b2.y - a.y) * t;
    if (t >= 1) p.passo = 0;
  }
  passo(m, azione2) {
    if (azione2 < 4) this.richiesta = delta[azione2];
    this.muovi(this.io, 9, (i) => {
      if (this.libere.has(i + this.richiesta)) this.direzione = this.richiesta;
      return this.libere.has(i + this.direzione) ? i + this.direzione : i;
    });
    m.x = this.io.x;
    if (!this.io.passo && this.gemme.delete(this.io.a)) {
      m.punti += 40;
      if (this.cariche.delete(this.io.a)) {
        m.spinta = 342;
        m.evento("premio", this.io);
      } else m.evento("colpo", this.io);
    }
    if (m.t < 100) return;
    const distanza = /* @__PURE__ */ new Map([[this.io.a, 0]]);
    if (this.guardie.some((g) => !g.passo)) {
      for (const [i, d] of distanza)
        for (const v of vicini(i))
          if (this.libere.has(v) && !distanza.has(v)) distanza.set(v, d + 1);
    }
    for (const [n, g] of this.guardie.entries()) {
      this.muovi(g, Math.max(11, 17 + n * 2 - m.livello), (i) => {
        const strade = vicini(i).filter((q) => this.libere.has(q));
        if (strade.length > 1 && strade.includes(g.da)) strade.splice(strade.indexOf(g.da), 1);
        if (n) strade.reverse();
        return strade.sort(
          (a, b2) => (m.spinta ? -1 : 1) * (distanza.get(a) - distanza.get(b2))
        )[0];
      });
      if (Math.hypot(g.x - this.io.x, g.y - this.io.y) < 18) {
        if (m.spinta) {
          Object.assign(g, pedina(this.io.y > 230 ? 12 : 130));
          m.punti += 260;
          m.evento("urto", this.io);
        } else {
          m.perdita();
          this.io = pedina(71);
          this.guardie = [pedina(12), pedina(130)];
          this.richiesta = this.direzione = 0;
          break;
        }
      }
    }
  }
};
var Pista = class {
  constructor(corsa, fase) {
    this.corsa = corsa;
    this.fase = fase;
  }
  distanza = 0;
  traffico = [];
  prossima = 0;
  accelerazione = 0;
  salto = 0;
  curva(z) {
    const angolo = this.fase + this.distanza / 570;
    return this.corsa ? Math.sin(angolo + z * 2.7) * 88 * z : 0;
  }
  proietta(x, z) {
    const s = 1 / (1 + 5 * z);
    return { x: 180 + this.curva(z) + x * s, y: 84 + 318 * s, s };
  }
  passo(m, byte, random) {
    const bersaglio = (byte / 255 - 0.5) * 270;
    if (this.corsa) {
      const vento = Math.cos(this.fase + this.distanza / 570) * 1.24;
      this.accelerazione = (this.accelerazione + (bersaglio - (m.x - 180)) * 0.065) * 0.72;
      m.x = Math.max(
        42,
        Math.min(318, m.x + Math.max(-7, Math.min(7, this.accelerazione)) - vento)
      );
    } else {
      const meta = byte === 255 ? m.x : 180 + Math.max(-1, Math.min(1, Math.round(bersaglio / 90))) * 90;
      m.x += Math.max(-10, Math.min(10, meta - m.x));
      if (byte === 255 && !this.salto) this.salto = 43;
      else if (this.salto) this.salto--;
    }
    const passo3 = (this.corsa ? 2.45 : 2) + m.t / 4500;
    this.distanza += passo3;
    m.livello = 1 + Math.floor(this.distanza / 2900);
    if (!(m.t % 12)) m.punti += 5;
    if (this.distanza >= this.prossima) {
      const corsia = Math.floor(random() * 3) - 1;
      const bonus = m.t > 100 && random() < 0.11;
      for (let i = -1; i <= 1; i++) {
        if (i !== corsia && random() < 0.33) continue;
        this.traffico.push({
          x: i * 90,
          z: 1,
          tipo: i === corsia ? bonus ? "scudo" : "cristallo" : this.corsa ? "auto" : "ostacolo",
          superata: false
        });
      }
      this.prossima = this.distanza + Math.max(125, 200 - 10 * m.livello);
    }
    for (const a of this.traffico) {
      a.z -= passo3 / 286;
      if (a.z <= 0.013 && !a.superata) {
        a.superata = true;
        const vicino = Math.abs(a.x - (m.x - 180)) < (this.corsa ? 44 : 38);
        if (a.tipo === "auto" || a.tipo === "ostacolo") {
          if (vicino && !(this.salto > 5 && this.salto < 38)) {
            m.perdita();
            m.combo = 0;
          } else if (this.corsa || vicino) {
            m.punti += 35;
            m.evento("parata", m, 0);
          }
        } else if (vicino) {
          m.combo = Math.min(8, m.combo + 1);
          m.punti += 50 * m.combo;
          if (a.tipo === "scudo") m.scudo = 1;
          m.evento("premio", m, 2);
        } else m.combo = 0;
      }
    }
    while (this.traffico.length && this.traffico[0].z < -0.054) this.traffico.shift();
  }
};

// src/features/arcade/motore.ts
var titoli = {
  orbita: "Pixel Invasion",
  prisma: "Neon Breaker",
  maze: "Zeta Maze",
  rush: "Zeta Rush",
  racer: "Retro Racer"
};
var valido = (g) => typeof g === "string" && Object.hasOwn(titoli, g);
var larghezza = 360;
var limite = 90 * 60;
var secondo = 60;
var stringi = (n, s, d) => Math.min(d, Math.max(s, n));
var sfera = (x, y, dx, dy) => ({ x, y, dx, dy });
var Partita = class {
  lab;
  pista;
  gioco;
  t = 0;
  punti = 0;
  vite = 3;
  livello = 0;
  x = 180;
  scudo = 0;
  spinta = 0;
  combo = 0;
  fine = false;
  riserva = 0;
  nord = 0;
  eventi = [];
  premi = [];
  muri = [];
  navi = [];
  nemici = [];
  colpi = [];
  palla = sfera(180, 405, 2.4, -3.6);
  stato;
  avvio = 0;
  conteggio = 0;
  contatto = 0;
  constructor(g, seme) {
    this.gioco = g;
    this.stato = seme >>> 0;
    this.ondata();
  }
  random() {
    this.stato = Math.imul(this.stato, 1664525) + 1013904223 >>> 0;
    return this.stato / 4294967296;
  }
  evento(tipo, p, c = 1) {
    this.eventi.push({ tipo, x: p.x, y: p.y, c });
  }
  ottieni(p) {
    this.evento("urto", p, p.tinta);
    this.punti += this.gioco === "orbita" ? 75 : 40;
    p.energia--;
    if (p.energia) return;
    this.combo = this.t - this.contatto < 135 ? Math.min(8, this.combo + 1) : 1;
    this.contatto = this.t;
    this.punti += 45 * this.combo;
    if (++this.conteggio % 5 === 0)
      this.premi.push({ x: p.x, y: p.y, id: this.random() < 0.45 ? "scudo" : "spinta" });
  }
  get raggio() {
    return this.gioco === "orbita" ? 14 : this.spinta ? 55 : 36;
  }
  get y() {
    return this.lab ? this.lab.io.y : this.pista ? 402 : this.gioco === "orbita" ? 407 : 424;
  }
  servi() {
    const dx = (this.random() > 0.5 ? 1 : -1) * (1.36 + 1.24 * this.random());
    this.palla = sfera(this.x, 414, dx, -3.96 - Math.min(this.livello * 0.13, 0.68));
    this.avvio = this.t + 52;
  }
  ondata() {
    this.livello++;
    this.evento("livello", { x: 180, y: 200 });
    if (this.gioco === "maze") {
      this.lab = new Labirinto(() => this.random());
      return;
    }
    if (this.gioco === "rush" || this.gioco === "racer") {
      this.pista = new Pista(this.gioco === "racer", this.random() * 6.28);
      return;
    }
    if (this.gioco === "orbita") {
      this.riserva = 10 + Math.min(this.livello * 3, 24);
      this.nord = this.t + 20;
      return;
    }
    const etages = Math.min(5 + this.livello, 9);
    const colore2 = Math.floor(this.random() * 4);
    for (let i = 0; i < etages; i++)
      for (let j = 0; j < 8; j++) {
        const d = Math.min(j, 7 - j);
        if (this.livello % 3 === 1 && i === etages - 1 && d < 2 || this.livello % 3 === 2 && ((d + i) % 5 === 0 || i > 4 && d > 2) || this.livello % 3 === 0 && (i + d) % 4 === 1)
          continue;
        this.muri.push({
          x: 33 + 42 * j,
          y: 57 + 22 * i,
          tinta: (i + colore2 + Math.floor(d / 2)) % 4,
          energia: i === 0 || i === 2 && d % 2 === 1 && this.livello > 1 ? 2 : 1
        });
      }
    this.servi();
  }
  perdita() {
    this.combo = 0;
    if (this.scudo > 0) {
      this.scudo = 0;
      this.evento("parata", this);
      this.punti += 75;
    } else {
      this.vite--;
      this.evento("perdita", this, 3);
      this.spinta = 0;
    }
    if (this.gioco === "prisma") this.servi();
    else this.avvio = this.t + 88;
  }
  orbita() {
    if (this.t >= this.nord && this.riserva > 0) {
      const elite = this.riserva % 6 === 0;
      const a = 53 + this.random() * 254;
      this.navi.push({
        x: a,
        y: -15,
        a,
        v: 34 + this.random() * 25,
        u: this.random() * 6.28,
        elite,
        energia: elite ? 3 : 1,
        tinta: elite ? 3 : this.riserva % 3
      });
      this.nord = this.t + Math.max(16, 43 - this.livello * 4) + Math.floor(10 * this.random());
      this.riserva--;
    }
    if (this.t % 10 === 0) {
      this.colpi.push(sfera(this.x, 385, 0, -8));
      if (this.spinta)
        for (const d of [-1, 1]) this.colpi.push(sfera(this.x + 9 * d, 397, 0.73 * d, -7.42));
      this.evento("colpo", this);
    }
    for (const n of this.navi) {
      n.y += 0.86 + 0.122 * Math.min(6, this.livello) + (n.elite ? -0.23 : 0.12);
      n.x = stringi(n.a + n.v * Math.sin(n.y * 0.019 + n.u), 18, 342);
      if (n.y > 15 && n.y < 326 && (this.t + Math.floor(n.u * 60)) % (n.elite ? 77 : 134) === 0) {
        const vx = stringi((this.x - n.x) * 6e-3, -1.34, 1.34);
        this.nemici.push(sfera(n.x, n.y + 12, vx, 2.37 + 0.21 * this.livello));
      }
      for (const q of this.colpi) {
        if (!n.energia) break;
        if (Math.abs(q.x - n.x) < (n.elite ? 21 : 15) && Math.abs(q.y - n.y) < (n.elite ? 18 : 13)) {
          this.ottieni(n);
          q.y = -200;
        }
      }
      if (n.energia > 0 && Math.abs(n.y - this.y) < 22 && Math.abs(n.x - this.x) < 22 && this.t >= this.avvio) {
        this.perdita();
        n.energia = 0;
      }
    }
    for (const q of this.colpi) {
      q.x += q.dx;
      q.y += q.dy;
    }
    for (const n of this.nemici) {
      n.x += n.dx;
      n.y += n.dy;
      if (Math.hypot(n.x - this.x, n.y - this.y) < 13 && this.t >= this.avvio) {
        this.perdita();
        n.y = 580;
      }
    }
    this.colpi = this.colpi.filter((q) => q.y >= -20);
    this.nemici = this.nemici.filter((q) => q.y < 480);
    this.navi = this.navi.filter((q) => q.y < 473 && q.energia > 0);
    if (!this.riserva && !this.navi.length) {
      this.punti += 500;
      this.nemici = [];
      this.ondata();
    }
  }
  prisma() {
    const p = this.palla;
    if (this.t < this.avvio) {
      p.x = this.x;
      return;
    }
    for (let i = 0; i < 2; i++) {
      const px = p.x, py = p.y;
      p.x += p.dx * 0.5;
      p.y += p.dy * 0.5;
      if (p.x < 12 || p.x > 348) {
        p.dx *= -1;
        p.x = stringi(p.x, 12, 348);
      }
      if (p.y < 15) {
        p.dy = Math.abs(p.dy);
        p.y = 15;
      }
      if (p.dy > 0 && py <= this.y - 11 && p.y >= this.y - 11 && Math.abs(p.x - this.x) <= this.raggio + 4) {
        const deviazione = stringi((p.x - this.x) / this.raggio, -1, 1);
        const speed = Math.min(7.23, Math.hypot(p.dx, p.dy) + 0.087);
        const a = deviazione * 1.126;
        p.dx = speed * Math.sin(a);
        p.dy = -speed * Math.cos(a);
        p.y = this.y - 11;
        this.evento("parata", p, 0);
      } else if (p.y > 461) {
        this.perdita();
        break;
      }
      for (const m of this.muri) {
        if (Math.abs(p.x - m.x) > 24.5 || Math.abs(p.y - m.y) > 14) continue;
        if (Math.abs(px - m.x) > 24.5) {
          p.dx *= -1;
          p.x = px;
        } else {
          p.dy *= -1;
          p.y = py;
        }
        this.ottieni(m);
        if (!m.energia) this.muri = this.muri.filter((a) => a.energia > 0);
        break;
      }
      if (!this.muri.length) {
        this.punti += 1e3;
        this.ondata();
        break;
      }
    }
  }
  passo(mira) {
    if (this.fine) return;
    this.t++;
    this.eventi.length = 0;
    if (!this.pista && this.t - this.contatto >= 135) this.combo = 0;
    this.spinta = Math.max(0, this.spinta - 1);
    if (this.lab || this.pista) {
      if (this.lab) {
        this.lab.passo(this, mira);
        if (!this.lab.gemme.size) {
          this.punti += 1100;
          this.ondata();
        }
      } else this.pista.passo(this, mira, () => this.random());
      this.fine = this.t >= limite || this.vite <= 0;
      return;
    }
    const r2 = this.raggio + 7;
    const dove = stringi(mira * larghezza / 255, r2, larghezza - r2);
    this.x += stringi(dove - this.x, -8.5, 8.5);
    if (this.gioco === "prisma") this.prisma();
    else this.orbita();
    for (const p of this.premi) {
      p.y += 1.88;
      if (Math.abs(p.y - this.y) < 12 && Math.abs(p.x - this.x) <= this.raggio + 7) {
        if (p.id === "scudo") this.scudo = 1;
        else this.spinta = 550;
        this.punti += 175;
        this.evento("premio", p, 0);
        p.y = 590;
      }
    }
    this.premi = this.premi.filter((q) => q.y < 480);
    this.fine = this.t >= limite || this.vite <= 0;
  }
  get protetto() {
    return this.gioco === "orbita" && this.t < this.avvio;
  }
  get pronto() {
    return this.gioco === "prisma" && this.t < this.avvio;
  }
};
function verifica(g, seme, dati2) {
  if (!valido(g) || !Number.isSafeInteger(seme) || !(dati2 instanceof Uint8Array) || !dati2.length || dati2.length > limite)
    return;
  const p = new Partita(g, seme);
  for (const x of dati2) {
    if (p.fine) return;
    p.passo(x);
  }
  return p.fine ? p.punti : void 0;
}

// servizi/plaza/arcade.ts
var finestra = 12 * 6e4;
function salaGiochi(io, db, chiave, tempo = Date.now, abilitato) {
  const n = io.of("/arcade"), firma = firmaArcade(chiave);
  db.exec(
    "CREATE TABLE IF NOT EXISTS record_arcade(utente TEXT NOT NULL,gioco TEXT NOT NULL,nome TEXT NOT NULL,punti INTEGER NOT NULL,PRIMARY KEY(utente,gioco))"
  );
  const elimina = db.prepare("DELETE FROM record_arcade WHERE utente=? AND gioco=?");
  const aggiorna = db.prepare(
    "INSERT INTO record_arcade VALUES (?,?,?,?) ON CONFLICT(utente,gioco) DO UPDATE SET nome=excluded.nome,punti=max(punti,excluded.punti)"
  );
  const leggi = db.prepare(
    "SELECT nome,punti FROM record_arcade WHERE utente=? AND gioco=? AND NOT EXISTS(SELECT 1 FROM blocco WHERE (io=? AND altro=?) OR (io=? AND altro=?))"
  );
  const pass = ingressi(db), partite = /* @__PURE__ */ new Map();
  const richieste = /* @__PURE__ */ new Map();
  function elenco(t, g) {
    const out = [];
    for (const k of /* @__PURE__ */ new Set([t.id, ...t.amici])) {
      const r2 = leggi.get(k, g, k, t.id, t.id, k);
      if (r2) out.push({ nome: String(r2.nome), io: k === t.id, punti: Number(r2.punti) });
    }
    return out.sort((a, b2) => b2.punti - a.punti || a.nome.localeCompare(b2.nome));
  }
  function azione2(t, c) {
    if (!c || !valido(c.gioco)) return { ok: false };
    const ora = tempo(), g = c.gioco;
    const recente = (richieste.get(t.id) ?? []).filter((ts) => ts > ora - 15e3);
    if (recente.length >= 18) return { ok: false };
    richieste.set(t.id, [...recente, ora]);
    switch (c.tipo) {
      case "via": {
        if (abilitato && !abilitato(t.id, g, c.sala === "suite")) return { ok: false };
        const seme = randomInt3(0, 2 ** 32), id2 = randomUUID3();
        partite.set(t.id, { gioco: g, seme, id: id2, da: ora });
        return { ok: true, seme, id: id2, elenco: elenco(t, g) };
      }
      case "ritira": {
        elimina.run(t.id, g);
        if (partite.get(t.id)?.gioco === g) partite.delete(t.id);
        return { ok: true, elenco: elenco(t, g) };
      }
      case "classifica":
        return { ok: true, elenco: elenco(t, g) };
      case "fine": {
        const a = partite.get(t.id);
        if (!a || a.gioco !== g || a.id !== c.id || ora - a.da > finestra || !(c.traccia instanceof Uint8Array) || c.traccia.length > limite || c.traccia.length * 1e3 / secondo > ora - a.da + 140)
          return { ok: false };
        partite.delete(t.id);
        const punti = verifica(g, a.seme, c.traccia);
        if (punti === void 0) return { ok: false };
        aggiorna.run(t.id, g, t.nome, punti);
        return { ok: true, punti, elenco: elenco(t, g) };
      }
      default:
        return { ok: false };
    }
  }
  n.use(async (socket, prosegui) => {
    try {
      const t = await firma.leggi(socket.handshake.auth?.ticket);
      if (socket.conn.readyState !== "open") throw Error();
      if (!pass.accetta(t)) throw Error("Permesso non valido.");
      socket.data.t = t;
      prosegui();
    } catch {
      prosegui(new Error("Accesso non disponibile."));
    }
  });
  n.on("connection", (s) => {
    const scade = setTimeout(() => s.disconnect(true), 9e3);
    s.once("disconnect", () => clearTimeout(scade));
    s.once("cabinet", (c, done) => {
      if (typeof done !== "function") {
        s.disconnect(true);
        return;
      }
      try {
        done(azione2(s.data.t, c));
      } catch {
        done({ ok: false });
      }
    });
  });
  const manutenzione = setInterval(() => {
    const ora = tempo();
    for (const [k, v] of partite) if (ora - v.da > finestra) partite.delete(k);
    for (const [k, v] of richieste) if (ora - v[v.length - 1] > 15e3) richieste.delete(k);
  }, 3e4);
  return () => clearInterval(manutenzione);
}

// src/features/residence/protocollo.ts
var accessi = ["proprietario", "invitati", "amici", "gruppo"];
var canali = ["nexus", "prestige", "dark", "street", "champ", "chill"];
var balli = ["onda", "passo", "disco"];
function posaCasa(v) {
  if (!v || typeof v !== "object") return;
  const { x, y, z, wing, ...mov } = v;
  if (wing !== "prestige" || ![x, y, z].every(Number.isFinite) || Math.abs(y - quota(x, z)) > 0.18)
    return;
  if (!interno(x, z, 0) && !(x >= 11.2 && x <= 27.74 && (Math.abs(z) <= 1.18 || x > 15.16 && Math.abs(z) <= 6.1)))
    return;
  const pulita = posizione({ ...mov, wing: "plaza", x: 0, y: 0, z: 0 });
  if (!pulita) return;
  return {
    ...pulita,
    wing: "prestige",
    x: Math.round(1e3 * x) / 1e3,
    y: Math.round(1e3 * y) / 1e3,
    z: Math.round(1e3 * z) / 1e3
  };
}

// src/features/residence/sport.ts
var settori = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
function settore(x, y) {
  const r2 = Math.hypot(x, y);
  const angolo = Math.atan2(x, -y);
  const n = settori[(Math.floor(angolo * 10 / Math.PI + 0.5) + 20) % 20];
  if (r2 > 1) return { n: 0, punti: 0, m: 0 };
  if (r2 <= 6.35 / 170) return { n: 25, punti: 50, m: 2 };
  if (r2 <= 15.9 / 170) return { n: 25, punti: 25, m: 1 };
  const m = r2 >= 162 / 170 ? 2 : r2 >= 99 / 170 && r2 <= 107 / 170 ? 3 : 1;
  return { n, punti: m * n, m };
}
var r = 0.028575;
var sx = 1.27;
var sz = 0.635;
var buche = [-sx, 0, sx].flatMap((x) => [-sz, sz].map((z) => ({ x, z })));
var b = (x, z) => ({ x, z, vx: 0, vz: 0, fuori: false });
function triangolo() {
  return [
    b(-0.63, 0),
    b(0.48, 0),
    b(0.53, -0.029),
    b(0.53, 0.029),
    b(0.58, -0.058),
    b(0.58, 0),
    b(0.58, 0.058),
    b(0.63, 0.029)
  ];
}
function sfida(tipo, obiettivo, difficolta = "Standard") {
  return {
    tipo,
    turno: 0,
    punti: [obiettivo ?? 0, obiettivo ?? 0],
    ...obiettivo ? { obiettivo, difficolta } : {},
    n: 0,
    biglie: tipo === "biliardo" ? triangolo() : [],
    dardi: [],
    esito: ""
  };
}
var dt = 1 / 240;
var durataFrame = 1e3 / 60;
function passo2(biglie, buchette) {
  let moto = false;
  for (let i = 0; i < biglie.length; i++) {
    const p = biglie[i];
    if (p.fuori) continue;
    p.x += dt * p.vx;
    p.z += dt * p.vz;
    if (buche.some((t) => (t.x - p.x) ** 2 + (t.z - p.z) ** 2 < (t.x === 0 ? 0.077 : 0.086) ** 2)) {
      p.fuori = true;
      p.vx = p.vz = 0;
      buchette.push(i);
      continue;
    }
    for (const asse of ["x", "z"]) {
      const max = (asse === "x" ? sx : sz) - r;
      const v = asse === "x" ? "vx" : "vz";
      if (Math.abs(p[asse]) > max) {
        const s = Math.sign(p[asse]);
        p[asse] = s * max;
        if (p[v] * s > 0) p[v] *= -(0.88 - Math.min(0.09, Math.abs(p[v]) * 0.024));
      }
    }
    const speed = Math.hypot(p.vx, p.vz);
    const k = speed > 0 ? Math.max(0, 1 - (0.37 + 0.26 * speed) * dt / speed) : 0;
    p.vx *= k;
    p.vz *= k;
    if (k > 0) moto = true;
  }
  for (const [i, p] of biglie.entries()) {
    if (p.fuori) continue;
    for (let j = i + 1; j < biglie.length; j++) {
      const q = biglie[j];
      if (q.fuori) continue;
      const x = q.x - p.x, z = q.z - p.z;
      if (x * x + z * z >= 4 * r * r) continue;
      const d = Math.hypot(x, z) || 1e-8, nx = x / d, nz = z / d;
      const c = (2 * r - d) * 0.501;
      p.x -= nx * c;
      p.z -= nz * c;
      q.x += nx * c;
      q.z += nz * c;
      const scambio = ((p.vx - q.vx) * nx + (p.vz - q.vz) * nz) * 0.978;
      if (scambio > 0) {
        p.vx -= nx * scambio;
        p.vz -= nz * scambio;
        q.vx += nx * scambio;
        q.vz += nz * scambio;
      }
    }
  }
  return moto;
}
function riposiziona(biglie) {
  for (let x = -0.635; x < 0.6; x += r * 2.15) {
    const nuova = b(x, 0);
    if (biglie.slice(1).every((p) => p.fuori || Math.hypot(p.x - x, p.z) > 0.058)) {
      biglie[0] = nuova;
      return;
    }
  }
}
function colpo(gioco, t, frame) {
  if (!t || gioco.vittoria !== void 0 || t.tipo !== gioco.tipo || !Number.isFinite(t.forza) || t.forza < 0.04 || t.forza > 1)
    return;
  const g = structuredClone(gioco), a = g.turno, b2 = a === 1 ? 0 : 1;
  g.n++;
  if (t.tipo === "freccette") {
    if (!Number.isFinite(t.x) || !Number.isFinite(t.y) || Math.max(Math.abs(t.x), Math.abs(t.y)) > 1.3)
      return;
    const x = t.x, y = t.y + (0.68 - t.forza) * 0.53;
    const { punti, m, n } = settore(x, y);
    if (g.n % 3 === 1) g.dardi = [];
    g.dardi.push({ x, y, punti });
    if (g.n % 3 === 1) g.prima = g.punti[a];
    g.punti[a] += g.obiettivo ? -punti : punti;
    g.esito = punti === 50 ? "Centro · 50" : m > 1 ? (m === 3 ? "Triplo " : "Doppio ") + n + " · " + punti : punti ? punti === 1 ? "1 punto" : String(punti) + " punti" : "Fuori";
    if (g.n % 3 === 0) g.turno = b2;
    if (g.obiettivo) {
      if (g.punti[a] === 0) g.vittoria = a;
      if (g.punti[a] < 0) {
        g.esito = "Sballato · turno annullato";
        g.punti[a] = g.prima;
        g.turno = b2;
        g.n += (3 - g.n % 3) % 3;
      }
    } else if (g.n === 30)
      g.vittoria = g.punti[0] === g.punti[1] ? 2 : g.punti[0] > g.punti[1] ? 0 : 1;
  } else {
    if (!Number.isFinite(t.angolo) || Math.abs(t.angolo) > Math.PI + 1e-4) return;
    const p = g.biglie[0], entrate = [];
    const velocita = 0.14 + t.forza * 4.25;
    p.vx = Math.cos(t.angolo) * velocita;
    p.vz = Math.sin(t.angolo) * velocita;
    for (let k = 0; k < 2400; k++) {
      const moto = passo2(g.biglie, entrate);
      if (frame && (k % 4 === 0 || !moto)) frame(g.biglie.map((p2) => ({ ...p2 })));
      if (!moto) break;
    }
    const punti = entrate.filter((i) => i > 0).length;
    if (p.fuori) {
      riposiziona(g.biglie);
      g.turno = b2;
      g.punti[b2] += punti;
      g.esito = punti ? "Bianca in buca · " + punti + " all’avversario" : "Bianca in buca · Cambio turno";
    } else {
      g.punti[a] += punti;
      g.esito = punti ? "In buca · +" + punti : "Cambio turno";
      if (!punti) g.turno = b2;
    }
    if (Math.max(...g.punti) >= 4 || g.n === 60)
      g.vittoria = g.punti[0] === g.punti[1] ? 2 : g.punti[0] > g.punti[1] ? 0 : 1;
  }
  return g;
}

// servizi/plaza/case.ts
var NO = "Invito scaduto, annullato o non valido.";
var errore = (motivo) => ({ ok: false, motivo });
var maxPosti = 8;
var pausa = 45e3;
var durata3 = 12e4;
function casePrivate(io, db, segreto, ora = Date.now, impianti, notificaInvito) {
  const stanze = /* @__PURE__ */ new Map();
  const linea = io.of("/residenza");
  const verifica2 = firmaCasa(segreto), amico = firmaContatto(segreto);
  const pass = ingressi(db);
  const online = /* @__PURE__ */ new Map();
  db.exec(`CREATE TABLE IF NOT EXISTS attico (
    utente TEXT PRIMARY KEY, rev INTEGER NOT NULL, interno TEXT NOT NULL, modo TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS permesso_attico(utente TEXT NOT NULL,altro TEXT NOT NULL,nome TEXT NOT NULL, PRIMARY KEY(utente,altro));`);
  const casaDi = db.prepare("SELECT * FROM attico WHERE utente=?");
  const contattiDi = db.prepare("SELECT altro,nome FROM permesso_attico WHERE utente=?");
  const esclusi = db.prepare(
    "SELECT 1 FROM blocco WHERE (io=? AND altro=?) OR (io=? AND altro=?) LIMIT 1"
  );
  const salva = db.prepare("UPDATE attico SET interno=?,rev=rev+1 WHERE utente=? AND rev=?");
  const bloccato = (a, b2) => !!esclusi.get(a, b2, b2, a);
  function apri(utente2) {
    db.prepare("INSERT OR IGNORE INTO attico VALUES(?,0,?,'proprietario')").run(
      utente2,
      JSON.stringify(originale())
    );
    const record = casaDi.get(utente2);
    const oggetti = convalida(JSON.parse(String(record.interno)), dotazione2);
    if (!oggetti) throw Error("Salvataggio da controllare");
    const autorizzati = new Map(
      contattiDi.all(utente2).map((v) => [String(v.altro), String(v.nome)])
    );
    const modo = accessi.includes(record.modo) ? record.modo : "proprietario";
    const s = {
      proprietario: utente2,
      modo,
      oggetti,
      revisione: Number(record.rev),
      autorizzati,
      presenti: /* @__PURE__ */ new Map(),
      inviti: /* @__PURE__ */ new Map(),
      sfide: []
    };
    stanze.set(utente2, s);
    return s;
  }
  function permesso(s, t) {
    if (s.proprietario !== t.proprietario) return "nega";
    if (t.id === s.proprietario) return "entra";
    const host = s.presenti.get(s.proprietario);
    const adesso = ora();
    if (!host || !host.socket && host.fino <= adesso || s.modo === "proprietario" || [...s.presenti.keys()].some((id2) => bloccato(id2, t.id)))
      return "nega";
    if (s.modo === "amici" && !s.autorizzati.has(t.id)) return "nega";
    if (s.modo === "gruppo" && (!t.gruppo || t.gruppo !== host.persona.gruppo)) return "nega";
    const esiste = s.presenti.get(t.id);
    if (esiste) {
      if (!t.invito || t.invito !== esiste.persona.invito || !esiste.socket && esiste.fino <= adesso)
        return "nega";
      return host.socket ? "entra" : "attendi";
    }
    const invito = s.inviti.get(t.invito ?? "");
    return host.socket && invito?.per === t.id && invito.scade > adesso && s.presenti.size < maxPosti ? "entra" : "nega";
  }
  const ingresso3 = (s, t) => permesso(s, t) === "entra";
  function comunica(s) {
    const elenco = [...s.presenti].map(([id2, p]) => ({
      id: id2,
      nome: p.persona.nome,
      online: !!p.socket,
      ballo: p.ballo
    }));
    for (const [id2, p] of s.presenti) {
      if (!p.socket) continue;
      const dati2 = {
        io: id2,
        proprietario: s.proprietario,
        modalita: s.modo,
        oggetti: s.oggetti,
        installati: impianti?.(s.proprietario),
        revisione: s.revisione,
        presenti: elenco,
        partite: s.sfide,
        radio: s.radio,
        ...id2 === s.proprietario ? {
          accessi: [...s.autorizzati].map(([id3, nome]) => ({ id: id3, nome })),
          inviti: [...s.inviti.values()].map((i) => i.per)
        } : {}
      };
      p.socket.emit("interno", dati2);
    }
  }
  function via(s, id2, motivo) {
    const p = s.presenti.get(id2);
    if (!p) return;
    s.presenti.delete(id2);
    if (online.get(id2) === s) online.delete(id2);
    s.sfide = s.sfide.filter((m) => !m.giocatori.includes(id2));
    if (p.socket) {
      p.socket.emit("fine", motivo);
      p.socket.disconnect(false);
    }
    if (id2 === s.proprietario) {
      stanze.delete(id2);
      for (const altro of [...s.presenti.keys()]) via(s, altro, "L’host ha chiuso la visita.");
      s.inviti.clear();
    }
  }
  function ritira(s, id2) {
    for (const [codice2, i] of s.inviti) if (i.per === id2) s.inviti.delete(codice2);
  }
  const annulla = (s, id2) => {
    ritira(s, id2);
    via(s, id2, "La visita è terminata.");
  };
  function revoca(s) {
    for (const [id2, p] of s.presenti)
      if (!ingresso3(s, p.persona)) via(s, id2, "I permessi sono cambiati.");
  }
  linea.use(async (socket, next) => {
    try {
      const t = await verifica2.leggi(socket.handshake.auth?.ticket);
      if (socket.conn.readyState !== "open") throw Error();
      const s = stanze.get(t.proprietario);
      const accesso = t.id === t.proprietario ? "entra" : s && permesso(s, t);
      if (!accesso || accesso === "nega" || !pass.accetta(t)) throw Error();
      if (accesso === "attendi") {
        next(Object.assign(Error(NO), { data: { attesa: "host" } }));
        return;
      }
      socket.data.t = t;
      next();
    } catch {
      next(Error(NO));
    }
  });
  async function gestisci(s, p, socket, c) {
    const id2 = p.persona.id;
    const host = id2 === s.proprietario;
    if (!c || typeof c !== "object" || s.presenti.get(id2)?.socket !== socket) return errore(NO);
    if (c.azione === "lascia") {
      via(s, id2, "Visita conclusa.");
      return { ok: true };
    }
    if (!s.presenti.get(s.proprietario)?.socket) return errore("L’host si sta riconnettendo.");
    if (impianti) {
      const k = c.azione === "apri" ? c.tipo : c.azione === "radio" ? "radio" : c.azione === "ballo" && c.ballo ? "ballo" : null;
      if (k && !impianti(s.proprietario)[k])
        return errore("Postazione non installata in questa casa.");
    }
    if (c.azione === "ballo") {
      if (c.ballo !== void 0) {
        if (!balli.includes(c.ballo) || !p.ultima || p.ultima.walk > 0.08 || p.ultima.seat > 0.02 || Math.abs(p.ultima.x - 17.06) > 2.57 || Math.abs(p.ultima.z - 12.74) > 2.57)
          return errore("Raggiungi la pista.");
      }
      p.ballo = c.ballo;
      return { ok: true };
    }
    if (c.azione === "apri" || c.azione === "partecipa" || c.azione === "termina" || c.azione === "tira") {
      const oraT = ora();
      const occupato2 = s.sfide.some((m2) => m2.giocatori.includes(id2));
      if (c.azione === "apri") {
        if (!["biliardo", "freccette"].includes(c.tipo) || s.sfide.some((m2) => m2.gioco.tipo === c.tipo) || occupato2)
          return errore("Postazione occupata.");
        if (c.tipo === "freccette" && (c.obiettivo !== void 0 && c.obiettivo !== 301 && c.obiettivo !== 501 || c.difficolta !== void 0 && !["Facile", "Standard", "Esperto"].includes(c.difficolta)))
          return errore(NO);
        s.sfide.push({
          id: crypto.randomUUID(),
          giocatori: [id2],
          gioco: c.tipo === "biliardo" ? sfida(c.tipo) : sfida(c.tipo, c.obiettivo ?? 301, c.difficolta),
          quando: oraT
        });
        return { ok: true };
      }
      const m = s.sfide.find((m2) => m2.id === c.partita);
      if (!m) return errore("Sfida conclusa.");
      if (c.azione === "termina" && (host || m.giocatori.includes(id2))) {
        s.sfide = s.sfide.filter((f) => f !== m);
        return { ok: true };
      }
      if (c.azione === "partecipa" && !occupato2 && m.giocatori.length === 1) {
        m.giocatori.push(id2);
        m.quando = oraT;
        return { ok: true };
      }
      if (c.azione !== "tira" || m.giocatori.length !== 2 || !m.giocatori.every((id3) => s.presenti.get(id3)?.socket) || m.giocatori[m.gioco.turno] !== id2 || m.gioco.n !== c.n || oraT < m.quando)
        return errore("Attendi il turno.");
      let fotogrammi = 0;
      const dopo = colpo(
        m.gioco,
        c.tiro,
        m.gioco.tipo === "biliardo" ? () => {
          fotogrammi++;
        } : void 0
      );
      if (!dopo) return errore("Tiro non valido.");
      const t = c.tiro;
      const tiro = t.tipo === "biliardo" ? { tipo: t.tipo, angolo: t.angolo, forza: t.forza } : { tipo: t.tipo, x: t.x, y: t.y, forza: t.forza };
      for (const altro of s.presenti.values())
        altro.socket?.emit("colpo", { id: m.id, n: c.n, tiro, prima: m.gioco });
      m.gioco = dopo;
      m.quando = oraT + Math.max(500, Math.round(fotogrammi * 1e3 / 60));
      return { ok: true };
    }
    if (!host) return errore("Solo il proprietario può farlo.");
    switch (c.azione) {
      case "chiudi": {
        for (const altro of [...s.presenti.keys()]) if (altro !== id2) annulla(s, altro);
        s.inviti.clear();
        s.sfide = [];
        s.radio = void 0;
        db.prepare("UPDATE attico SET modo='proprietario' WHERE utente=?").run(id2);
        s.modo = "proprietario";
        return { ok: true };
      }
      case "accesso": {
        if (!accessi.includes(c.modalita)) return errore(NO);
        if (c.modalita === "gruppo" && !p.persona.gruppo)
          return errore("Prima forma un gruppo in Plaza.");
        db.prepare("UPDATE attico SET modo=? WHERE utente=?").run(c.modalita, id2);
        s.modo = c.modalita;
        s.inviti.clear();
        revoca(s);
        return { ok: true };
      }
      case "allontana":
      case "ritira":
      case "revoca": {
        if (c.id === id2 || typeof c.id !== "string") return errore(NO);
        if (c.azione === "revoca") {
          db.prepare("DELETE FROM permesso_attico WHERE utente=? AND altro=?").run(id2, c.id);
          s.autorizzati.delete(c.id);
        }
        if (c.azione === "ritira") ritira(s, c.id);
        else annulla(s, c.id);
        return { ok: true };
      }
      case "autorizza":
      case "invita": {
        const t = await amico.leggi(c.prova);
        if (s.presenti.get(id2)?.socket !== socket || t.id !== id2) return errore(NO);
        if (!pass.accetta(t)) throw Error("Permesso non valido.");
        const { per, nome } = t.contatto;
        if (bloccato(per, id2)) return errore("Contatto non disponibile.");
        if (c.azione === "autorizza") {
          if (s.autorizzati.size >= 64) return errore("Elenco completo.");
          db.prepare("INSERT OR REPLACE INTO permesso_attico VALUES(?,?,?)").run(id2, per, nome);
          s.autorizzati.set(per, nome);
          return { ok: true };
        }
        if (s.modo === "proprietario" || s.modo === "amici" && !s.autorizzati.has(per))
          return errore("Controlla i permessi della visita.");
        if (s.presenti.has(per) || s.presenti.size >= maxPosti || s.inviti.size >= 16)
          return errore("Nessun posto disponibile.");
        ritira(s, per);
        const codice2 = crypto.randomUUID();
        s.inviti.set(codice2, { per, scade: ora() + durata3 });
        notificaInvito?.(per);
        return { ok: true, codice: codice2 };
      }
      case "salva": {
        if (c.revisione !== s.revisione) return errore("La casa è cambiata. Riapri l’editor.");
        const oggetti = convalida(c.casa, dotazione2);
        if (!oggetti) return errore("Posizione non disponibile. Lascia libero il passaggio.");
        if ([...s.presenti.values()].some(
          (q) => q.ultima && (q.ultima.seat > 0 || !aCasa(oggetti, q.ultima) || occupato(oggetti, q.ultima.x, q.ultima.z))
        ))
          return errore("Qualcuno è seduto o occupa lo spazio.");
        if (salva.run(JSON.stringify(oggetti), id2, s.revisione).changes !== 1)
          return errore("Salvataggio da aggiornare.");
        s.oggetti = oggetti;
        s.revisione++;
        return { ok: true, revisione: s.revisione };
      }
      case "radio": {
        if (!c.canale) {
          s.radio = void 0;
          return { ok: true };
        }
        if (!canali.includes(c.canale) || typeof c.pausa !== "boolean")
          return errore("Stazione non disponibile.");
        s.radio = {
          canale: c.canale,
          pausa: c.pausa,
          passo: c.canale === s.radio?.canale ? s.radio.passo + Number(c.avanti === true) : 0
        };
        return { ok: true };
      }
      default:
        return errore(NO);
    }
  }
  linea.on("connection", (socket) => {
    const t = socket.data.t;
    let s;
    try {
      let esiste = stanze.get(t.proprietario);
      const host = esiste?.presenti.get(t.proprietario);
      if (esiste && host && !host.socket && host.fino <= ora()) {
        via(esiste, t.proprietario, "Visita terminata.");
        esiste = void 0;
      }
      if (!esiste && t.id !== t.proprietario) throw Error();
      s = esiste ?? apri(t.proprietario);
      if (!ingresso3(s, t)) throw Error();
    } catch {
      socket.emit("fine", NO);
      socket.disconnect(false);
      return;
    }
    const precedente = online.get(t.id);
    if (precedente && precedente !== s) {
      via(precedente, t.id, "Sei entrato in un’altra casa.");
      comunica(precedente);
    }
    const prima = s.presenti.get(t.id);
    const p = {
      persona: t,
      socket,
      fino: Infinity,
      visita: verificaContinua(
        socket,
        async (ticket, codice2) => {
          const prova = await firmaCasa(segreto, codice2).leggi(ticket);
          if (s.presenti.get(t.id) !== p || !p.visita.valida() || prova.id !== t.id || prova.proprietario !== t.proprietario || prova.invito !== t.invito || p.ultima && !prova.modelli.includes(p.ultima.pilot) || !ingresso3(s, prova) || !pass.accetta(prova))
            return false;
          t.modelli = prova.modelli;
          const diverso = t.gruppo !== prova.gruppo;
          const nome = t.nome !== prova.nome;
          t.gruppo = prova.gruppo;
          t.nome = prova.nome;
          if (diverso && t.id === s.proprietario) revoca(s);
          if (nome || diverso) comunica(s);
          return true;
        },
        ora
      ),
      attesa: /* @__PURE__ */ new Map()
    };
    const svuota = () => {
      if (s.presenti.get(t.id) !== p || !socket.connected) return;
      for (const [id2, { mittente, marca, distacco }] of p.attesa) {
        if (!socket.conn.transport.writable) break;
        p.attesa.delete(id2);
        if (s.presenti.get(id2) !== mittente || !mittente.socket || !mittente.ultima) continue;
        if (marca === void 0) socket.volatile.emit("persona", id2, mittente.ultima);
        else socket.volatile.emit("persona", id2, mittente.ultima, marca, distacco);
      }
    };
    p.svuota = svuota;
    socket.conn.transport.on("ready", svuota);
    s.presenti.set(t.id, p);
    online.set(t.id, s);
    prima?.socket?.disconnect(false);
    if (t.id === s.proprietario) revoca(s);
    if (t.invito) s.inviti.delete(t.invito);
    comunica(s);
    for (const [id2, q] of s.presenti)
      if (q.ultima && q.socket && id2 !== t.id) socket.emit("persona", id2, q.ultima);
    let richieste = 0, inizio = ora(), frame = -Infinity, comandi = 0, inCorso = false;
    socket.use((_, next) => {
      const o = ora();
      if (o - inizio >= 1e3) {
        inizio = o;
        richieste = comandi = 0;
      }
      if (!p.visita.valida() || ++richieste > 32) {
        socket.disconnect(false);
        return;
      }
      next();
    });
    const filtra = limiteGesti();
    const tempoPosa = flusso();
    let percorso = controlloCasa(() => s.oggetti, impianti?.(s.proprietario));
    socket.on("muovi", (v, relativo) => {
      if (s.presenti.get(t.id) !== p || !s.presenti.get(s.proprietario)?.socket) return;
      const adesso = ora();
      const corpo = posaCasa(v);
      if (v !== null && (!corpo || !t.modelli.includes(corpo.pilot))) return;
      const marca = corpo ? tempoPosa(adesso, relativo) : void 0;
      if (corpo && marca === void 0) return;
      const tratta = corpo && percorso(corpo, adesso);
      if (corpo && !tratta) return;
      if (!corpo) percorso = controlloCasa(() => s.oggetti, impianti?.(s.proprietario));
      if (p.ballo && (!corpo || corpo.walk > 0.08 || corpo.seat > 0.02 || Math.abs(corpo.x - 17.06) > 2.57 || Math.abs(corpo.z - 12.74) > 2.57)) {
        p.ballo = void 0;
        comunica(s);
      }
      if (!corpo && !p.ultima) return;
      if (corpo) {
        filtra(corpo, adesso);
        if (adesso - frame < 1350 && quiete(p.ultima, corpo)) return;
      }
      frame = adesso;
      p.ultima = corpo;
      for (const q of s.presenti.values()) {
        if (q === p || !q.socket) continue;
        if (!corpo) {
          q.attesa.delete(t.id);
          q.socket.emit("persona", t.id, null);
          continue;
        }
        const attuale2 = q.attesa.get(t.id);
        q.attesa.set(t.id, {
          mittente: p,
          marca: relativo === void 0 ? void 0 : marca,
          distacco: tratta === "salto" || !!attuale2?.distacco
        });
        q.svuota?.();
      }
    });
    socket.on("azione", async (c, rispondi) => {
      if (typeof rispondi !== "function") return;
      if (++comandi > 12 || inCorso) return rispondi(errore("Attendi la risposta."));
      inCorso = true;
      try {
        const r2 = await gestisci(s, p, socket, c);
        rispondi(r2);
        if (r2.ok) comunica(s);
      } catch {
        rispondi(errore("Richiesta non valida o scaduta."));
      } finally {
        inCorso = false;
      }
    });
    socket.once("disconnect", () => {
      socket.conn.transport.off("ready", svuota);
      p.attesa.clear();
      p.svuota = void 0;
      for (const q of s.presenti.values())
        if (q.attesa.get(t.id)?.mittente === p) q.attesa.delete(t.id);
      if (s.presenti.get(t.id) !== p) return;
      p.socket = void 0;
      p.fino = ora() + pausa;
      p.ballo = void 0;
      comunica(s);
    });
  });
  const manutenzione = () => {
    const adesso = ora();
    for (const s of stanze.values()) {
      let mutata = false;
      for (const [id2, i] of s.inviti)
        if (i.scade <= adesso) {
          mutata = true;
          s.inviti.delete(id2);
        }
      for (const [id2, p] of s.presenti) {
        if (p.socket && !p.visita.verifica()) {
          p.socket.emit("rinnovo");
          p.socket.disconnect(false);
        } else if (!p.socket && adesso >= p.fino) {
          via(s, id2, "Visita terminata.");
          mutata = true;
        }
      }
      if (mutata) comunica(s);
    }
  };
  const timer = setInterval(manutenzione, 3e3);
  return {
    // La bacheca inoltra solo la disponibilità. Il codice resta tra i due
    // servizi e viene verificato di nuovo all'ingresso e al rientro.
    invitiPer(id2) {
      const lista = [];
      for (const [da, s] of stanze)
        if (s.presenti.get(da)?.socket && !bloccato(id2, da)) {
          for (const i of s.inviti.values())
            if (i.per === id2 && i.scade > ora()) lista.push({ da, scade: i.scade });
        }
      return lista;
    },
    passaggio(id2, da) {
      const s = stanze.get(da);
      if (!s || !s.presenti.get(da)?.socket || bloccato(id2, da)) return;
      const prima = s.presenti.get(id2);
      if (prima && (prima.socket || prima.fino > ora())) return prima.persona.invito;
      for (const [codice2, i] of s.inviti) if (i.per === id2 && i.scade > ora()) return codice2;
    },
    separa(a, b2) {
      for (const [id2, s] of stanze) {
        if (id2 === a) ritira(s, b2);
        if (id2 === b2) ritira(s, a);
        if (s.presenti.has(a) && s.presenti.has(b2)) {
          annulla(s, b2 === id2 ? a : b2);
          comunica(s);
        }
      }
    },
    congeda(id2) {
      const s = online.get(id2);
      if (s) {
        via(s, id2, "Accesso terminato.");
        if (s.presenti.size) comunica(s);
      }
    },
    occupata: (u) => !!stanze.get(u)?.presenti.size,
    host: (u) => {
      const s = online.get(u);
      return s?.presenti.get(u)?.socket && s.presenti.get(s.proprietario)?.socket ? s.proprietario : u;
    },
    chiudi: () => clearInterval(timer),
    manutenzione,
    numero: () => stanze.size
  };
}

// servizi/plaza/archivio.ts
import { DatabaseSync } from "node:sqlite";
import { createHmac } from "node:crypto";
import { resolve } from "node:path";
import { closeSync, constants, fstatSync, openSync, lstatSync } from "node:fs";
var formato = 1348096055;
var noti = /* @__PURE__ */ new Set([
  "pass_consumato",
  "equipaggiato",
  "album_personale",
  "blocco",
  "segnalazione",
  "permesso_attico",
  "attico",
  "record_arcade",
  "richiesta_supporto",
  "prova_vault",
  "registro_vault"
]);
function delNodo(s) {
  return s.isFile() && s.nlink === 1 && (process.platform === "win32" || (s.mode & 63) === 0 && s.uid === process.getuid?.());
}
function stessoFile(percorso, prima) {
  const adesso = lstatSync(percorso);
  return delNodo(adesso) && adesso.dev === prima.dev && adesso.ino === prima.ino;
}
function privato(file, crea2) {
  const fd = openSync(
    file,
    constants.O_RDWR | (crea2 ? constants.O_CREAT : 0) | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0),
    384
  );
  try {
    const s = fstatSync(fd);
    if (!delNodo(s)) throw Error("Il volume del Plaza richiede un file privato del servizio.");
    if (!crea2 && s.size === 0) throw Error("Volume del Plaza vuoto.");
    return s;
  } finally {
    closeSync(fd);
  }
}
function esclusiva(file) {
  const lato2 = file + ".nodo.sqlite";
  const identita = privato(lato2, true);
  const nodo = new DatabaseSync(lato2);
  try {
    nodo.exec("BEGIN EXCLUSIVE");
    if (nodo.prepare("PRAGMA application_id").get()?.application_id || nodo.prepare("SELECT 1 FROM sqlite_schema LIMIT 1").get())
      throw Error();
    return { close: () => nodo.close(), presente: () => stessoFile(lato2, identita) };
  } catch {
    nodo.close();
    throw Error("Nodo Plaza già attivo o volume non disponibile.");
  }
}
function archivioPlaza(indirizzo, chiave, ripresa = false) {
  const memoria = indirizzo === ":memory:";
  if (memoria && ripresa) throw Error("La ripresa richiede un volume persistente.");
  const file = memoria ? indirizzo : resolve(indirizzo);
  const nodo = memoria ? void 0 : esclusiva(file);
  let corrente;
  try {
    const posizione3 = memoria ? void 0 : privato(file, !ripresa);
    const nuovo = !posizione3 || posizione3.size === 0;
    const db = corrente = new DatabaseSync(file);
    db.exec(
      "PRAGMA trusted_schema=OFF; PRAGMA synchronous=FULL; PRAGMA secure_delete=ON; PRAGMA busy_timeout=350"
    );
    if (db.prepare("PRAGMA quick_check").get()?.quick_check !== "ok")
      throw Error("Controllo del volume Plaza non riuscito.");
    db.exec("BEGIN IMMEDIATE");
    const id2 = db.prepare("PRAGMA application_id").get()?.application_id;
    const versione2 = db.prepare("PRAGMA user_version").get()?.user_version;
    const impronta = createHmac("sha256", chiave).update("pz7/volume/presenza/1").digest("hex");
    const nomi2 = db.prepare("SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%'").all().map((r2) => String(r2.name));
    if (id2 === formato && versione2 === 1) {
      if (!nomi2.includes("blocco") || !nomi2.includes("segnalazione") || !nomi2.includes("nodo_pz7"))
        throw Error("Archivio del Plaza incompleto.");
      if (db.prepare("SELECT verifica FROM nodo_pz7 WHERE id=1").get()?.verifica !== impronta)
        throw Error("La configurazione del nodo non corrisponde al volume del Plaza.");
    } else {
      const legacy = nomi2.includes("blocco") && nomi2.includes("segnalazione") && nomi2.every((n) => noti.has(n));
      if (id2 || versione2 || !nuovo && !legacy || nuovo && nomi2.length)
        throw Error("Archivio incompatibile con il Plaza.");
      if (legacy) {
        db.prepare("SELECT io,altro,nome FROM blocco LIMIT 0").get();
        db.prepare("SELECT io,altro,area,motivo,data FROM segnalazione LIMIT 0").get();
      }
      db.exec(`PRAGMA application_id=${formato}; PRAGMA user_version=1;
      CREATE TABLE IF NOT EXISTS blocco (io TEXT, altro TEXT, nome TEXT, PRIMARY KEY(io,altro));
      CREATE TABLE IF NOT EXISTS segnalazione (io TEXT, altro TEXT, area TEXT, motivo TEXT, data INTEGER, UNIQUE(io,altro,data));
      CREATE TABLE nodo_pz7(id INTEGER PRIMARY KEY CHECK(id=1), verifica TEXT NOT NULL) STRICT;`);
      db.prepare("INSERT INTO nodo_pz7 VALUES(1,?)").run(impronta);
    }
    db.exec("COMMIT");
    const prova = db.prepare("SELECT 1 FROM nodo_pz7 WHERE id=1");
    let attivo = true;
    return {
      db,
      disponibile() {
        if (!attivo) return false;
        try {
          if (posizione3 && (!stessoFile(file, posizione3) || !nodo?.presente())) return false;
          return !!prova.get();
        } catch {
          return false;
        }
      },
      chiudi() {
        if (!attivo) return;
        attivo = false;
        try {
          db.close();
        } finally {
          nodo?.close();
        }
      }
    };
  } catch (e) {
    try {
      corrente?.close();
    } finally {
      nodo?.close();
    }
    throw e;
  }
}

// servizi/plaza/istanze.ts
import { Server } from "socket.io";
function istanze(server, {
  chiave,
  origini,
  limite: limite2,
  archivio,
  ripresa,
  residenze,
  arcade,
  supporto,
  album,
  vault,
  senzaFeed,
  comitive,
  conferma
}) {
  if (!Number.isInteger(limite2) || limite2 < 2 || limite2 > 24 || !origini.length || origini.some((o) => new URL(o).origin !== o || !/^https?:\/\//.test(o)))
    throw Error("Configurazione Plaza non valida");
  const { leggi } = firmaPlaza(chiave);
  const volume = archivioPlaza(archivio, chiave, ripresa);
  const { db } = volume;
  const chiusure = [];
  let io;
  let blocchi2, pass;
  let sportello;
  const dorsi = album ? mazzo(db) : void 0;
  const vesti = album ? guardaroba(db) : void 0;
  const visiera = album ? visiere(db) : void 0;
  const beni = album ? emporio(db) : void 0;
  const cassa = vault && beni ? contoL2(db) : void 0;
  const sportL2 = cassa ? mercato(
    db,
    cassa,
    conferma,
    senzaFeed ? { simulato: false, catalogo: async () => [], leggi: async () => [] } : void 0
  ) : void 0;
  const individuale = cassa ? singolo(db, cassa) : void 0;
  let casa;
  let pronto = true;
  const disponibile = () => pronto && volume.disponibile();
  try {
    pass = ingressi(db);
    blocchi2 = db.prepare("SELECT altro AS id,nome FROM blocco WHERE io=?");
    io = new Server(server, {
      ...comitive && { path: "/visita/presenza" },
      transports: ["websocket"],
      serveClient: false,
      maxHttpBufferSize: 8192,
      allowRequest: (req, done) => done(null, origini.includes(req.headers.origin ?? "") && disponibile())
    });
    chiusure.push(() => void io.close());
    if (sportL2) {
      if (!senzaFeed && process.env.RENDER_SERVICE_NAME === "pz7-sala-prova-709c")
        void sportL2.verifica().catch(() => console.warn("PZ7 catalogo non raggiungibile"));
      const verifica2 = setInterval(() => {
        if (disponibile())
          void sportL2.aggiorna().catch(() => console.warn("Sincronizzazione esiti in attesa"));
      }, 15e3);
      chiusure.push(() => {
        clearInterval(verifica2);
        sportL2.chiudi();
      });
    }
    if (cassa && individuale) {
      chiusure.push(tavoli(io, db, chiave, cassa, conferma));
      const chiudiMani = () => {
        if (disponibile() && individuale.manutenzione())
          void conferma?.().catch(() => console.warn("Replica del banco in attesa"));
      };
      chiudiMani();
      const timer = setInterval(chiudiMani, 3e4);
      chiusure.push(() => clearInterval(timer));
    }
    if (album) chiusure.push(albumPersonale(io, db, chiave));
    if (supporto) {
      sportello = archivioSupporto(db);
      chiusure.push(assistenza(io, db, chiave, sportello));
    }
    if (residenze) {
      casa = casePrivate(
        io,
        db,
        chiave,
        Date.now,
        comitive?.posti ?? beni?.posti,
        comitive ? (id2) => online.get(id2)?.socket.emit("r3-avviso") : void 0
      );
      chiusure.push(casa.chiudi);
    }
    if (arcade) {
      const consulta = comitive?.posti ?? beni?.posti;
      chiusure.push(
        salaGiochi(
          io,
          db,
          chiave,
          Date.now,
          consulta ? (id2, g, salotto) => salotto ? Object.hasOwn(consulta(id2), g) : !!consulta(casa?.host(id2) ?? id2)[g] : void 0
        )
      );
    }
  } catch (e) {
    for (const ferma of chiusure.reverse()) ferma();
    volume.chiudi();
    throw e;
  }
  chiusure.shift();
  const online = /* @__PURE__ */ new Map();
  const stanze = /* @__PURE__ */ new Map();
  const prenotati = /* @__PURE__ */ new WeakMap();
  const numeri = /* @__PURE__ */ new WeakMap();
  let prossimo2 = 0;
  function valida3(t) {
    if (!comitive) return t.cerchia ? null : [t.id];
    const persone = comitive.verifica(t);
    return persone?.includes(t.id) && persone.length <= limite2 ? persone : null;
  }
  const ritorni = /* @__PURE__ */ new Map();
  function sala2({ id: id2, area, gruppo, preferiti, cerchia }, esclusi, persone) {
    const prefisso = pianoPer(area).istanza + (cerchia === "amici" ? "/" + gruppo : "");
    const ora = Date.now();
    const elenco = stanze.get(prefisso) ?? /* @__PURE__ */ new Set();
    stanze.set(prefisso, elenco);
    const prima = ritorni.get(id2);
    ritorni.delete(id2);
    let libera, valore = -1;
    for (const sala3 of elenco) {
      if (sala3.size >= limite2) continue;
      if (comitive) {
        const posti = prenotati.get(sala3);
        const arrivi = new Set(persone);
        if (posti)
          for (const [chi, pren] of posti) {
            if (pren.fine <= ora) posti.delete(chi);
            else arrivi.add(chi);
          }
        for (const qui of sala3) arrivi.delete(qui.id);
        if (sala3.size + arrivi.size > limite2) continue;
      }
      let amici = 0, insieme = false;
      for (const p of sala3) {
        if (p.blocchi.has(id2) || esclusi.has(p.id)) continue;
        if (p.gruppo === gruppo) insieme = true;
        if (preferiti?.includes(p.id)) amici++;
      }
      const rientro = prima?.stanza === sala3 && prima.fine > Date.now();
      const atteso = prenotati.get(sala3)?.get(id2)?.gruppo === gruppo;
      const peso = (atteso ? 200 : 0) + (insieme ? 100 : 0) + (rientro ? 40 : 0) + amici;
      if (peso > valore) {
        libera = sala3;
        valore = peso;
      }
    }
    if (!libera) {
      libera = /* @__PURE__ */ new Set();
      elenco.add(libera);
      if (comitive) numeri.set(libera, ++prossimo2);
    }
    if (comitive) {
      const posti = prenotati.get(libera) ?? /* @__PURE__ */ new Map();
      posti.delete(id2);
      for (const chi of persone) {
        if (chi !== id2 && online.get(chi)?.stanza !== libera)
          posti.set(chi, { gruppo, fine: ora + 2e4 });
      }
      prenotati.set(libera, posti);
    }
    return { stanza: libera, insieme: prefisso };
  }
  function visibili(a, b2) {
    return a !== b2 && a.stanza === b2.stanza && !a.blocchi.has(b2.id) && !b2.blocchi.has(a.id);
  }
  function invia(b2, id2, corpo, marca, distacco) {
    if (marca === void 0) b2.socket.volatile.emit("posa", id2, corpo);
    else if (distacco) b2.socket.volatile.emit("posa", id2, corpo, marca, true);
    else b2.socket.volatile.emit("posa", id2, corpo, marca);
  }
  function svuota(b2) {
    for (const [a, coda] of b2.invii) {
      if (!b2.socket.conn.transport.writable) break;
      b2.invii.delete(a);
      if (!a.socket.connected || !visibili(a, b2)) continue;
      const v = coda.shift();
      if (coda.length) b2.invii.set(a, coda);
      invia(b2, a.id, v.corpo, v.marca, v.distacco);
    }
  }
  function comunica(a, b2) {
    if (!a.corpo) return;
    if (!b2.invii.size && b2.socket.conn.transport.writable) {
      invia(b2, a.id, a.corpo, a.marca, a.distacco);
      return;
    }
    const coda = b2.invii.get(a) ?? [];
    if (a.distacco) coda.length = 0;
    if (coda.length >= 3 && coda.shift()?.distacco) coda[0].distacco = true;
    coda.push({ corpo: a.corpo, marca: a.marca, distacco: a.distacco });
    b2.invii.set(a, coda);
    if (b2.socket.conn.transport.writable) svuota(b2);
  }
  function mostra(a, b2) {
    if (!visibili(a, b2)) return;
    b2.socket.emit("presente", { id: a.id, nome: a.nome, username: a.username });
    if (a.corpo) comunica(a, b2);
  }
  io.use(async (socket, next) => {
    try {
      const t = await leggi(socket.handshake.auth?.ticket);
      if (socket.conn.readyState !== "open" || !disponibile()) throw Error();
      if (!valida3(t) || !pass.accetta(t)) throw Error("Permesso non valido.");
      socket.data.t = t;
      next();
    } catch {
      next(Error("Accesso Plaza scaduto o non valido"));
    }
  });
  io.on("connection", (socket) => {
    const t = socket.data.t;
    const persone = valida3(t);
    if (!persone) return socket.disconnect(true);
    online.get(t.id)?.socket.disconnect(true);
    const elenco = blocchi2.all(t.id);
    const esclusi = new Set(elenco.map((r2) => String(r2.id)));
    const { stanza, insieme } = sala2(t, esclusi, persone);
    const occupati = new Set(Array.from(stanza, (p) => p.varco));
    let varco = 0;
    while (occupati.has(varco)) varco++;
    delete t.preferiti;
    const me = {
      ...t,
      visita: verificaContinua(socket, async (ticket, codice2) => {
        const prova = await firmaPlaza(chiave, codice2).leggi(ticket);
        if (online.get(me.id) !== me || !me.visita.valida() || !disponibile() || prova.id !== me.id || prova.area !== me.area || prova.gruppo !== me.gruppo || prova.cerchia !== me.cerchia || !valida3(prova) || me.corpo && !prova.modelli.includes(me.corpo.pilot) || !pass.accetta(prova))
          return false;
        me.modelli = prova.modelli;
        if (me.nome !== prova.nome || me.username !== prova.username) {
          me.nome = prova.nome;
          me.username = prova.username;
          for (const p of me.stanza)
            if (p !== me && visibili(me, p))
              p.socket.emit("presente", { id: me.id, nome: me.nome, username: me.username });
        }
        return true;
      }),
      socket,
      insieme,
      stanza,
      varco,
      invii: /* @__PURE__ */ new Map(),
      ultima: Date.now(),
      blocchi: esclusi
    };
    online.set(t.id, me);
    const pronto2 = () => svuota(me);
    socket.conn.transport.on("ready", pronto2);
    socket.emit("ingresso", elenco, {
      supporto: !!sportello,
      varco,
      ...comitive && { sala: numeri.get(stanza), limite: limite2 }
    });
    for (const p of me.stanza) {
      mostra(p, me);
      mostra(me, p);
    }
    me.stanza.add(me);
    let ultimo = -Infinity, gestione = 0, ultimoReport = 0, inizio = Date.now(), volume2 = 0;
    socket.use((_, next) => {
      const adesso = Date.now();
      if (adesso - inizio > 1e3) {
        inizio = adesso;
        volume2 = 0;
      }
      if (!me.visita.valida() || ++volume2 > 32) {
        socket.disconnect(true);
        return;
      }
      next();
    });
    const filtra = limiteGesti();
    const tempoPosa = flusso();
    const percorso = controlloPercorso();
    socket.on("posa", (dato, relativo) => {
      const ora = Date.now();
      const corpo = posizione(dato);
      if (!corpo || corpo.wing !== me.area || !me.modelli.includes(corpo.pilot)) return;
      const adesso = performance.now();
      const marca = tempoPosa(adesso, relativo);
      if (marca === void 0) return;
      const tratto = percorso(corpo, adesso);
      if (!tratto) return;
      filtra(corpo, ora);
      me.ultima = ora;
      if (ora - ultimo < 1350 && quiete(me.corpo, corpo)) return;
      ultimo = ora;
      me.corpo = corpo;
      me.distacco = tratto === "salto";
      me.marca = relativo === void 0 ? void 0 : marca;
      for (const p of me.stanza) if (visibili(me, p)) comunica(me, p);
    });
    socket.on("segnala", (motivo, id2, risposta) => {
      if (typeof risposta !== "function") return;
      if (!sportello || !disponibile()) return risposta({ ok: false, motivo: "servizio" });
      const p = online.get(id2);
      if (online.get(me.id) !== me || !socket.connected || !p?.socket.connected || !visibili(p, me) || !motivoPlaza(motivo))
        return risposta({ ok: false, motivo: "dati" });
      try {
        risposta(sportello.dallaPlaza(me.id, p.id, me.area, motivo));
      } catch {
        risposta({ ok: false, motivo: "servizio" });
      }
    });
    socket.on("gestisci", (azione2, id2, risposta) => {
      if (typeof risposta !== "function") return;
      const p = online.get(id2), ora = Date.now();
      if (ora - gestione < 500 || id2 === me.id) return risposta(false);
      gestione = ora;
      try {
        if (azione2 === "sblocca" && me.blocchi.has(id2)) {
          db.prepare("DELETE FROM blocco WHERE io=? AND altro=?").run(me.id, id2);
          me.blocchi.delete(id2);
          if (p) {
            mostra(p, me);
            mostra(me, p);
          }
        } else if (!p || !visibili(p, me)) return risposta(false);
        else if (azione2 === "blocca") {
          db.prepare("INSERT OR IGNORE INTO blocco VALUES(?,?,?)").run(me.id, p.id, p.nome);
          me.blocchi.add(id2);
          me.invii.delete(p);
          p.invii.delete(me);
          p.socket.emit("uscita", me.id);
          socket.emit("uscita", p.id);
          if (comitive) {
            casa?.separa(me.id, p.id);
            comitive.blocco(me.id, p.id);
          }
        } else if (motivoPlaza(azione2) && ora - ultimoReport > 3e4) {
          db.prepare("INSERT OR IGNORE INTO segnalazione VALUES(?,?,?,?,?)").run(
            me.id,
            p.id,
            me.area,
            azione2,
            Math.floor(ora / 864e5)
          );
          ultimoReport = ora;
        } else return risposta(false);
        risposta(true);
      } catch {
        risposta(false);
      }
    });
    socket.once("disconnect", (motivo) => {
      socket.conn.transport.off("ready", pronto2);
      me.invii.clear();
      me.stanza.delete(me);
      for (const p of me.stanza) p.invii.delete(me);
      for (const p of me.stanza) if (visibili(p, me)) p.socket.emit("uscita", me.id);
      if (!me.stanza.size) {
        const elenco2 = stanze.get(me.insieme);
        elenco2?.delete(me.stanza);
        if (!elenco2?.size) stanze.delete(me.insieme);
      }
      if (online.get(me.id) === me) {
        online.delete(me.id);
        if (me.stanza.size && (comitive || motivo === "transport close" || motivo === "transport error" || motivo === "ping timeout")) {
          ritorni.set(me.id, { stanza: me.stanza, fine: Date.now() + 3e4 });
        }
      }
    });
  });
  const manutenzione = setInterval(() => {
    const ora = Date.now();
    try {
      pass.pulisci();
    } catch {
    }
    for (const [id2, r2] of ritorni) if (r2.fine <= ora || !r2.stanza.size) ritorni.delete(id2);
    for (const p of online.values())
      if (ora - p.ultima > 45e3 || !p.visita.verifica()) p.socket.disconnect(true);
  }, 5e3);
  let fermata;
  async function chiudi2() {
    pronto = false;
    clearInterval(manutenzione);
    try {
      for (const ferma of chiusure.reverse()) ferma();
      await io.close();
    } finally {
      volume.chiudi();
    }
  }
  return Object.assign(() => fermata ??= chiudi2(), {
    pronto: disponibile,
    collaudo: comitive ? {
      invitiPer: (id2) => casa?.invitiPer(id2) ?? [],
      passaggio: (id2, da) => casa?.passaggio(id2, da),
      avvisa(id2) {
        online.get(id2)?.socket.emit("r3-avviso");
      },
      rientra(id2) {
        for (const copie of stanze.values())
          for (const copia of copie) prenotati.get(copia)?.delete(id2);
        const s = online.get(id2)?.socket;
        if (!s) return;
        s.emit("r3-cambio");
        s.disconnect(true);
      },
      revoca(id2) {
        casa?.congeda(id2);
        online.get(id2)?.socket.disconnect(true);
        for (const nome of ["/residenza", "/arcade"])
          for (const s of io.of(nome).sockets.values())
            if (s.data.t?.id === id2 || s.data.id === id2) s.disconnect(true);
      },
      blocco(a, b2) {
        return !!db.prepare("SELECT 1 FROM blocco WHERE (io=? AND altro=?) OR (io=? AND altro=?)").get(a, b2, b2, a);
      },
      stato(id2) {
        const s = online.get(id2);
        return s && { area: s.area, accesso: s.cerchia, sala: numeri.get(s.stanza) };
      },
      carico() {
        return {
          persone: online.size,
          connessioni: io.engine.clientsCount,
          sale: [...stanze.values()].flatMap((s) => Array.from(s, (c) => c.size))
        };
      }
    } : void 0,
    individuale,
    cassa,
    sportL2,
    vesti,
    dorsi,
    visiera,
    interno(u) {
      const row = db.prepare("SELECT interno,rev FROM attico WHERE utente=?").get(u);
      return row ? { oggetti: JSON.parse(String(row.interno)), revisione: Number(row.rev) } : {};
    },
    negozio: beni ? (u, d) => beni.esegui(u, d, () => !!casa?.occupata(u)) : void 0
  });
}

// servizi/plaza/comitive-r3.ts
import { randomBytes, randomUUID as randomUUID4 } from "node:crypto";
import { existsSync } from "node:fs";
import { createServer } from "node:http";
var rinnova = () => randomBytes(32).toString("hex");
var persona = (r2) => ({ id: r2.id, nome: r2.nome });
function retePrivata({ db, archivio, origine, cerca, nome, ora = Date.now }) {
  const canale = createServer();
  db.exec(`
    CREATE TABLE IF NOT EXISTS r3_firma(uno INTEGER PRIMARY KEY CHECK(uno=1),segreto TEXT NOT NULL) STRICT;
    CREATE TABLE IF NOT EXISTS r3_soci(utente TEXT PRIMARY KEY,id TEXT UNIQUE NOT NULL,capo TEXT NOT NULL,revisione TEXT NOT NULL,nome TEXT NOT NULL) STRICT;
    CREATE INDEX IF NOT EXISTS r3_compagni ON r3_soci(capo);
    CREATE TABLE IF NOT EXISTS r3_inviti(da TEXT NOT NULL,a TEXT NOT NULL,scade INTEGER NOT NULL,PRIMARY KEY(da,a)) STRICT;
    CREATE INDEX IF NOT EXISTS r3_ricevuti ON r3_inviti(a,scade);
  `);
  db.prepare("INSERT OR IGNORE INTO r3_firma VALUES(1,?)").run(randomBytes(48).toString("hex"));
  const chiave = String(db.prepare("SELECT segreto FROM r3_firma WHERE uno=1").get()?.segreto);
  const perId = db.prepare("SELECT * FROM r3_soci WHERE id=?"), perUtente = db.prepare("SELECT * FROM r3_soci WHERE utente=?");
  const soci = db.prepare("SELECT * FROM r3_soci WHERE capo=? ORDER BY rowid");
  const revisiona = db.prepare("UPDATE r3_soci SET revisione=? WHERE capo=?");
  const meno = db.prepare("UPDATE r3_soci SET capo=id, revisione=? WHERE id=?");
  const lista = (capo) => soci.all(capo);
  const leggi = (id2) => perId.get(id2);
  const shop = emporio(db);
  function attivo(id2) {
    const r2 = leggi(id2);
    return r2 && nome(r2.utente) ? r2 : void 0;
  }
  function registra(utente2, pulizia = true) {
    const n = nome(utente2);
    if (!n) throw Error();
    let r2 = perUtente.get(utente2);
    if (!r2) {
      const id2 = randomUUID4();
      db.prepare("INSERT INTO r3_soci VALUES(?,?,?,?,?)").run(utente2, id2, id2, rinnova(), n);
      r2 = leggi(id2);
    }
    if (!pulizia) return r2;
    const gruppo = lista(r2.capo);
    const scaduti = gruppo.filter((q) => q.id !== r2.id && !nome(q.utente));
    if (scaduti.length) {
      const capo = scaduti.find((q) => q.id === r2.capo);
      transazione(() => {
        if (capo) return uscita(capo);
        for (const q of scaduti) meno.run(rinnova(), q.id);
        revisiona.run(rinnova(), gruppo[0].capo);
        return gruppo.map((q) => q.id);
      });
      return leggi(r2.id);
    }
    return r2;
  }
  function uscita(r2) {
    const gruppo = lista(r2.capo);
    if (r2.id === r2.capo) {
      db.prepare("DELETE FROM r3_inviti WHERE da=?").run(r2.id);
      for (const q of gruppo) meno.run(rinnova(), q.id);
    } else {
      meno.run(rinnova(), r2.id);
      revisiona.run(rinnova(), r2.capo);
    }
    return gruppo.map((q) => q.id);
  }
  function transazione(op) {
    db.exec("BEGIN IMMEDIATE");
    let cambiati;
    try {
      cambiati = op();
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
    if (cambiati.length)
      setImmediate(() => {
        if (!chiuso) for (const id2 of cambiati) controllo.rientra(id2);
      });
  }
  let chiuso = false;
  const nodo = istanze(canale, {
    chiave,
    archivio,
    ripresa: archivio !== ":memory:" && existsSync(archivio),
    origini: [origine],
    limite: 12,
    residenze: true,
    supporto: true,
    arcade: true,
    comitive: {
      verifica(t) {
        const r2 = attivo(t.id);
        if (!t.cerchia || !r2 || r2.revisione !== t.gruppo) return null;
        return lista(r2.capo).filter((q) => nome(q.utente)).map((q) => q.id);
      },
      posti(id2) {
        const r2 = attivo(id2);
        return r2 ? shop.posti(r2.utente) : {};
      },
      blocco(a, b2) {
        transazione(() => {
          db.prepare("DELETE FROM r3_inviti WHERE (da=? AND a=?) OR (da=? AND a=?)").run(
            a,
            b2,
            b2,
            a
          );
          const x = leggi(a), y = leggi(b2);
          if (!x || !y || x.capo !== y.capo) return [];
          return uscita(x.capo === a ? y : x);
        });
      }
    }
  });
  const controllo = nodo.collaudo;
  const modelli = models.filter((id2) => !isSpecial(id2));
  function pulisci() {
    db.prepare("DELETE FROM r3_inviti WHERE scade<=?").run(ora());
  }
  function presente(r2) {
    return { ...persona(r2), ...controllo.stato(r2.id) };
  }
  function fascicolo(r2) {
    const sociAttivi = lista(r2.capo).filter((q) => nome(q.utente) && !controllo.blocco(r2.id, q.id));
    const mittenti = db.prepare("SELECT da,scade FROM r3_inviti WHERE a=? AND scade>?").all(r2.id, ora());
    const indirizzi = db.prepare("SELECT a,scade FROM r3_inviti WHERE da=? AND scade>?").all(r2.id, ora());
    const richiesta2 = (id2, scade) => {
      const p = attivo(id2);
      return p && !controllo.blocco(r2.id, id2) ? [{ ...persona(p), scade }] : [];
    };
    return {
      io: r2.id,
      capo: r2.capo,
      revisione: r2.revisione,
      membri: sociAttivi.map(presente),
      inviti: mittenti.flatMap((x) => richiesta2(String(x.da), Number(x.scade))),
      inviati: indirizzi.flatMap((x) => richiesta2(String(x.a), Number(x.scade))),
      visite: controllo.invitiPer(r2.id).flatMap((x) => richiesta2(x.da, x.scade))
    };
  }
  function comitiva(utente2, dato) {
    const r2 = registra(utente2);
    const cmd = dato;
    if (cmd?.tipo === "elenco") return fascicolo(r2);
    const avvisi = /* @__PURE__ */ new Set();
    transazione(() => {
      pulisci();
      const gruppo = lista(r2.capo);
      if (cmd.tipo === "lascia") return uscita(r2);
      if (cmd.tipo === "invita") {
        if (r2.id !== r2.capo || gruppo.length >= 8 || typeof cmd.alias !== "string" || !/^[A-F0-9]{12}$/.test(cmd.alias))
          throw Error();
        const q2 = registra(cerca(cmd.alias), false);
        if (q2.capo !== q2.id || q2.id === r2.id || lista(q2.capo).length !== 1 || gruppo.some((p) => controllo.blocco(q2.id, p.id)))
          throw Error();
        if (Number(
          db.prepare("SELECT count(*) n FROM r3_inviti WHERE da=? OR a=?").get(r2.id, q2.id)?.n
        ) >= 16)
          throw Error();
        db.prepare("INSERT OR IGNORE INTO r3_inviti VALUES(?,?,?)").run(r2.id, q2.id, ora() + 12e4);
        avvisi.add(q2.id);
        return [];
      }
      if (!("persona" in cmd) || typeof cmd.persona !== "string" || cmd.persona === r2.id)
        throw Error();
      const q = leggi(cmd.persona);
      if (!q) throw Error();
      if (cmd.tipo === "rimuovi") {
        if (r2.id !== r2.capo || q.capo !== r2.id) throw Error();
        return uscita(q);
      }
      if (cmd.tipo === "ritira" || cmd.tipo === "rifiuta") {
        const [da, a] = cmd.tipo === "ritira" ? [r2.id, q.id] : [q.id, r2.id];
        db.prepare("DELETE FROM r3_inviti WHERE da=? AND a=?").run(da, a);
        avvisi.add(q.id);
        return [];
      }
      if (cmd.tipo === "accetta") {
        const membri = lista(q.id);
        if (!attivo(q.id) || q.capo !== q.id || r2.capo !== r2.id || gruppo.length !== 1 || membri.length >= 8 || membri.some((m) => controllo.blocco(r2.id, m.id)) || !db.prepare("SELECT 1 FROM r3_inviti WHERE da=? AND a=? AND scade>?").get(q.id, r2.id, ora()))
          throw Error();
        db.prepare("DELETE FROM r3_inviti WHERE da=? OR a=?").run(r2.id, r2.id);
        db.prepare("UPDATE r3_soci SET capo=? WHERE id=?").run(q.id, r2.id);
        revisiona.run(rinnova(), q.id);
        return [...membri, r2].map((x) => x.id);
      }
      throw Error();
    });
    for (const id2 of avvisi) controllo.avvisa(id2);
    return fascicolo(leggi(r2.id));
  }
  async function permesso(utente2, input) {
    if (!nodo.pronto() || !input || typeof input !== "object") throw Error();
    const d = input, r2 = registra(utente2);
    const me = { ...persona(r2), modelli };
    const conferma = codiceConferma(d.conferma);
    const amici = lista(r2.capo).filter(
      (p) => p.id !== r2.id && nome(p.utente) && !controllo.blocco(p.id, r2.id)
    );
    switch (d.tipo) {
      case "plaza": {
        const { area, cerchia } = d;
        if (!areaPubblica(area) || cerchia !== "visita" && cerchia !== "amici") throw Error();
        const ticket = await firmaPlaza(chiave, conferma).emetti({
          ...me,
          area,
          cerchia,
          gruppo: r2.revisione,
          preferiti: amici.map((x) => x.id)
        });
        return { ticket, contatti: Object.fromEntries(amici.map((x) => [x.id, x.id])) };
      }
      case "casa": {
        if (d.da === void 0 || d.da === r2.id)
          return {
            ticket: await firmaCasa(chiave, conferma).emetti({ ...me, proprietario: r2.id }),
            amici: amici.map((q) => ({ ...persona(q), alias: q.id }))
          };
        if (typeof d.da !== "string" || !attivo(d.da)) throw Error();
        const invito = controllo.passaggio(r2.id, d.da);
        if (!invito) throw Error();
        return {
          ticket: await firmaCasa(chiave, conferma).emetti({ ...me, proprietario: d.da, invito }),
          amici: []
        };
      }
      case "ospite": {
        const p = amici.find((a) => a.id === d.per);
        if (!p) throw Error();
        return {
          ticket: await firmaContatto(chiave).emetti({
            id: r2.id,
            contatto: { per: p.id, nome: p.nome }
          })
        };
      }
      case "arcade": {
        if (d.pagina !== 0) throw Error();
        return {
          ticket: await firmaArcade(chiave).emetti({
            ...persona(r2),
            amici: amici.map((q) => q.id)
          }),
          altra: false
        };
      }
      default:
        throw Error();
    }
  }
  return {
    canale,
    comitiva,
    permesso,
    pronto: nodo.pronto,
    carico: controllo.carico,
    scollega(utente2) {
      const r2 = perUtente.get(utente2);
      if (r2) {
        transazione(() => uscita(r2));
        controllo.revoca(r2.id);
      }
    },
    chiudi() {
      chiuso = true;
      return nodo();
    }
  };
}

// servizi/plaza/giochi-visita.ts
import { randomBytes as randomBytes2 } from "node:crypto";

// servizi/plaza/scheda-r3.ts
import { randomInt as randomInt4 } from "node:crypto";

// src/features/collaudo/scheda.ts
var settori2 = [250, 500, 100, 750, 300, 1e3, 150, 400];

// src/features/collaudo/camminoR9.ts
var M = 250;
var XP_AWARDS2 = {
  handPlayed: XP_AWARDS.handPlayed,
  breve: Math.round(0.1 * M),
  settimana: Math.round(0.2 * M),
  introduzione: Math.round(0.06 * M),
  pratica: Math.round(0.08 * M),
  scoperta: Math.round(0.14 * M),
  cityCompleted: Math.round(0.1 * M)
};
var JOURNEY_STOPS2 = JOURNEY_STOPS;
var tappe2 = JOURNEY_STOPS2;
var CITTÀ = tappe2.filter((t) => !t.offMap);
var MAX = tappe2[tappe2.length - 1].levelEnd;
var valido2 = (n) => Number.isInteger(n) && n >= 1 && n <= MAX;
function posizione2(livello, n = tappe2.length) {
  if (!Number.isSafeInteger(n) || n <= 0 || n > tappe2.length || !valido2(livello)) return null;
  const indice = tappe2.findIndex((t) => t.levelStart <= livello && livello <= t.levelEnd);
  if (indice < 0 || indice >= n) return null;
  return { indice, prossimo: indice + 1 < n ? tappe2[indice + 1].levelStart : null };
}
function stopForLevel(livello) {
  const pos = posizione2(livello);
  if (!pos) throw new RangeError("Nessuna tappa per il livello");
  return tappe2[pos.indice];
}
function nextStop(livello) {
  const richiesta2 = posizione2(livello)?.prossimo;
  return richiesta2 ? stopForLevel(richiesta2) : null;
}
var prime = [30, 50, 65, 75];
var costi = [0];
for (let l = 1; l < 60; l++)
  costi.push(costi[l - 1] + (prime[l - 1] ?? Math.min(114, 70 + 4 * (Math.floor(l / 5) - 1))));
function xpForLevel2(l) {
  if (!valido2(l) && l !== MAX + 1) throw new RangeError("Livello non valido");
  return Math.round((costi[Math.min(l, 60) - 1] + Math.max(0, l - 60) * 114) * M / 100);
}
function levelFromXp2(xp) {
  if (!Number.isSafeInteger(xp) || xp < 0) throw new RangeError("XP non validi");
  let a = 1, b2 = MAX;
  while (a < b2) {
    const m = Math.ceil((a + b2) / 2);
    if (xpForLevel2(m) > xp) b2 = m - 1;
    else a = m;
  }
  return a;
}
function levelProgress2(xp) {
  const level = levelFromXp2(xp);
  const base = xpForLevel2(level);
  const needed = xpForLevel2(level + 1) - base;
  const current = Math.min(needed, xp - base);
  return { level, current, needed, ratio: current / needed };
}
function raccordo(xp) {
  const vecchio = levelProgress(xp), nuovo = levelProgress2(xp);
  const l = Math.max(nuovo.level, Math.min(MAX, vecchio.level));
  const misura = xpForLevel2(l + 1) - xpForLevel2(l);
  const minimo = xpForLevel2(l) + Math.min(misura - 1, Math.round(vecchio.ratio * misura));
  return { versione: 11, storico: xp, livello: vecchio.level, credito: Math.max(0, minimo - xp) };
}
function attraversate(prima, dopo) {
  return tappe2.filter((t) => t.levelEnd < MAX && prima <= t.levelEnd && t.levelEnd < dopo);
}

// servizi/plaza/raccordo-r11.ts
function raccordoTappe(xp, cartolina) {
  const livello = levelFromXp2(xp);
  if (livello === 1 && !cartolina) return { origine: null, incremento: 0 };
  const indice = Math.min(CITTÀ.length, Math.floor(livello / 5));
  const meta = CITTÀ[indice] ?? JOURNEY_STOPS2[JOURNEY_STOPS2.length - 1];
  const base = xpForLevel2(Math.max(1, indice * 5));
  const nuovaBase = xpForLevel2(meta.levelStart);
  let richiesti = nuovaBase + (xp - base);
  if (meta.levelEnd < MAX) {
    const prima = xpForLevel2((indice + 1) * 5) - base;
    const dopo = xpForLevel2(meta.levelEnd + 1) - nuovaBase;
    richiesti = nuovaBase + Math.min(dopo - 1, Math.ceil((xp - base) * dopo / prima));
  }
  return { origine: meta.id, incremento: Math.max(0, richiesti - xp) };
}

// servizi/plaza/officina-r9.ts
var esercizi = [
  [
    "ordine",
    "Il turno dopo il flop",
    "Tre giocatori ancora in gioco. Chi parla per primo al flop? ",
    ["Il bottone", "Il primo attivo dopo il bottone", "Il primo dopo il grande buio"],
    1,
    "Dopo il flop si parte dal primo giocatore ancora nella mano alla sinistra del bottone."
  ],
  [
    "flop",
    "Tre carte scoperte",
    "È appena sceso il flop. Quante carte comuni mancano per completare il tavolo?",
    ["Due", "Tre", "Una"],
    0,
    "Restano il turn e il river, una carta per ciascuna strada."
  ],
  [
    "check",
    "Parola senza spesa",
    "Sei di turno. Nessuno ha puntato su questa strada. Come puoi lasciare la parola senza lasciare la mano?",
    ["Fold", "Call", "Check"],
    2,
    "Il check lascia la parola senza aggiungere fiches."
  ],
  [
    "gerarchia",
    "Punti a confronto",
    "Quale delle tre combinazioni prevale al confronto finale?",
    ["Tris", "Colore", "Scala"],
    1,
    "Il colore batte la scala e la scala batte il tris."
  ],
  [
    "omaha",
    "Due più tre",
    "In Omaha hai quattro carte tue e cinque comuni. Quante delle tue devi usare?",
    ["Due esatte", "Da zero a due", "Tre esatte"],
    0,
    "Contano due carte personali e tre comuni, sempre."
  ],
  [
    "pareggio",
    "Si divide?",
    "Sul tavolo A♠ K♠ Q♠ J♠ 10♠. In Hold’em siete in due, con assi contro re. Chi vince?",
    ["Gli assi", "I re", "Entrambi"],
    2,
    "Entrambi giocano la scala reale già sul tavolo."
  ],
  [
    "quinta",
    "Cinque su sette",
    "Tavolo K♦ K♠ 4♣ 4♥ 2♠. In mano A♣ 8♥ in Hold’em. Quale carta completa la tua doppia coppia?",
    ["8♥", "A♣", "2♠"],
    1,
    "Fra le carte rimaste l’asso è il kicker più alto."
  ],
  [
    "scala",
    "L’asso basso",
    "Quale serie di valori forma una scala valida?",
    ["A 2 3 4 5", "Q K A 2 3", "K A 2 3 4"],
    0,
    "L’asso può essere basso o alto, mai in mezzo."
  ],
  [
    "colore",
    "Un colore nascosto",
    "Tavolo 2♥ 5♥ 8♣ J♥ Q♠. Con quali carte hai già un colore in Hold’em?",
    ["A♥ K♦", "A♣ A♠", "10♥ 3♥"],
    2,
    "Tre cuori comuni e due in mano formano il colore."
  ],
  [
    "full",
    "Il full più forte",
    "Quale full vince?",
    ["7 7 7 A A", "8 8 8 2 2", "7 7 7 K K"],
    1,
    "Prima si confronta il valore del tris, poi quello della coppia."
  ],
  [
    "out",
    "Progetto a cuori",
    "Conosci cinque carte, quattro di cuori. Quanti cuori restano tra le carte ignote?",
    ["Nove", "Otto", "Tredici"],
    0,
    "In un mazzo di 52 carte ci sono 13 cuori. Ne rimangono 9."
  ],
  [
    "bui",
    "Testa a testa",
    "In un testa a testa standard chi mette il piccolo buio?",
    ["Chi ha più fiches", "Chi ha vinto prima", "Il bottone"],
    2,
    "In due il bottone mette il piccolo buio e parla per primo preflop."
  ],
  [
    "kicker",
    "Stesso tris",
    "Sul tavolo Q♣ Q♦ Q♠ 9♥ 2♥. In Hold’em chi prevale?",
    ["A♦ 8♣", "A♣ J♣", "K♣ J♦"],
    1,
    "Il tris è comune. L’asso e il fante sono i migliori due kicker."
  ],
  [
    "posizione",
    "Giro del bottone",
    "Al tavolo siete sempre negli stessi posti, tutti attivi. Dove va il bottone nella mano successiva?",
    ["Al vicino in senso orario", "Al vincitore", "Al vicino in senso antiorario"],
    0,
    "Il bottone avanza di un posto in senso orario."
  ],
  [
    "doppia",
    "Due coppie a confronto",
    "Quale mano prevale tra queste doppie coppie?",
    ["K K Q Q A", "A A 3 3 K", "A A 4 4 2"],
    2,
    "Conta la coppia più alta, poi la seconda e soltanto dopo il kicker."
  ],
  [
    "board",
    "Un solo picche",
    "In Omaha il tavolo mostra cinque picche e tu ne hai una sola. Puoi avere colore?",
    ["Sì, usi solo il tavolo", "No, ne servono due in mano", "Sì, quattro comuni e una tua"],
    1,
    "In Omaha usi esattamente due carte tue, quindi qui manca un picche."
  ]
];
var idPratica = (k) => "r9/pratica/" + k;
function verificaRisposta(id2, indice) {
  const prova = esercizi.find(([k]) => idPratica(k) === id2);
  if (!prova || !Number.isInteger(indice) || indice < 0 || indice >= prova[3].length)
    throw Error("Esercizio non valido");
  return prova[4] === indice;
}
function laboratorio(fatti) {
  return esercizi.map(([k, nome, testo, opzioni2, , spiegazione], i) => {
    const id2 = idPratica(k), fatto = fatti.has(id2);
    return {
      id: id2,
      nome,
      metrica: "pratica",
      azione: "pratica",
      scadenza: i < 3 ? "inizio" : "pratica",
      totale: 1,
      fatto: +fatto,
      riscosso: false,
      xp: i < 3 ? XP_AWARDS2.introduzione : XP_AWARDS2.pratica,
      prova: { testo, opzioni: opzioni2, spiegazione: fatto ? spiegazione : void 0 }
    };
  });
}

// servizi/plaza/scheda-r3.ts
var roma = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Rome" });
function calendario(ora) {
  const oggi = roma.format(ora);
  const giorno3 = Date.parse(oggi + "T00:00:00Z") / 864e5;
  return { oggi, giorno: giorno3, settimana: Math.floor((giorno3 + 3) / 7) };
}
var tappe3 = new Set(JOURNEY_STOPS2.map((t) => t.id));
var piani2 = /* @__PURE__ */ new Set(["plaza", "suite", "club", "future", "fashion", "prestige"]);
var finale = JOURNEY_STOPS2[JOURNEY_STOPS2.length - 1];
var mano = { tipo: "mano", nome: "Concludi una mano nella tappa corrente", metrica: "hands_played", vai: "journey" };
var sempre = [
  { tipo: "piano", nome: "Visita due piani della Zeta Plaza", metrica: "piano", vai: "plaza", totale: 2 },
  { tipo: "foto", nome: "Scatta in modalità Foto", metrica: "foto", vai: "journey/{tappa}/foto" }
];
var varie = [
  { tipo: "arena", nome: "Visita due arene diverse", metrica: "arrivo", vai: "viaggio", totale: 2, da: JOURNEY_STOPS2[1].levelStart },
  { tipo: "sorpresa", nome: "Trova un dettaglio nascosto", metrica: "sorpresa", vai: "journey/{tappa}/dettaglio" },
  { tipo: "replay", nome: "Guarda un replay Virtual fino alla fine", metrica: "replay", vai: "future/virtual" },
  { tipo: "vex", nome: "Ordina al bar di Vex", metrica: "vex", vai: "journey/lounge-bar/bar" },
  { tipo: "lezione", nome: "Completa una lezione Academy", metrica: "lezione", vai: "club/academy" },
  { tipo: "emote", nome: "Usa un’emote", metrica: "emote", vai: "journey/{tappa}/emote" },
  { tipo: "dorso", nome: "Indossa un dorso dalla collezione", metrica: "dorso", vai: "dorsi" },
  { tipo: "radio", nome: "Ascolta un brano di Zeta Radio", metrica: "radio", vai: "plaza/radio" },
  { tipo: "trofeo", nome: "Fotografa il trofeo dei campioni", metrica: "trofeo", vai: "journey/pz-arena/bar", da: finale.levelStart },
  { tipo: "campioni", nome: "Rivedi una decisione della mano dei campioni", metrica: "campioni", vai: "journey/pz-arena/luoghi", da: finale.levelStart }
];
var dalServer = /* @__PURE__ */ new Set(["dorso"]);
var tipi = new Set([mano, ...sempre, ...varie].map((v) => v.tipo).concat("saluto", "ballo"));
function rotazione(t, alGiorno = 1, allaSettimana = alGiorno) {
  const { giorno: giorno3, settimana } = calendario(t);
  const aperte = (l) => varie.filter((v) => (v.da ?? 1) <= l);
  const della = aperte(allaSettimana);
  const lunghe = [0, 1, 2].map((i) => della[(settimana * 3 + i) % della.length]);
  const del = aperte(alGiorno).filter((v) => !lunghe.includes(v));
  const singole = [mano, sempre[giorno3 % 2], ...[0, 1].map((i) => del[(giorno3 * 2 + i) % del.length])];
  return [singole, lunghe].flatMap((voci, i) => voci.map((voce) => ({ voce, settimana: i === 1 })));
}
function inizioGiorno(giorno3) {
  const data = new Date(giorno3 * 864e5).toISOString().slice(0, 10);
  const prima = Date.parse(data + "T00:00:00+02:00");
  return roma.format(prima) === data ? prima : prima + 36e5;
}
function creaScheda(db, cassa, shop, ora = Date.now) {
  const dorsi = mazzo(db);
  const visiera = visiere(db);
  db.exec(`
    CREATE TABLE IF NOT EXISTS r3_giri(utente TEXT NOT NULL,giorno TEXT NOT NULL,indice INTEGER NOT NULL,
      importo INTEGER NOT NULL,istante INTEGER NOT NULL,PRIMARY KEY(utente,giorno)) STRICT;
    CREATE TABLE IF NOT EXISTS r3_tracce(utente TEXT NOT NULL,giorno TEXT NOT NULL,settimana INTEGER NOT NULL,
      tipo TEXT NOT NULL,luogo TEXT NOT NULL,PRIMARY KEY(utente,giorno,tipo,luogo)) STRICT;
    CREATE TABLE IF NOT EXISTS r3_xp(utente TEXT NOT NULL,chiave TEXT NOT NULL,istante INTEGER NOT NULL,
      punti INTEGER NOT NULL CHECK(punti>0),arena TEXT,PRIMARY KEY(utente,chiave)) STRICT;
    CREATE TABLE IF NOT EXISTS r3_pilota(utente TEXT PRIMARY KEY,modello TEXT NOT NULL) STRICT;
    CREATE TABLE IF NOT EXISTS r9_raccordo(
      utente TEXT PRIMARY KEY, versione INTEGER NOT NULL, storico INTEGER NOT NULL,
      livello INTEGER NOT NULL, credito INTEGER NOT NULL CHECK(credito>=0)) STRICT;
    CREATE TABLE IF NOT EXISTS r11_percorso(
      utente TEXT PRIMARY KEY, partenza INTEGER NOT NULL, origine TEXT,
      incremento INTEGER NOT NULL CHECK(incremento>=0)) STRICT;
    CREATE TABLE IF NOT EXISTS r9_prove(
      utente TEXT NOT NULL, prova TEXT NOT NULL, istante INTEGER NOT NULL,
      PRIMARY KEY(utente,prova)) STRICT;
    CREATE INDEX IF NOT EXISTS r3_settimana ON r3_tracce(utente,settimana,tipo);
  `);
  const somma = db.prepare("SELECT coalesce(sum(punti),0) as totale FROM r3_xp WHERE utente=?");
  const credito = db.prepare(`
    SELECT r.credito,r.versione,p.incremento FROM r9_raccordo r
    LEFT JOIN r11_percorso p USING(utente) WHERE r.utente=?
  `);
  const accordo = db.prepare("INSERT OR IGNORE INTO r11_percorso VALUES(?,?,?,?)");
  const inCorso = db.prepare("SELECT 1 FROM r3_tracce WHERE utente=? AND tipo='luogo' LIMIT 1");
  const migra = db.prepare("INSERT OR IGNORE INTO r9_raccordo VALUES(?,?,?,?,?)");
  const pratiche = db.prepare("SELECT prova FROM r9_prove WHERE utente=?");
  const completa = db.prepare("INSERT OR IGNORE INTO r9_prove VALUES(?,?,?)");
  const premi = db.prepare("SELECT chiave FROM r3_xp WHERE utente=? AND chiave GLOB 'r9/*'");
  const timbri = db.prepare("SELECT DISTINCT luogo FROM r3_tracce WHERE utente=? AND tipo='luogo'");
  const dopo = db.prepare("SELECT coalesce(sum(punti),0) totale FROM r3_xp WHERE utente=? AND istante>=?");
  function datiXP(u) {
    const storico = Number(somma.get(u).totale);
    let r2 = credito.get(u);
    if (!r2) {
      const inizio = raccordo(storico);
      migra.run(u, inizio.versione, storico, inizio.livello, inizio.credito);
      r2 = credito.get(u);
    }
    if (r2.versione === 9 && r2.incremento === null) {
      const partenza = storico + Number(r2.credito);
      const correzione = raccordoTappe(partenza, !!inCorso.get(u));
      accordo.run(u, partenza, correzione.origine, correzione.incremento);
      r2 = credito.get(u);
    }
    const delta2 = Number(r2.credito) + Number(r2.incremento ?? 0);
    return { storico, credito: delta2, xp: storico + delta2 };
  }
  const leggiXP = (u) => datiXP(u).xp;
  const compiuto = db.prepare("SELECT 1 FROM r3_xp WHERE utente=? AND chiave=?");
  const accredita = db.prepare("INSERT OR IGNORE INTO r3_xp VALUES(?,?,?,?,?)");
  function assegna(u, id2, t, valore, arena) {
    const base = leggiXP(u);
    if (!accredita.run(u, id2, t, valore, arena).changes) return false;
    const passate = attraversate(levelFromXp2(base), levelFromXp2(base + valore));
    for (const tappa of passate) {
      if (!tappa.offMap) accredita.run(u, "r9/fine/" + tappa.id, t, XP_AWARDS2.cityCompleted, null);
    }
    return true;
  }
  const accaduto = db.prepare("INSERT OR IGNORE INTO r3_tracce VALUES(?,?,?,?,?)");
  const giro = db.prepare(
    "SELECT giorno,indice,importo,istante FROM r3_giri WHERE utente=? AND giorno=?"
  );
  const visti = db.prepare(
    "SELECT tipo, count(DISTINCT luogo) n FROM r3_tracce WHERE utente=? AND (giorno=? OR (?=1 AND settimana=?)) GROUP BY tipo"
  );
  const ultimo = db.prepare(
    "SELECT chiave id,arena,punti xp FROM r3_xp WHERE utente=? AND arena IS NOT NULL ORDER BY rowid DESC LIMIT 1"
  );
  const posseduti = incisioni.map((p) => p[0]);
  function missioni(u, t) {
    const c = calendario(t);
    const eventi = [0, 1].map(
      (w) => new Map(visti.all(u, c.oggi, w, c.settimana).map((r2) => [r2.tipo, Number(r2.n)]))
    );
    const alloraXP = leggiXP(u);
    const livelloAl = (da) => levelFromXp2(Math.max(0, alloraXP - Number(dopo.get(u, inizioGiorno(da)).totale)));
    const tappa = stopForLevel(levelFromXp2(alloraXP)).id;
    const cicliche = rotazione(
      t,
      livelloAl(c.giorno),
      livelloAl(c.giorno - (c.giorno + 3) % 7)
    ).map(({ voce, settimana }) => {
      const { tipo, nome, metrica, vai, totale: totale2 = 1 } = voce;
      const id2 = (settimana ? "s" + c.settimana : c.oggi) + "/" + tipo;
      return {
        id: id2,
        nome,
        metrica,
        azione: vai.replace("{tappa}", tappa),
        totale: totale2,
        fatto: Math.min(totale2, eventi[+settimana].get(tipo) ?? 0),
        xp: settimana ? XP_AWARDS2.settimana : XP_AWARDS2.breve,
        scadenza: settimana ? "settimana" : "oggi",
        riscosso: !!compiuto.get(u, id2)
      };
    });
    const fatte = new Set(pratiche.all(u).map((v) => String(v.prova)));
    const riscosse = new Set(premi.all(u).map((v) => String(v.chiave)));
    const punti = /* @__PURE__ */ new Map();
    for (const v of timbri.all(u)) {
      const citta = String(v.luogo).split(":")[0];
      punti.set(citta, (punti.get(citta) ?? 0) + 1);
    }
    const livello = levelFromXp2(alloraXP);
    const vedute = CITTÀ.filter((c2) => c2.levelStart <= livello).map(({ id: id2, name }) => ({
      id: "r9/visita/" + id2,
      nome: name + " · Esplora due punti della sala",
      metrica: "luogo",
      luogo: id2,
      azione: "journey/" + id2 + "/luoghi",
      scadenza: "città",
      fatto: Math.min(2, punti.get(id2) ?? 0),
      totale: 2,
      riscosso: false,
      xp: XP_AWARDS2.scoperta
    }));
    const extra = [...vedute.reverse(), ...laboratorio(fatte)];
    for (const m of extra) m.riscosso = riscosse.has(m.id);
    return [...cicliche, ...extra];
  }
  function attesta(u, tipo, luogo = "", t = ora()) {
    if (!tipi.has(tipo)) throw Error("Attività assente");
    const c = calendario(t);
    if (tipo === "piano" && !piani2.has(luogo) || ["arena", "mano"].includes(tipo) && !tappe3.has(luogo))
      throw Error("Luogo assente");
    if (tipo === "piano" && luogo === "suite") luogo = "plaza";
    accaduto.run(u, c.oggi, c.settimana, tipo, tipo === "piano" || tipo === "arena" ? luogo : "");
  }
  const pilota = db.prepare("SELECT modello FROM r3_pilota WHERE utente=?");
  function modello(u) {
    const scelta = pilota.get(u)?.modello;
    if (modelloRitirato(scelta)) return modelliIniziali[0];
    const m = idPersonaggio(scelta);
    if (isModel(m) && !isSpecial(m)) return m;
    return credito.get(u)?.versione === 9 ? "ocicc" : modelliIniziali[0];
  }
  function scheda(u, permanente, t) {
    const { oggi } = calendario(t), punti = datiXP(u), xp = punti.xp, livello = levelFromXp2(xp);
    const scaffale = shop.esegui(u, null);
    const { owned, unlockedArt } = inventarioAlLivello(livello);
    return {
      id: u,
      permanente,
      nome: (permanente ? "Profilo" : "Ospite") + " " + u.slice(0, 5).toUpperCase(),
      giorno: oggi,
      saldo: scaffale.saldo,
      modello: modello(u),
      collezione: { modelli: owned, opere: unlockedArt },
      ...punti,
      traguardi: attraversate(1, livello).map((q) => q.id),
      ora: t,
      tappa: stopForLevel(livello).id,
      prossima: nextStop(livello)?.id,
      missioni: missioni(u, t),
      ruota: giro.get(u, oggi),
      dorso: dorsi(u, null),
      visiera: visiera(u, null),
      prestiti: posseduti,
      scaffale,
      visitate: db.prepare("SELECT DISTINCT luogo FROM r3_tracce WHERE utente=? AND tipo='arena'").all(u).map((v) => String(v.luogo)),
      mani: Number(
        db.prepare("SELECT count(*) n FROM r3_xp WHERE utente=? AND arena IS NOT NULL").get(u)?.n
      ),
      ultima: ultimo.get(u)
    };
  }
  function accreditaMano(u, arena, chiave, t) {
    if (!tappe3.has(arena)) throw Error("Tappa non valida");
    const tappa = stopForLevel(levelFromXp2(leggiXP(u))).id;
    if (assegna(u, chiave, t, XP_AWARDS2.handPlayed, arena) && arena === tappa)
      attesta(u, "mano", arena, t);
  }
  function condivisa(u, area, sala2, mano2) {
    const luogo = area === "nexus" ? "lounge-bar" : area === "zeta" ? "arena-z" : area;
    if (!sala2 || !mano2 || !tappe3.has(luogo)) return;
    cassa.transazione(() => accreditaMano(u, luogo, "lounge/" + sala2 + "/" + mano2, ora()));
  }
  function opera(u, permanente, cmd) {
    const t = ora(), { oggi } = calendario(t);
    if (!cmd || typeof cmd !== "object" || "giorno" in cmd && cmd.giorno !== oggi)
      throw Error("Ricarica la giornata");
    if (cmd.tipo === "ordine") {
      const esito = shop.esegui(u, cmd.dati);
      return { ...scheda(u, permanente, t), scaffale: esito };
    }
    let conflitto = false;
    let visieraSuperata = false;
    if (cmd.tipo !== "leggi")
      cassa.transazione(() => {
        switch (cmd.tipo) {
          case "giro": {
            if (cmd.giorno !== oggi) throw Error();
            if (giro.get(u, oggi)) break;
            const i = randomInt4(settori2.length), premio = settori2[i];
            db.prepare("INSERT INTO r3_giri VALUES(?,?,?,?,?)").run(u, oggi, i, premio, t);
            cassa.movimento(u, "ruota/" + oggi, "ruota", 0, premio, "Zeta Wheel · " + oggi, t);
            break;
          }
          case "modello": {
            const id2 = idPersonaggio(cmd.id);
            if (!isModel(id2) || isSpecial(id2)) throw Error();
            db.prepare(
              "INSERT INTO r3_pilota VALUES(?,?) ON CONFLICT(utente) DO UPDATE SET modello=excluded.modello"
            ).run(u, id2);
            break;
          }
          case "visiera": {
            const { modello: modello2, indossata, versione: versione2 } = cmd;
            visieraSuperata = !!visiera(u, { modello: modello2, indossata, versione: versione2 }).conflitto;
            break;
          }
          case "dorso": {
            if (!dorsoValido(cmd.dorso) || !posseduti.includes(cmd.dorso)) throw Error();
            const scelta = dorsi(u, { dorso: cmd.dorso, versione: cmd.versione });
            conflitto = !!scelta.conflitto;
            if (!conflitto) attesta(u, "dorso", "", t);
            break;
          }
          case "risposta": {
            if (cmd.giorno !== oggi) throw Error("Esercizio scaduto");
            if (verificaRisposta(cmd.id, cmd.indice)) completa.run(u, cmd.id, t);
            break;
          }
          case "riscuoti": {
            const m = missioni(u, t).find((v) => v.id === cmd.id);
            if (cmd.giorno !== oggi || !m || m.fatto !== m.totale) throw Error();
            assegna(u, m.id, t, m.xp, null);
            break;
          }
          case "evento": {
            if (cmd.giorno !== oggi || dalServer.has(cmd.evento) || typeof (cmd.luogo ?? "") !== "string")
              throw Error();
            if (cmd.evento === "luogo") {
              const c = calendario(t);
              if (!CITTÀ.some((t2) => t2.id === cmd.luogo) || !/^(?:piazza|angolo|posto-\d{1,2})$/.test(cmd.ref ?? ""))
                throw Error("Punto sconosciuto");
              const luogo = cmd.luogo + ":" + cmd.ref;
              if (JOURNEY_STOPS2.find((q) => q.id === cmd.luogo).levelStart <= levelFromXp2(leggiXP(u)))
                accaduto.run(u, c.oggi, c.settimana, "luogo", luogo);
              break;
            }
            if (cmd.evento === "mano") {
              if (!cmd.luogo || !tappe3.has(cmd.luogo) || !cmd.ref || !/^[a-zA-Z0-9:-]{6,80}$/.test(cmd.ref))
                throw Error();
              accreditaMano(u, cmd.luogo, "mano/" + cmd.ref, t);
              break;
            }
            if (cmd.evento === "ballo" && !Object.hasOwn(shop.posti(u), "ballo")) throw Error();
            const aperto = cmd.evento !== "trofeo" || missioni(u, t).some((m) => m.metrica === "trofeo" && m.fatto < m.totale);
            attesta(u, aperto ? cmd.evento : "foto", cmd.luogo, t);
            break;
          }
          default:
            throw Error();
        }
      });
    const vista = scheda(u, permanente, t);
    if (conflitto) vista.dorso.conflitto = true;
    if (visieraSuperata) vista.visiera.conflitto = true;
    return vista;
  }
  function salotto(u, dato) {
    if (typeof dato !== "string" || !articoli.includes(dato)) throw Error();
    const id2 = dato;
    const s = shop.esegui(u, null);
    if (s.errore) throw Error();
    return { id: id2, saldo: s.saldo, prezzo: s.prezzi[id2], abilitato: Object.hasOwn(s.posti, id2) };
  }
  return {
    opera,
    attesta,
    condivisa,
    salotto,
    dorso: (u) => dorsi(u, null).dorso,
    visiera: async (u, id2) => visiera(u, null).modelli.some((m) => m === id2),
    modello
  };
}

// servizi/plaza/giochi-visita.ts
function giochiVisita(io, db, isolata = false) {
  const chiave = randomBytes2(48).toString("base64url");
  const firma = firmaVault(chiave);
  const shop = emporio(db);
  const cassa = contoL2(db);
  const solo = singolo(db, cassa);
  const chiudi2 = tavoli(io, db, chiave, cassa);
  return {
    cassa,
    scheda: isolata ? creaScheda(db, cassa, shop) : void 0,
    solo,
    chiudi: chiudi2,
    modelli: models.filter((id2) => !isSpecial(id2)),
    async posto(id2, modello) {
      if (!isModel(modello) || isSpecial(modello)) throw Error("Personaggio non disponibile.");
      return { ticket: await firma.emetti({ id: id2, modello, cassa: true }) };
    }
  };
}

// servizi/plaza/prova-integrata.ts
function richiesta(url, corpo) {
  const v = JSON.parse(corpo);
  switch (url) {
    case "/permesso/plaza":
      return { tipo: "plaza", dati: ingressoPubblico(v) };
    case "/permesso/casa":
      return { tipo: "casa", dati: ingressoResidence(v) };
    case "/permesso/ospite":
      return { tipo: "ospite", dati: autorizzaOspite(v) };
    case "/permesso/arcade":
      return { tipo: "arcade", dati: visitaArcade(v) };
    case "/permesso/sport":
      if (v !== "calendario" && v !== "diretta" && v !== "virtuale" && v !== "corsa") throw Error();
      return { tipo: "sport", dati: v };
    case "/permesso/interno":
      if (v !== null) throw Error();
      return { tipo: "interno" };
    case "/permesso/salotto":
      if (typeof v !== "string" || !Object.hasOwn(listino, v)) throw Error();
      return { tipo: "salotto", id: v };
    case "/permesso/emporio":
      return { tipo: "emporio", dati: v };
    case "/permesso/dorso":
      return { tipo: "dorso", dati: v };
    case "/permesso/visiera":
      return { tipo: "visiera", dati: v };
    case "/permesso/guardaroba":
      return { tipo: "guardaroba", dati: v };
    case "/permesso/album":
      if (typeof v !== "string" || !/^[a-f0-9]{64}$/.test(v)) throw Error();
      return { tipo: "album", dati: v };
    case "/permesso/vault":
      if (v !== "tavolo-z") throw Error();
      return { tipo: "vault" };
    case "/permesso/pronostici":
      return { tipo: "pronostici", dati: v };
    case "/permesso/sala":
      if (v !== null) throw Error();
      return { tipo: "sala" };
    case "/permesso/gioco":
      return { tipo: "gioco", dati: v };
    case "/permesso/estratto":
      return { tipo: "estratto" };
    case "/permesso/supporto":
      if (v !== null) throw Error();
      return { tipo: "supporto" };
    default:
      throw Error();
  }
}
async function utente(authorization, tempo = 12e3) {
  const origine = process.env.SUPABASE_URL;
  const signal = AbortSignal.timeout(tempo);
  let identita;
  const supabase = createClient(origine, process.env.SUPABASE_PUBLISHABLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    global: {
      headers: { Authorization: authorization },
      fetch: async (url, init) => {
        const u = new URL(String(url));
        const metodo = init?.method ?? "GET";
        const leggi = () => fetch(url, { ...init, signal, redirect: "error", cache: "no-store" });
        if (u.origin !== origine) throw Error();
        if (metodo === "GET" && u.pathname === "/auth/v1/user")
          return (await (identita ??= leggi())).clone();
        if (metodo === "GET" && ["/rest/v1/profiles", "/rest/v1/wallets", "/rest/v1/pz_model_purchases"].includes(
          u.pathname
        ))
          return leggi();
        if (metodo === "POST" && u.pathname === "/rest/v1/rpc/i_miei_amici") return leggi();
        throw Error();
      }
    }
  });
  const { data, error } = await supabase.auth.getUser(authorization.slice(7));
  if (error || !data.user) throw Error();
  const id2 = process.env.PZ_TESTER_USER_ID?.toLowerCase();
  const tester = !!process.env.PZ7_COLLAUDO && !!id2 && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id2) && data.user.id === id2;
  return { supabase, userId: data.user.id, tester };
}
function collaudo(origini, volume, simulazioni = false, conferma, fonte2, senzaFeed = false) {
  const chiave = volume?.chiave ?? randomBytes3(48).toString("base64url");
  const canale = createServer2();
  const chiudi2 = istanze(canale, {
    chiave,
    origini,
    limite: 12,
    archivio: volume?.file ?? ":memory:",
    ripresa: volume?.ripresa,
    vault: simulazioni,
    senzaFeed,
    conferma,
    album: !!volume,
    supporto: !!volume,
    residenze: true,
    arcade: true
  });
  async function personaggio(ctx) {
    if (!volume || !chiudi2.vesti) return modelliIniziali[0];
    const { owned } = await verificaProfilo(ctx);
    const alias = await firmaAlbum(chiave).alias("guardaroba/" + ctx.userId);
    return chiudi2.vesti(alias, owned, null).modello ?? modelliIniziali[0];
  }
  let pendenti = 0, avvio = 0, richieste = 0;
  const eventi = tabellone(simulazioni && !senzaFeed ? fonte2 : void 0);
  async function permesso(req, res) {
    const fine = (s, body) => {
      res.writeHead(s, { "Content-Type": "application/json" });
      res.end(JSON.stringify(body));
    };
    const origine = req.headers.origin;
    if (!origine || !origini.includes(origine)) return fine(403);
    res.setHeader("Access-Control-Allow-Origin", origine);
    res.setHeader("Vary", "Origin");
    res.setHeader("Cache-Control", "no-store");
    if (req.method === "OPTIONS") {
      res.setHeader("Access-Control-Allow-Methods", "POST");
      res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type");
      return fine(204);
    }
    const token = req.headers.authorization;
    if (req.method !== "POST" || req.headers["content-type"] !== "application/json" || !token || !/^Bearer [A-Za-z0-9._-]{1,16384}$/.test(token))
      return fine(403);
    const n = Number(req.headers["content-length"]);
    if (!Number.isInteger(n) || n < 1 || n > (req.url === "/permesso/pronostici" ? 4096 : 1024)) return fine(413);
    if (Date.now() - avvio > 1e4) {
      avvio = Date.now();
      richieste = 0;
    }
    if (!chiudi2.pronto() || pendenti >= 32 || ++richieste > 120) return fine(429);
    pendenti++;
    try {
      let corpo = "";
      req.setTimeout(15e3, () => req.destroy());
      for await (const b2 of req) corpo += b2;
      const t = richiesta(req.url, corpo);
      const ctx = await utente(token).catch(() => null);
      if (!ctx) return fine(401);
      switch (t.tipo) {
        // Il maxischermo della Virtual Arena: nessun conto viene aperto o letto.
        case "sala":
          return chiudi2.sportL2?.sala ? fine(200, chiudi2.sportL2.sala()) : fine(404);
        case "vault":
        case "pronostici":
        case "gioco":
        case "estratto": {
          if (!simulazioni || !volume || !chiudi2.cassa || !chiudi2.individuale) throw Error();
          const id2 = await firmaAlbum(chiave).alias(ctx.userId);
          if (t.tipo === "vault") {
            const modello = await personaggio(ctx);
            return fine(200, {
              ticket: await firmaVault(chiave).emetti({ id: id2, modello, cassa: true })
            });
          }
          if (t.tipo === "pronostici") {
            if (!chiudi2.sportL2) throw Error();
            return fine(200, await chiudi2.sportL2.consulta(id2, t.dati));
          }
          if (t.tipo === "estratto")
            return fine(200, { saldo: chiudi2.cassa.leggi(id2), registro: chiudi2.cassa.storico(id2) });
          const dato = chiudi2.individuale.richiesta(id2, t.dati);
          await conferma?.();
          return fine(200, dato);
        }
        case "sport":
          if (!simulazioni) throw Error();
          return fine(200, await eventi(t.dati));
        case "interno": {
          if (!volume || !chiudi2.negozio) throw Error();
          const u = await firmaAlbum(chiave).alias(ctx.userId);
          return fine(200, { ...chiudi2.interno(u), scaffale: chiudi2.negozio(u, null) });
        }
        case "salotto": {
          if (!volume || !chiudi2.negozio) throw Error();
          const alias = await firmaAlbum(chiave).alias(ctx.userId);
          const s = chiudi2.negozio(alias, null);
          return fine(200, {
            id: t.id,
            abilitato: Object.hasOwn(s.posti, t.id),
            prezzo: s.prezzi[t.id],
            saldo: s.saldo
          });
        }
        case "emporio": {
          if (!volume || !chiudi2.negozio) throw Error();
          const u = await firmaAlbum(chiave).alias(ctx.userId);
          const r2 = chiudi2.negozio(u, t.dati);
          await conferma?.();
          return fine(200, r2);
        }
        case "dorso": {
          if (!volume || !chiudi2.dorsi) throw Error();
          const alias = await firmaAlbum(chiave).alias("dorsi/" + ctx.userId);
          const scelta = chiudi2.dorsi(alias, t.dati);
          if (t.dati !== null && !scelta.conflitto) await conferma?.();
          return fine(200, scelta);
        }
        case "visiera": {
          if (!volume || !chiudi2.visiera) throw Error();
          const alias = await firmaAlbum(chiave).alias("visiera/" + ctx.userId);
          const scelta = chiudi2.visiera(alias, t.dati);
          if (t.dati !== null && !scelta.conflitto) await conferma?.();
          return fine(200, scelta);
        }
        case "guardaroba": {
          if (!volume || !chiudi2.vesti) throw Error();
          const utente2 = await verificaProfilo(ctx);
          const alias = await firmaAlbum(chiave).alias("guardaroba/" + ctx.userId);
          const scelta = chiudi2.vesti(alias, utente2.inventario, t.dati);
          if (t.dati !== null) await conferma?.();
          return fine(200, ctx.tester ? { ...scelta, provaModelli: utente2.inventario } : scelta);
        }
        case "album":
        case "supporto": {
          if (!volume) throw Error();
          if (t.tipo === "album" && t.dati !== await keyFor(ctx.userId)) throw Error();
          const f = { album: firmaAlbum, supporto: firmaSupporto, vault: firmaVault }[t.tipo](
            chiave
          );
          const id2 = await f.alias((t.tipo === "supporto" ? "" : t.tipo + "/") + ctx.userId);
          return fine(200, { ticket: await f.emetti({ id: id2 }) });
        }
        case "plaza":
          return fine(200, await ingressoPubblico2(ctx, t.dati, chiave));
        case "casa":
          return fine(200, await ingressoResidence2(ctx, t.dati, chiave));
        case "ospite":
          return fine(200, await autorizzaOspite2(ctx, t.dati, chiave));
        case "arcade":
          return fine(200, await visitaArcade2(ctx, t.dati, chiave));
      }
    } catch {
      if (!res.headersSent && !res.destroyed) fine(403);
    } finally {
      pendenti--;
    }
  }
  const firma = firmaAlbum(chiave);
  async function dorsoPubblico(id2) {
    if (!volume || !chiudi2.dorsi) return null;
    const alias = await firma.alias("dorsi/" + id2);
    return chiudi2.dorsi(alias, null).dorso;
  }
  async function visieraPubblica(id2, modello) {
    if (!volume || !chiudi2.visiera) return false;
    const alias = await firma.alias("visiera/" + id2);
    return chiudi2.visiera(alias, null).modelli.some((m) => m === modello);
  }
  async function vestito(id2, dorso, modello) {
    const visiera = await visieraPubblica(id2, modello);
    return { dorso, modello, ...visiera && { visiera } };
  }
  async function tenuta(id2, token) {
    if (!volume || !chiudi2.dorsi || !chiudi2.vesti) return;
    const dorso = await dorsoPubblico(id2);
    const alias = await firma.alias("guardaroba/" + id2);
    if (chiudi2.vesti(alias, models, null).modello) {
      try {
        const ctx = await utente("Bearer " + token, 2600);
        if (ctx.userId === id2) return vestito(id2, dorso, await personaggio(ctx));
      } catch {
      }
    }
    return vestito(id2, dorso, modelliIniziali[0]);
  }
  return { canale, permesso, chiudi: chiudi2, tenuta, dorsoPubblico, visieraPubblica, pronto: chiudi2.pronto };
}
export {
  collaudo,
  giochiVisita,
  laterali,
  retePrivata
};
