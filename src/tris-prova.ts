import { randomUUID, randomBytes } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import type { Socket } from 'socket.io';
import { TwisterRoom, TWISTER_BUY_INS } from './game/twister-room.js';
import {
  drawMultiplier,
  MULTIPLIER_TABLE,
} from './game/twister-multipliers.js';
import type { TableView } from './game/protocol.js';

type Posto = {
  id: string;
  nome: string;
  s?: Socket;
  vista?: TableView;
  rev: number;
  esito?: string;
};
type Sala = {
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
  const accredita = db.prepare(
    'INSERT OR IGNORE INTO premi_tris_prova VALUES(?,?,?,?)',
  );
  const totale = db.prepare(
    'SELECT coalesce(sum(fiches),0) as n FROM premi_tris_prova WHERE utente=?',
  );
  const stanze = new Map<string, Sala>(),
    giocatori = new Map<string, Sala>();
  function chiudi(t: Sala) {
    clearTimeout(t.timer);
    t.turno?.close();
    stanze.delete(t.codice);
    for (const p of t.posti) {
      if (giocatori.get(p.id) === t) giocatori.delete(p.id);
      p.s?.removeAllListeners('tw:azione');
    }
  }
  function invia(t: Sala, p: Posto) {
    if (!p.vista) return;
    p.s?.emit('tw:stato', {
      round: t.round,
      revisione: p.rev,
      esito: p.esito,
      ingresso: t.ingresso,
      quota: t.quota,
      scala: MULTIPLIER_TABLE.map((x) => x.multiplier),
      attesa: p.vista.handId ? 0 : Math.max(1, t.fine! - Date.now()),
      view: {
        ...p.vista,
        format: 'twister',
        twisterMultiplier: t.quota,
        twisterBuyIn: t.ingresso,
      },
    });
  }
  function aggiorna(t: Sala) {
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
    t.fine = Date.now() + 4950;
    t.quota = drawMultiplier();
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
        p.rev++;
        invia(t, p);
      },
      sendError(m) {
        t.posti.find((p) => p.vista?.isYourTurn)?.s?.emit('tw:errore', m);
      },
      async onFinish(r) {
        if (t.chiusa) return;
        t.chiusa = true;
        try {
          db.exec('BEGIN IMMEDIATE');
          for (const p of r.prizes)
            accredita.run(t.round, p.playerId, p.place, p.zCoins);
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
          for (const p of t.posti)
            p.s?.emit('tw:errore', 'Conferma premi non disponibile');
        }
        t.timer = setTimeout(() => chiudi(t), 60000);
        t.timer.unref();
      },
    });
    t.turno.resendState();
    t.timer = setTimeout(
      () => t.turno?.start(),
      Math.max(0, t.fine - Date.now()),
    );
  }
  function collega(
    s: Socket,
    id: string,
    nome: string,
    d: { ingresso: number; modo: string; codice?: string },
  ) {
    function rifiuta() {
      s.emit(
        'tw:errore',
        'Ingresso o invito non disponibile. Controlla codice e livello.',
      );
    }
    if (
      !d ||
      !TWISTER_BUY_INS.includes(d.ingresso) ||
      !['coda', 'invita', 'entra'].includes(d.modo)
    )
      return rifiuta();
    let tavolo = giocatori.get(id);
    if (!tavolo) {
      if (d.modo === 'entra') {
        tavolo = stanze.get(String(d.codice).toUpperCase());
        if (!tavolo?.privata || tavolo.ingresso !== d.ingresso || tavolo.turno)
          return rifiuta();
      } else {
        if (d.modo === 'coda')
          tavolo = [...stanze.values()].find(
            (t) => !t.turno && !t.privata && t.ingresso === d.ingresso,
          );
        if (!tavolo) {
          if (stanze.size >= 64) return rifiuta();
          const codice = randomBytes(5).toString('hex').toUpperCase();
          if (stanze.has(codice)) return rifiuta();
          tavolo = {
            ingresso: d.ingresso,
            codice,
            privata: d.modo === 'invita',
            posti: [],
            round: randomUUID(),
          };
          stanze.set(codice, tavolo);
        }
      }
      giocatori.set(id, tavolo);
      tavolo.posti.push({ id, nome, rev: 0 });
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
        d?.round !== t.round ||
        d.revisione !== p.rev ||
        !p.vista.availableActions.some((a) => a.type === d.tipo) ||
        (d.cifra !== undefined &&
          (!Number.isSafeInteger(d.cifra) || d.cifra < 0))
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
    collega,
    ferma() {
      for (const t of stanze.values()) chiudi(t);
      db.close();
    },
  };
}
