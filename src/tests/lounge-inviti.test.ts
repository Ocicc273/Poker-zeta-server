import test from 'node:test';
import assert from 'node:assert/strict';
import { base, ambiente, richiesta } from './lounge.test.js';
import { catalogo, durataInvito, regole } from '../lounge/regole.js';

const riservata = { ...base, numero: 4 as const, privata: true, soloInvitati: true as const };
test('Lounge · inviti ammessi solo con supporto del server, senza denaro e su tavoli privati', () => {
  assert.equal(catalogo(false).secondiInvito, 120);
  assert.equal(catalogo(true).secondiInvito, undefined);
  assert.throws(() => regole({ ...base, soloInvitati: true }, false));
  assert.throws(() => regole({ ...riservata, valuta: 'z_coins' }, true));
  assert.throws(() => regole(riservata, true));
  assert.equal(regole({ ...base, privata: true }, false).soloInvitati, undefined);
});
test('Lounge · codice inoltrato e autorizzazione scaduta non consentono di consultare né sedersi', async () => {
  const { sala, persone: p, invia, v, passa } = ambiente();
  const id = await invia(0, { tipo: 'crea', regole: riservata, importo: 3400 });
  const codice = v(0).codice!,
    per = p[1]!.id,
    autorizza = { tipo: 'autorizza', id, per };
  const siedi = { tipo: 'siedi', id, codice, importo: 4000 };
  assert.throws(() => sala.dettaglio(per, { codice }));
  await assert.rejects(invia(1, siedi));
  await assert.rejects(invia(0, { ...autorizza, importo: 4000 }));
  await assert.rejects(invia(0, { ...autorizza, per: p[0]!.id }));
  const r = { ...autorizza, richiesta: richiesta() };
  await invia(0, r);
  await invia(0, r);
  assert.equal(v(0).inviti?.length, 1);
  assert.equal(sala.dettaglio(per, { codice }).id, id);
  assert.throws(() => sala.dettaglio(p[2]!.id, { codice }));
  assert.throws(() => sala.vista(per, id));
  await assert.rejects(invia(2, siedi));
  await passa(durataInvito);
  assert.equal(v(0).inviti?.length, 0);
  await assert.rejects(invia(1, siedi));
  assert.equal(v(0).posti[0]!.stack, 3400);
});
test('Lounge · revoca tra riepilogo e buy-in, consenso personale, deleghe cancellate al cambio host', async () => {
  const { sala, persone: p, invia, v } = ambiente();
  const id = await invia(0, { tipo: 'crea', regole: riservata, importo: 3000 });
  const codice = v(0).codice!,
    per = p[1]!.id,
    autorizza = { tipo: 'autorizza', id, per };
  const siedi = { tipo: 'siedi', id, codice, importo: 7135 };
  await invia(0, autorizza);
  const riferimento = v(0).inviti![0]!.riferimento;
  const revoca = { tipo: 'revoca', id, riferimento };
  assert.equal(sala.dettaglio(per, { codice }).presenti, 1);
  await invia(0, revoca);
  await assert.rejects(invia(1, siedi));
  await invia(0, autorizza);
  await assert.rejects(invia(0, revoca));
  await assert.rejects(invia(1, { ...siedi, importo: 1 }));
  assert.equal(v(0).inviti!.length, 1);
  await invia(1, siedi);
  assert.equal(v(0).inviti!.length, 0);
  assert.equal(v(1).codice, undefined);
  assert.equal(v(1).inviti, undefined);
  assert.deepEqual(
    v(1).posti.map((p) => p.stack),
    [3000, 7135],
  );
  await assert.rejects(invia(1, { ...autorizza, per: p[2]!.id }));
  await invia(0, { ...autorizza, per: p[2]!.id });
  await invia(0, { tipo: 'esci', id });
  assert.equal(v(1).host, per);
  assert.equal(v(1).codice, codice);
  assert.deepEqual(v(1).inviti, []);
  await assert.rejects(invia(2, siedi));
});
test('Lounge · ammissione contemporanea di due invitati all’ultimo posto', async () => {
  const { persone: p, invia, v } = ambiente();
  const id = await invia(0, { tipo: 'crea', regole: { ...riservata, posti: 2 }, importo: 6100 });
  const codice = v(0).codice!;
  for (const persona of p.slice(1, 3)) await invia(0, { tipo: 'autorizza', id, per: persona.id });
  const esiti = await Promise.allSettled(
    [1, 2].map((i) => invia(i, { tipo: 'siedi', id, codice, importo: 4000 })),
  );
  assert.equal(esiti.filter((e) => e.status === 'fulfilled').length, 1);
  assert.equal(v(0).posti.length, 2);
  assert.equal(
    v(0).posti.reduce((somma, p) => somma + p.stack, 0),
    10100,
  );
});
