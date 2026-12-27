import { randomUUID } from 'node:crypto';
import type { Socket } from 'socket.io';
import { TwisterRoom, TWISTER_BUY_INS } from './game/twister-room.js';
import { drawMultiplier, MULTIPLIER_TABLE } from './game/twister-multipliers.js';
import type { TableView } from './game/protocol.js';

// Percorso separato della preview. Stesso formato a tre e stessi tempi di gioco,
// senza importare il gestore degli accrediti o un adattatore economico.
export function twisterProva() {
  const stanze = new Map<string, ReturnType<typeof crea>>();
  function crea(id: string, nome: string, ingresso: number, tenuta?: TableView['players'][number]['tenuta']) {
    const round = randomUUID(),
      quota = drawMultiplier(),
      fine = Date.now() + 4950;
    let socket: Socket | undefined,
      revisione = 0,
      abbandono: NodeJS.Timeout | undefined;
    let esito: string | undefined, ultimo: TableView | undefined;
    const stanza = new TwisterRoom({
      humanPlayerId: id,
      humanName: nome,
      buyIn: ingresso,
      roomId: round,
      multiplier: quota,
      sendState: (v) => {
        ultimo = v;
        revisione++;
        aggiorna();
      },
      sendError: (m) => socket?.emit('tw:errore', m),
      onFinish: (r) => {
        const premio = r.prizes.find((p) => p.playerId === id);
        esito = premio?.zCoins
          ? 'Premio di prova · ' + premio.zCoins.toLocaleString('it-IT') + ' fiches'
          : 'Twister concluso';
        aggiorna();
        setTimeout(chiudi, 60000).unref();
      },
    });
    const timer = setTimeout(() => stanza.start(), fine - Date.now());
    function aggiorna() {
      if (!ultimo) return;
      socket?.emit('tw:stato', {
        round,
        revisione,
        esito,
        ingresso,
        quota,
        scala: MULTIPLIER_TABLE.map((x) => x.multiplier),
        attesa: ultimo.handId ? 0 : Math.max(1, fine - Date.now()),
        view: {
          ...ultimo,
          players: ultimo.players.map(p=>p.playerId===id && tenuta ? {...p,tenuta}:p),
          format: 'twister',
          twisterMultiplier: quota,
          twisterBuyIn: ingresso,
        },
      });
    }
    function chiudi() {
      clearTimeout(timer);
      clearTimeout(abbandono);
      stanza.close();
      if (stanze.get(id) === api) stanze.delete(id);
    }
    const api = {
      chiudi,
      collega(s: Socket) {
        if (socket !== s) socket?.disconnect(true);
        socket = s;
        clearTimeout(abbandono);
        if (!esito) stanza.resendState();
        else aggiorna();
        s.on('tw:azione', (d) => {
          if (
            socket !== s ||
            esito ||
            !ultimo?.isYourTurn ||
            d?.round !== round ||
            d.revisione !== revisione ||
            !ultimo.availableActions.some((a) => a.type === d.tipo) ||
            (d.cifra !== undefined && (!Number.isSafeInteger(d.cifra) || d.cifra < 0))
          )
            return;
          stanza.handleHumanAction(d.tipo, d.cifra);
        });
        s.once('disconnect', () => {
          if (socket === s) {
            socket = undefined;
            if (esito) chiudi();
            else abbandono = setTimeout(chiudi, 90000);
          }
        });
      },
    };
    return api;
  }
  function collega(s: Socket, id: string, nome: string, ingresso: number, tenuta?: TableView['players'][number]['tenuta']) {
    if (!TWISTER_BUY_INS.includes(ingresso) || (!stanze.has(id) && stanze.size >= 64))
      return s.disconnect(true);
    let t = stanze.get(id);
    if (!t) {
      t = crea(id, nome, ingresso, tenuta);
      stanze.set(id, t);
    }
    t.collega(s);
  }
  return {
    collega,
    ferma() {
      for (const t of stanze.values()) t.chiudi();
    },
  };
}
