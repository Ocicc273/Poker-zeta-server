import type { Stato } from './partita.js';
import { sintesi } from './partita.js';
import type { Gara, Risultato } from './protocol.js';

export const durata = 30 * 86_400_000;
export const capacita = 4096;
export const massimo = 12;
export type Riga = { io: string; partita: string; risultato: Risultato };
export type Registro = {
  memoria: 'sessione' | 'volume';
  recenti: (io: string, ora: number) => Risultato[];
};

// I posti mantengono lo stack di inizio mano fino al conteggio finale.
// Nessun dettaglio da una sessione privata, nessuna identità di account.
export function pubbliche(partite: Iterable<Stato>, ora: number): Gara[] {
  const elenco: Gara[] = [];
  for (const s of partite) {
    if (s.regole.privata || s.regole.modo === 'ring' || s.vincitore) continue;
    const ancora = s.posti.filter((p) => p.stack > 0).sort((a, b) => b.stack - a.stack || a.posto - b.posto);
    elenco.push({
      sala: sintesi(s, ora),
      iscritti: s.posti.length + s.eliminati.length,
      classifica:
        s.inizio === null
          ? []
          : ancora.map((p) => ({
              nome: p.nome,
              posto: p.posto,
              stack: p.stack,
              posizione: ancora.findIndex((a) => a.stack === p.stack) + 1,
            })),
    });
  }
  return elenco;
}

// Le eliminazioni della stessa mano sono ordinate per stack iniziale.
// Se anche quello è uguale si condivide la posizione migliore del gruppo.
type Punti = {
  posti: { id: string; stack: number }[];
  mano: null | { handId: string; street: string; players: readonly { playerId: string; stack: number }[] };
};
type Conclusione = Punti & Pick<Stato, 'id' | 'eliminati' | 'regole' | 'vincitore'>;
export function arrivi(prima: Punti | undefined, s: Conclusione, quando: number): Riga[] {
  const h = s.mano,
    modo = s.regole.modo;
  if (
    !prima ||
    modo === 'ring' ||
    !h ||
    h.street !== 'complete' ||
    (h.handId === prima.mano?.handId && prima.mano.street === 'complete')
  )
    return [];
  const partecipanti = s.posti.length + s.eliminati.length;
  const usciti = h.players
    .filter((a) => a.stack === 0)
    .map((a) => prima.posti.find((p) => p.id === a.playerId)!);
  const vivi = h.players.length - usciti.length;
  const righe: Riga[] = [];
  const registra = (io: string, posizione: number, pari: boolean) => {
    righe.push({
      io,
      partita: s.id,
      risultato: {
        quando,
        modo,
        arena: s.regole.arena,
        partecipanti,
        posizione,
        pari,
      },
    });
  };
  for (const p of usciti) {
    registra(
      p.id,
      1 + vivi + usciti.filter((a) => a.stack > p.stack).length,
      usciti.some((a) => a !== p && a.stack === p.stack),
    );
  }
  if (s.vincitore) registra(s.vincitore, 1, false);
  return righe;
}

export function registriVolatili() {
  let elenco: Riga[] = [];
  const archivio: Registro = {
    memoria: 'sessione',
    recenti(io, ora) {
      return elenco
        .filter((r) => r.io === io && r.risultato.quando > ora - durata)
        .slice(0, massimo)
        .map((r) => ({ ...r.risultato }));
    },
  };
  return {
    archivio,
    scrivi(righe: Riga[]) {
      if (!righe.length) return;
      const ora = righe[0]!.risultato.quando;
      const perPersona = new Map<string, number>();
      elenco = [...righe, ...elenco]
        .filter((r) => {
          if (r.risultato.quando <= ora - durata) return false;
          const n = (perPersona.get(r.io) ?? 0) + 1;
          perPersona.set(r.io, n);
          return n <= massimo;
        })
        .slice(0, capacita);
    },
  };
}
