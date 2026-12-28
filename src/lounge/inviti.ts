import { verifica, campi, durataInvito } from './regole.js';
import { inSala, sostituibili } from './avversari.js';
import type { Richiesta } from './protocol.js';
import type { Stato } from './partita.js';

export type Invito = { per: string; scade: number; riferimento: string };
const utente = (s: unknown): s is string =>
  typeof s === 'string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(s);
const limite = 12;

export function verificaInviti(s: Stato) {
  if (s.inviti === undefined) return;
  verifica(s.regole.soloInvitati && Array.isArray(s.inviti) && s.inviti.length <= limite);
  const dati = new Set<string>();
  for (const i of s.inviti) {
    campi(i, 'per scade riferimento');
    verifica(
      utente(i.per) &&
        utente(i.riferimento) &&
        Number.isSafeInteger(i.scade) &&
        i.scade > 0 &&
        !dati.has(i.per) &&
        !inSala(s).some((p) => p.id === i.per),
    );
    dati.add(i.per);
  }
}

export function autorizzato(s: Stato, io: string, ora: number) {
  if (!s.regole.soloInvitati || inSala(s).some((p) => p.id === io)) return true;
  return (
    !!s.inviti?.some((i) => i.per === io && i.scade > ora) &&
    inSala(s).some((p) => p.id === s.host && !p.uscita)
  );
}

export function pulisciInviti(s: Stato, ora: number) {
  if (!s.inviti) return;
  if (
    s.vincitore ||
    (s.regole.modo !== 'ring' && s.inizio !== null) ||
    !inSala(s).some((p) => p.id === s.host && !p.uscita)
  )
    delete s.inviti;
  else s.inviti = s.inviti.filter((i) => i.scade > ora && !inSala(s).some((p) => p.id === i.per));
}

export function gestisciInvito(
  s: Stato,
  io: string,
  q: Extract<Richiesta, { tipo: 'autorizza' | 'revoca' }>,
  ora: number,
) {
  verifica(s.regole.soloInvitati && io === s.host, 'Solo il titolare gestisce gli inviti.');
  const inviti = (s.inviti ?? []).filter((i) => i.scade > ora);
  if (q.tipo === 'revoca') {
    campi(q, 'tipo richiesta id riferimento');
    verifica(
      utente(q.riferimento) && inviti.some((i) => i.riferimento === q.riferimento),
      'Invito non più attivo.',
    );
    s.inviti = inviti.filter((i) => i.riferimento !== q.riferimento);
    return;
  }
  campi(q, 'tipo richiesta id per');
  verifica(
    utente(q.per) && utente(q.richiesta) && !inSala(s).some((p) => p.id === q.per),
    'Destinatario non valido.',
  );
  verifica(
    !s.vincitore && (s.posti.length < s.regole.posti || sostituibili(s).length > 0) && (s.regole.modo === 'ring' || s.inizio === null),
    'Tavolo chiuso o completo.',
  );
  verifica(!s.eliminati.includes(q.per), 'Rientro non previsto.');
  verifica(inviti.length < limite, 'Attendi la scadenza degli inviti o revocane uno.');
  verifica(!inviti.some((i) => i.per === q.per), 'Invito già attivo.');
  s.inviti = [...inviti, { per: q.per, scade: ora + durataInvito, riferimento: q.richiesta }];
}
