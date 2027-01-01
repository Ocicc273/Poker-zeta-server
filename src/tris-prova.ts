import { randomUUID, randomBytes } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import type { Socket } from 'socket.io';
import { TwisterRoom, TWISTER_BUY_INS, TWISTER_INIZIO } from './game/twister-room.js';
import { drawMultiplier, MULTIPLIER_TABLE } from './game/twister-multipliers.js';
import { leggiTris, preparaTris } from './archivio-tris.js';
import type { RipresaTwister } from './game/twister-room.js';
import type { TableView } from './game/protocol.js';

type Posto = {
  tenuta?: TableView['players'][number]['tenuta'];
  id: string;
  nome: string;
  s?: Socket;
  vista?: TableView;
  scadenza?: number;
  rev: number;
  esito?: string;
};
type Sala = {
  banco?: 8 | 9;
  livello?: string;
  codice: string;
  privata: boolean;
  ingresso: number;
  posti: Posto[];
  turno?: TwisterRoom;
  fine?: number;
  quota?: number;
  timer?: NodeJS.Timeout;
  round: string;
  chiusa?: boolean;
};
export function trisProva(file: string, conferma?: () => Promise<void>) {
  const db = new DatabaseSync(file);
  db.exec(
    'CREATE TABLE IF NOT EXISTS premi_tris_prova (partita TEXT, utente TEXT, posto INTEGER, fiches INTEGER, PRIMARY KEY(partita,utente)) STRICT',
  );
  db.exec(
    'CREATE TABLE IF NOT EXISTS ripresa_tris_prova (partita TEXT PRIMARY KEY, contenuto TEXT NOT NULL) STRICT',
  );
  const salva = db.prepare(
    'INSERT INTO ripresa_tris_prova(partita,contenuto) VALUES(?,?) ON CONFLICT(partita) DO UPDATE SET contenuto=excluded.contenuto',
  );
  const conclusa = db.prepare('DELETE FROM ripresa_tris_prova WHERE partita=?');
  const accredita = db.prepare('INSERT OR IGNORE INTO premi_tris_prova VALUES(?,?,?,?)');
  const totale = db.prepare(
    'SELECT coalesce(sum(fiches),0) as n FROM premi_tris_prova WHERE utente=?',
  );
  const stanze = new Map<string, Sala>(),
    giocatori = new Map<string, Sala>();
  // Le due posizioni in sala sono uniche. I tavoli aperti da PLAY che
  // non corrispondono a una posizione fisica restano in matchmaking.
  const pubblico = new Set<Socket>();
  const fisico = (n: 8 | 9) => [...stanze.values()].find((t) => t.banco === n);
  function sale() {
    return ([8, 9] as const).map((n) => {
      const t = fisico(n);
      const bui = t?.posti[0]?.vista?.blinds;
      return {
        n,
        stato: !t
          ? 'Libero'
          : t.privata
            ? 'Privato'
            : t.chiusa
              ? 'Concluso'
              : t.turno
                ? 'In partita'
                : 'In attesa',
        ...(t?.privata
          ? {}
          : {
              posti: (t?.posti.length ?? 0) + '/3',
              min: t?.ingresso ?? TWISTER_BUY_INS[0],
              max: t?.ingresso ?? TWISTER_BUY_INS.at(-1),
              sb: bui?.smallBlind ?? TWISTER_INIZIO.sb,
              bb: bui?.bigBlind ?? TWISTER_INIZIO.bb,
            }),
      };
    });
  }
  function annuncia() {
    if (!pubblico.size) return;
    const dati = sale();
    for (const s of pubblico) s.emit('tw:sale', dati);
  }
  function chiudi(t: Sala) {
    clearTimeout(t.timer);
    t.turno?.close();
    stanze.delete(t.codice);
    if (t.banco) annuncia();
    for (const p of t.posti) {
      if (giocatori.get(p.id) === t) giocatori.delete(p.id);
      p.s?.removeAllListeners('tw:azione');
    }
  }
  function invia(t: Sala, p: Posto) {
    if (!p.vista) return;
    p.s?.emit('tw:stato', {
      round: t.round,
      banco: t.banco,
      revisione: p.rev,
      esito: p.esito,
      ingresso: t.ingresso,
      quota: t.quota,
      scala: MULTIPLIER_TABLE.map((x) => x.multiplier),
      attesa: p.vista.handId ? 0 : Math.max(1, t.fine! - Date.now()),
      view: {
        ...p.vista,
        players: p.vista.players.map((v) => {
          const tenuta = t.posti.find((x) => x.id === v.playerId)?.tenuta;
          return tenuta ? { ...v, tenuta } : v;
        }),
        turnMillisLeft: p.scadenza == null ? null : Math.max(0, p.scadenza - Date.now()),
        format: 'twister',
        twisterMultiplier: t.quota,
        twisterBuyIn: t.ingresso,
      },
    });
  }
  function aggiorna(t: Sala, ripresa?: RipresaTwister) {
    if (t.banco && t.posti.length !== 3) annuncia();
    if (t.posti.length !== 3) {
      for (const p of t.posti)
        p.s?.emit('tw:coda', {
          nomi: t.posti.map((v) => v.nome),
          codice: t.privata ? t.codice : undefined,
          ingresso: t.ingresso,
        });
      return;
    }
    const [a, b, c] = t.posti;
    t.fine ??= Date.now() + 4950;
    t.quota ??= drawMultiplier();
    t.turno = new TwisterRoom({
      roomId: t.round,
      humanName: a.nome,
      humanPlayerId: a.id,
      ospiti: [
        { playerId: b.id, name: b.nome, seat: 1 },
        { playerId: c.id, name: c.nome, seat: 2 },
      ],
      buyIn: t.ingresso,
      multiplier: t.quota,
      sendState(view) {
        const p = t.posti.find((x) => x.id === view.yourPlayerId)!;
        p.vista = view;
        p.scadenza = view.turnMillisLeft === null ? undefined : Date.now() + view.turnMillisLeft;
        if (t.banco && p === a && t.livello !== String(view.blinds.bigBlind)) {
          t.livello = String(view.blinds.bigBlind);
          annuncia();
        }
        p.rev++;
        // Il primo destinatario precede le altre due viste sincronizzate.
        // Una sola copia privata per transizione, prima di inviare la mano.
        if (p === a && t.turno && !t.chiusa) {
          const dati = preparaTris(
            {
              round: t.round,
              codice: t.codice,
              banco: t.banco,
              privata: t.privata,
              ingresso: t.ingresso,
              quota: t.quota!,
              fine: t.fine!,
              revisione: p.rev,
              posti: t.posti,
            },
            t.turno.puntoRipresa(),
          );
          salva.run(t.round, dati);
        }
        invia(t, p);
      },
      sendError(m) {
        t.posti.find((p) => p.vista?.isYourTurn)?.s?.emit('tw:errore', m);
      },
      async onFinish(r) {
        if (t.chiusa) return;
        t.chiusa = true;
        if (t.banco) annuncia();
        try {
          db.exec('BEGIN IMMEDIATE');
          for (const p of r.prizes) accredita.run(t.round, p.playerId, p.place, p.zCoins);
          // Stato attivo e premi non possono coesistere dopo un riavvio.
          conclusa.run(t.round);
          db.exec('COMMIT');
          await conferma?.();
          for (const p of t.posti) {
            const premio = r.prizes.find((v) => v.playerId === p.id)!;
            p.esito =
              premio.place +
              '° posto · ' +
              premio.zCoins +
              ' fiches vinte · Totale di prova ' +
              totale.get(p.id)?.n;
            invia(t, p);
          }
        } catch {
          if (db.isTransaction) db.exec('ROLLBACK');
          for (const p of t.posti) p.s?.emit('tw:errore', 'Conferma premi non disponibile');
        }
        t.timer = setTimeout(() => chiudi(t), 60000);
        t.timer.unref();
      },
    });
    if (ripresa) {
      t.turno.riprendi(ripresa);
      if (ripresa.mano) return;
    } else t.turno.resendState();
    t.timer = setTimeout(() => t.turno?.start(), Math.max(0, t.fine - Date.now()));
  }
  function riprendi() {
    // Solo i tavoli completi hanno un moltiplicatore assegnato. Le code
    // incomplete si ricompongono quando i client si riconnettono.
    const attivi = db.prepare('SELECT partita, contenuto FROM ripresa_tris_prova').all();
    if (attivi.length > 64 || stanze.size) throw Error('Limite sale Twister');
    for (const r of attivi) {
      const { sala, gioco } = leggiTris(String(r.partita), String(r.contenuto));
      if (
        stanze.has(sala.codice) ||
        (sala.banco && fisico(sala.banco)) ||
        sala.posti.some((p) => giocatori.has(p.id))
      )
        throw Error('Sala Twister duplicata');
      const t: Sala = { ...sala, posti: sala.posti.map((p) => ({ ...p, rev: sala.revisione })) };
      stanze.set(t.codice, t);
      for (const p of t.posti) giocatori.set(p.id, t);
      aggiorna(t, gioco);
    }
  }
  function collega(
    s: Socket,
    id: string,
    nome: string,
    d: { ingresso: number; modo: string; codice?: string; banco?: 8 | 9 },
    tenuta?: Posto['tenuta'],
  ) {
    function rifiuta() {
      s.emit('tw:errore', 'Ingresso o invito non disponibile. Controlla codice e livello.');
    }
    if (
      !d ||
      !TWISTER_BUY_INS.includes(d.ingresso) ||
      (d.banco !== undefined && d.banco !== 8 && d.banco !== 9) ||
      !['coda', 'invita', 'entra'].includes(d.modo)
    )
      return rifiuta();
    let tavolo = giocatori.get(id);
    if (!tavolo) {
      if (d.modo === 'entra') {
        tavolo = stanze.get(String(d.codice).toUpperCase());
        if (!tavolo?.privata || tavolo.ingresso !== d.ingresso || tavolo.turno) return rifiuta();
      } else {
        if (d.banco) {
          tavolo = fisico(d.banco);
          if (
            tavolo &&
            (d.modo !== 'coda' || tavolo.privata || tavolo.turno || tavolo.ingresso !== d.ingresso)
          )
            return rifiuta();
        } else if (d.modo === 'coda') {
          tavolo = [...stanze.values()].find(
            (t) => !t.turno && !t.privata && t.ingresso === d.ingresso,
          );
        }
        if (!tavolo) {
          if (stanze.size >= 64) return rifiuta();
          const codice = randomBytes(5).toString('hex').toUpperCase();
          if (stanze.has(codice)) return rifiuta();
          tavolo = {
            ingresso: d.ingresso,
            banco: d.banco,
            codice,
            privata: d.modo === 'invita',
            posti: [],
            round: randomUUID(),
          };
          stanze.set(codice, tavolo);
        }
      }
      giocatori.set(id, tavolo);
      tavolo.posti.push({ id, nome, tenuta, rev: 0 });
    }
    const t = tavolo,
      p = t.posti.find((x) => x.id === id)!;
    const ex = p.s;
    p.s = s;
    ex?.disconnect(true);
    s.on('tw:azione', (d) => {
      if (
        p.s !== s ||
        t.chiusa ||
        !p.vista?.isYourTurn ||
        (p.scadenza !== undefined && p.scadenza <= Date.now()) ||
        d?.round !== t.round ||
        d.revisione !== p.rev ||
        !p.vista.availableActions.some((a) => a.type === d.tipo) ||
        (d.cifra !== undefined && (!Number.isSafeInteger(d.cifra) || d.cifra < 0))
      )
        return;
      t.turno?.handleHumanAction(d.tipo, d.cifra, id);
    });
    s.once('disconnect', () => {
      if (p.s !== s || giocatori.get(id) !== t) return;
      p.s = undefined;
      if (!t.turno) {
        t.posti = t.posti.filter((x) => x !== p);
        giocatori.delete(id);
        if (!t.posti.length) chiudi(t);
        else aggiorna(t);
      } else if (t.chiusa && t.posti.every((x) => !x.s)) chiudi(t);
    });
    if (t.turno) invia(t, p);
    else aggiorna(t);
  }
  return {
    riprendi,
    collega,
    segui(s: Socket) {
      // Un solo abbonamento per socket già autenticato. Nessuna carta,
      // posizione personale o chiave degli inviti sulla bacheca pubblica.
      s.once('tw:bacheca', () => {
        pubblico.add(s);
        s.emit('tw:sale', sale());
        s.once('disconnect', () => pubblico.delete(s));
      });
    },
    ferma() {
      pubblico.clear();
      for (const t of stanze.values()) chiudi(t);
      db.close();
    },
  };
}
