// Gli indirizzi con cui Lovable apre la stessa anteprima di Poker Zeta.
// Elenco chiuso e confronto esatto: nessun jolly, nessun altro progetto e
// nessun indirizzo del sito pubblico. Lo stesso elenco vive nel client in
// src/features/collaudo/nodo.ts e va aggiornato insieme a questo.
const progetto = '709c1dbf-88ce-466e-95f0-4c6440165c95';
export const originePrincipale = `https://id-preview--${progetto}.lovable.app`;
export const originiAnteprima: readonly string[] = [
  originePrincipale,
  `https://id-preview-1--${progetto}.lovable.app`,
  `https://${progetto}.lovableproject.com`,
];

/** Vero solo se l'elenco non è vuoto e contiene esclusivamente anteprime note. */
export const soloAnteprime = (origini: readonly string[]) =>
  origini.length > 0 && origini.every((o) => originiAnteprima.includes(o));

// Il sito pubblico. Confronto esatto come sopra, nessun jolly. I giochi di Zeta
// Royale con le Z Coins del portafoglio rispondono soltanto da qui.
export const originiPubbliche: readonly string[] = ['https://pokerzeta.lovable.app'];

/** In sviluppo si aggiunge un solo indirizzo, e soltanto sullo stesso computer. */
export const originiRoyale = (locale?: string): readonly string[] =>
  locale && /^http:\/\/127\.0\.0\.1:\d{2,5}$/.test(locale) ? [...originiPubbliche, locale] : originiPubbliche;
