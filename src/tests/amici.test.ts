import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { ActionType } from '../engine/index.js';
import { accredito, leggiTavolo, REGOLE_PRECEDENTI } from '../game/amici.js';
import type { TableView } from '../game/protocol.js';

const host = randomUUID(), luca = randomUUID(), anna = randomUUID(), club = randomUUID();
const base = () => ({ clubId: club, requestId: randomUUID(), tableName: 'Friday Night', maxSeats: 6, rakePercent: 0,
  smallBlind: 0.25, bigBlind: 0.5, arena: 'poker-lounge', turnSeconds: 15, reserveSeconds: 30, reserveEvery: 10,
  raiseEvery: 10, minStack: 20, maxStack: 300, initialStacks: { [host]: 100, [luca]: 245 } as Record<string, unknown> });
const codice = (code: string) => (e: unknown) => (e as { code?: string }).code === code;

test('Amici: una richiesta fuori regola viene rifiutata, mai corretta', () => {
  const ok = leggiTavolo(base(), host);
  assert.deepEqual(ok.allocations, { [host]: 10000, [luca]: 24500 });
  assert.deepEqual([ok.smallBlind, ok.bigBlind], [25, 50]);
  const rifiuti: [string, Record<string, unknown>][] = [
    ['CLUB_RICHIESTO', { clubId: undefined }],
    ['RICHIESTA_NON_VALIDA', { requestId: 'x' }],
    ['VARIANTE_NON_DISPONIBILE', { gameMode: 'omaha' }],
    ['NOME_NON_VALIDO', { tableName: '  a\u200b ' }],
    ['POSTI_NON_VALIDI', { maxSeats: 9 }], ['POSTI_NON_VALIDI', { maxSeats: 1 }], ['POSTI_NON_VALIDI', { maxSeats: '6' }],
    ['RAKE_NON_VALIDA', { rakePercent: 7 }], ['RAKE_NON_VALIDA', { rakePercent: 2.5 }], ['RAKE_NON_VALIDA', { rakePercent: -1 }],
    ['BUI_NON_VALIDI', { smallBlind: 50, bigBlind: 100 }], ['BUI_NON_VALIDI', { smallBlind: 0.5, bigBlind: 2 }],
    ['TEMPI_NON_VALIDI', { turnSeconds: 14 }], ['TEMPI_NON_VALIDI', { reserveSeconds: 90 }],
    ['TEMPI_NON_VALIDI', { reserveEvery: 5 }], ['TEMPI_NON_VALIDI', { raiseEvery: 7 }],
    ['BUYIN_NON_VALIDI', { minStack: 10 }], ['BUYIN_NON_VALIDI', { maxStack: 301 }], ['BUYIN_NON_VALIDI', { minStack: 200, maxStack: 100 }],
    ['ACCREDITO_FUORI_SCALA', { initialStacks: { [host]: 10000 } }], ['ACCREDITO_FUORI_SCALA', { initialStacks: { [host]: 19 } }],
    ['ACCREDITO_FUORI_SCALA', { maxStack: 50, initialStacks: { [host]: 51 } }],
    ['ACCREDITO_HOST_MANCANTE', { initialStacks: { [luca]: 50 } }], ['ACCREDITO_HOST_MANCANTE', { initialStacks: [] }],
    ['POSTI_ESAURITI', { maxSeats: 2, initialStacks: { [host]: 50, [luca]: 50, [anna]: 50 } }],
    ['ARENA_BLOCCATA', { arena: 'arena-inventata' }],
  ];
  for (const [atteso, cambio] of rifiuti)
    assert.throws(() => leggiTavolo({ ...base(), ...cambio }, host), codice(atteso), atteso + ' ' + JSON.stringify(cambio));
  for (const v of [20, '300', 125]) assert.equal(accredito(v, REGOLE_PRECEDENTI), Number(v) * 100);
});

/** Motore con orologio simulato e viste per giocatore. */
async function stanza(opzioni: Record<string, unknown>, chi = ['a', 'b']) {
  const { PrivateRoom } = await import('../game/private-room.js');
  const viste = new Map<string, TableView>(), avvisi: string[] = [];
  const room = new PrivateRoom({ code: 'AMICI1', hostId: 'a', buyIn: 1000, manualStart: true,
    clubBlinds: { smallBlind: 25, bigBlind: 50, ante: 0 },
    sendState: (id, v) => { viste.set(id, v); }, sendError: (id, _m, code) => { avvisi.push(id + ':' + code); }, ...opzioni });
  for (const id of chi) room.siediti(id, id, 20000);
  const t = () => viste.get('a')!;
  /** Chiude la mano in corso facendo passare tutti. */
  const passa = () => { let g = 0; while (room.handInProgress() && g++ < 9) room.azione(t().toActPlayerId!, ActionType.Fold); };
  return { room, viste, avvisi, t, passa };
}
const livelli = [{ smallBlind: 25, bigBlind: 50 }, { smallBlind: 50, bigBlind: 100 }, { smallBlind: 100, bigBlind: 200 }];

test('Amici: bui incrementali dalla mano successiva, prossimo cambio dichiarato, stop a 1/2', async () => {
  mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  const { room, t, passa } = await stanza({ progressione: { livelli, inizio: 0, ogni: 5 },
    tempi: { turno: 15, riserva: 0, ripristino: 10 } });
  try {
    assert.equal(t().blinds.bigBlind, 50);
    assert.deepEqual(t().privateTable!.raise!.next, { smallBlind: 50, bigBlind: 100, tra: 5 });
    room.avviaDaHost('a');
    mock.timers.tick(1500);
    const visti: number[] = [];
    for (let i = 0; i < 12; i++) {
      visti.push(t().blinds.bigBlind);
      const atteso = i < 10 ? 4 - i % 5 : null;
      assert.equal(t().privateTable!.raise!.next?.tra ?? null, atteso, 'mano ' + (i + 1));
      passa();
      // Fra una mano e l'altra il livello mostrato resta quello giocato.
      assert.equal(t().blinds.bigBlind, visti.at(-1));
      if (i === 4) assert.deepEqual(t().privateTable!.raise!.next, { smallBlind: 50, bigBlind: 100, tra: 0 });
      mock.timers.tick(6000);
    }
    assert.deepEqual(visti, [50, 50, 50, 50, 50, 100, 100, 100, 100, 100, 200, 200]);
    for (let i = 0; i < 8; i++) { passa(); mock.timers.tick(6000); }
    assert.equal(t().blinds.bigBlind, 200, 'oltre 1/2 non si sale');
  } finally { room.close(); mock.timers.reset(); }

  // Dopo un riavvio il livello discende dalle mani già concluse.
  mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  const ripreso = await stanza({ progressione: { livelli, inizio: 0, ogni: 5 }, mani: 7 });
  try {
    assert.equal(ripreso.t().blinds.bigBlind, 100);
    assert.deepEqual(ripreso.t().privateTable!.raise!.next, { smallBlind: 100, bigBlind: 200, tra: 3 });
  } finally { ripreso.room.close(); mock.timers.reset(); }
});

test('Amici: tempo scelto, riserva consumata solo per il tempo usato e ripristino a mani', async () => {
  mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  const { room, t, avvisi, passa } = await stanza({ progressione: { livelli, inizio: 0, ogni: 0 },
    tempi: { turno: 13, riserva: 15, ripristino: 10 } });
  try {
    room.avviaDaHost('a');
    mock.timers.tick(1500);
    const primo = t().toActPlayerId!;
    assert.equal(t().turnMillisLeft, 13_000);
    assert.equal(t().privateTable!.raise!.next, null, 'bui fissi: nessun cambio annunciato');
    mock.timers.tick(13_000);
    assert.equal(t().privateTable!.reserve!.active, true);
    assert.equal(t().toActPlayerId, primo, 'la riserva parte prima del fold');
    mock.timers.tick(6_000);
    room.holdCheckpoint(); room.resumeCheckpoint();
    assert.equal(t().turnMillisLeft, 9_000, 'il salvataggio non regala e non toglie tempo');
    room.azione(primo, ActionType.Call);
    assert.equal(t().privateTable!.reserve!.left[primo], 9);
    // Testa a testa: il buio chiude il giro e apre il flop, con il tempo intero.
    const altro = t().toActPlayerId!;
    mock.timers.tick(10_000);
    room.azione(altro, ActionType.Check);
    assert.equal(t().toActPlayerId, altro);
    assert.equal(t().turnMillisLeft, 13_000);
    passa();
    mock.timers.tick(6000);
    // Riserva residua, poi il server agisce da solo.
    while (t().toActPlayerId !== primo) room.azione(t().toActPlayerId!, ActionType.Call);
    mock.timers.tick(13_000);
    mock.timers.tick(8_999);
    assert.equal(t().toActPlayerId, primo);
    mock.timers.tick(1);
    assert(avvisi.includes(primo + ':TEMPO_SCADUTO'));
    assert.equal(t().privateTable!.reserve!.left[primo], 0);
    while (room.maniConcluse() < 10) { passa(); mock.timers.tick(6000); }
    assert.equal(t().privateTable!.reserve!.left[primo], 15, 'piena alla decima mano');
  } finally { room.close(); mock.timers.reset(); }
});

test('Amici: un assente salta la distribuzione e l’uscita prenotata non fa aspettare', async () => {
  mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  const { room, t, passa } = await stanza({ progressione: { livelli, inizio: 0, ogni: 0 },
    tempi: { turno: 25, riserva: 60, ripristino: 10 } }, ['a', 'b', 'c']);
  try {
    room.disconnetti('c');
    room.avviaDaHost('a');
    mock.timers.tick(1500);
    assert.equal(t().players.find(p => p.playerId === 'c')!.holeCardCount, 0);
    room.siediti('c', 'c', 99);
    assert.equal(t().players.find(p => p.playerId === 'c')!.stack, 20000, 'rientro senza un secondo accredito');
    passa();
    mock.timers.tick(6000);
    assert.equal(t().players.find(p => p.playerId === 'c')!.holeCardCount, 2);
    const chi = t().toActPlayerId!;
    room.prenotaUscita(chi);
    mock.timers.tick(400);
    assert.notEqual(t().toActPlayerId, chi);
    assert.deepEqual(t().privateTable!.leaving, [chi]);
  } finally { room.close(); mock.timers.reset(); }
});

test('Amici senza registro: stessi limiti, permessi e conti, nessuna chiamata al portafoglio', async () => {
  process.env.SUPABASE_URL = 'https://example.invalid';
  process.env.SUPABASE_PUBLISHABLE_KEY = 'test-only';
  process.env.MATCH_SERVER_SECRET = 'test-only-not-a-production-secret';
  const manager = await import('../game/club-room-manager.js');
  const { clubMemoria, reteMemoria } = await import('../game/club-memoria.js');
  const { ServerEvent } = await import('../game/protocol.js');
  const originali = { ...reteMemoria }, missioni = manager.clubEffects.recordMissionEvent, rete = globalThis.fetch;
  manager.clubEffects.recordMissionEvent = async () => 0;
  let chiamate = 0;
  globalThis.fetch = (async () => { chiamate++; throw new Error('Nessuna rete in questa prova'); }) as typeof fetch;
  const aperti: unknown[][] = [], chiusi: string[] = [], membri = new Set<string>([host, luca, anna]);
  Object.assign(reteMemoria, {
    authorize: async (u: string, c: string, m = false) => c === club && membri.has(u) && (!m || u === host),
    apri: async (...a: unknown[]) => { aperti.push(a); return 'MEM00' + aperti.length; },
    chiudi: async (c: string) => { chiusi.push(c); },
  });
  const viste = new Map<string, TableView>(), eventi: [string, string, any][] = [];
  const trasporto = { to: (id: string) => ({ emit: (e: string, d: any) => {
    eventi.push([id, e, d]); if (e === ServerEvent.TableState) viste.set(id, d); } }), sockets: { sockets: new Map() } };
  manager.configureClubRooms(trasporto as any, clubMemoria);
  try {
    const arene: string[] = [];
    const verifica = async (id: string) => { arene.push(id); if (id !== 'poker-lounge') throw Object.assign(new Error('no'), { code: 'ARENA_BLOCCATA' }); };
    await assert.rejects(() => manager.createClubRoom(host, host, 'Mario', { ...base(), arena: 'taranto' }, verifica), codice('ARENA_BLOCCATA'));
    await assert.rejects(() => manager.createClubRoom(luca, luca, 'Luca', { ...base(), initialStacks: { [luca]: 50 } }, verifica), codice('GESTORE_RICHIESTO'));
    await assert.rejects(() => manager.createClubRoom(host, host, 'Mario', { ...base(), initialStacks: { [host]: 50, [randomUUID()]: 50 } }, verifica), codice('CLUB_NON_AUTORIZZATO'));
    assert.equal(aperti.length, 0);
    const richiesta = { ...base(), maxSeats: 3, rakePercent: 6 };
    const code = await manager.createClubRoom(host, host, 'Mario', richiesta, verifica);
    assert.equal(await manager.createClubRoom(host, host, 'Mario', richiesta, verifica), code, 'stessa richiesta, stesso tavolo');
    await assert.rejects(() => manager.createClubRoom(host, host, 'Mario', { ...richiesta, rakePercent: 5 }, verifica), codice('RICHIESTA_RIUSATA'));
    await assert.rejects(() => manager.createClubRoom(host, host, 'Mario', { ...richiesta, requestId: randomUUID() }, verifica), codice('GIA_SEDUTO'));
    assert.equal(aperti.length, 1);

    const t = viste.get(host)!.privateTable!;
    assert.deepEqual([t.arena, t.tableName, t.turnSeconds, t.rakePercent, t.stackRange], ['poker-lounge', 'Friday Night', 15, 6, { min: 20, max: 300 }]);
    assert.deepEqual(viste.get(host)!.blinds, { smallBlind: 0.25, bigBlind: 0.5, ante: 0 });

    await assert.rejects(() => manager.joinClubRoom(anna, code, anna, 'Anna'), codice('ACCREDITO_ASSENTE'));
    await manager.joinClubRoom(luca, code, luca, 'Luca');
    assert.equal(viste.get(luca)!.players.find(p => p.playerId === luca)!.stack, 245);
    await manager.joinClubRoom('luca-2', code, luca, 'Luca');
    assert.equal(manager.clubRoomByCode(code)!.accountingStacks().length, 2, 'nessun doppio posto o accredito');
    const assegna = randomUUID();
    await manager.assignClub(host, code, anna, 80, assegna);
    await manager.assignClub(host, code, anna, 80, assegna);
    await assert.rejects(() => manager.assignClub(host, code, anna, 90, assegna), codice('RICHIESTA_RIUSATA'));
    await assert.rejects(() => manager.assignClub(host, code, luca, 90, randomUUID()), codice('GIOCATORE_GIA_SEDUTO'));
    assert.equal(manager.clubSummaries(club, { id: anna, gestore: false })[0]!.accredito, 80);
    const perLuca = manager.clubSummaries(club, { id: luca, gestore: false })[0]!;
    assert.equal(perLuca.giocatori!.find(g => g.userId === host)!.stack, undefined, 'lo stack altrui resta al gestore');
    assert.equal((perLuca as any).accrediti, undefined);
    await manager.joinClubRoom(anna, code, anna, 'Anna');
    membri.add(club);
    await assert.rejects(() => manager.assignClub(host, code, club, 50, randomUUID()), codice('POSTI_ESAURITI'));
    await assert.rejects(() => manager.startClub(luca), codice('GESTORE_RICHIESTO'));
    await manager.startClub(host);
    assert.equal(await manager.startClub(host), true, 'un secondo avvio non cambia nulla');
    await new Promise(r => setTimeout(r, 1600));
    assert.equal(manager.clubRoomByCode(code)!.handInProgress(), true);

    // A mano aperta: ricarica prenotata, uscita prenotata, nessuno stack toccato.
    const prima = manager.clubRoomByCode(code)!.accountingStacks();
    assert.deepEqual(await manager.reloadClub(host, code, anna, 100, randomUUID()), { stato: 'prenotata' });
    assert.deepEqual(manager.clubRoomByCode(code)!.accountingStacks(), prima);
    assert.deepEqual(await manager.removeFromClub(host, code, luca), 'prenotata');
    await assert.rejects(() => manager.removeFromClub(luca, code, anna), codice('GESTORE_RICHIESTO'));
    await assert.rejects(() => manager.removeFromClub(host, code, host), codice('HOST_NON_ALZABILE'));
    await assert.rejects(() => manager.closeClub(host, code), codice('MANO_IN_CORSO'));
    let guardia = 0;
    while (manager.clubRoomByCode(code)!.handInProgress() && guardia++ < 20) {
      const v = viste.get(host)!;
      await manager.actClub(v.toActPlayerId!, ActionType.Fold, undefined, randomUUID()).catch(() => {});
    }
    await new Promise(r => setTimeout(r, 60));
    const dopo = manager.clubRoomByCode(code)!;
    assert.equal(dopo.eSeduto(luca), false);
    assert(eventi.some(([, e, d]) => e === ServerEvent.TableClosed && d.codice === 'ALZATO_DAL_GESTORE'));
    const somma = (chi: { stack: number }[]) => chi.reduce((n, p) => n + p.stack, 0);
    const stackAnna = dopo.accountingStacks().find(s => s.playerId === anna)!.stack;
    assert(stackAnna >= 17900 && stackAnna <= 18100, 'ricarica applicata a fine mano');
    assert(somma(dopo.accountingStacks()) <= 10000 + 8000 + 10000 + 100);
    await assert.rejects(() => manager.joinClubRoom(luca, code, luca, 'Luca'), codice('ACCREDITO_ASSENTE'));
    assert.equal(await manager.closeClub(host, code), true);
    assert.deepEqual(chiusi, [code]);
    assert.equal(manager.clubRoomByCode(code), undefined);
    assert.equal(chiamate, 0, 'nessuna richiesta al servizio portafoglio');
    await assert.rejects(() => manager.joinClubRoom(anna, code, anna, 'Anna'), codice('TAVOLO_NON_DISPONIBILE'));
  } finally {
    await manager.stopClubRooms();
    Object.assign(reteMemoria, originali);
    manager.clubEffects.recordMissionEvent = missioni;
    globalThis.fetch = rete;
  }
});

