import {
  realpathSync,
  closeSync,
  constants,
  fstatSync,
  lstatSync,
  mkdirSync,
  openSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from 'node:fs';
import { randomBytes } from 'node:crypto';
import { isAbsolute, join } from 'node:path';

// Volume esclusivo della sala di prova. Mai aprire database del processo ufficiale.
// L'assenza del mount e un ripristino incompleto devono fermare l'avvio.
export function archivi7(radice: string, inizializza: boolean) {
  if (!isAbsolute(radice) || realpathSync(radice) !== radice || !lstatSync(radice).isDirectory())
    throw Error('Cartella di staging non disponibile.');
  const cartella = join(radice, 'sala-7'),
    firma = join(cartella, 'identita');
  if (inizializza && !readdirSync(radice).includes('sala-7')) {
    mkdirSync(cartella, { mode: 0o700 });
    writeFileSync(firma, randomBytes(48).toString('base64url'), { flag: 'wx', mode: 0o600 });
  }
  const stat = lstatSync(cartella);
  if (!stat.isDirectory() || (stat.mode & 0o077) !== 0 || stat.uid !== process.getuid?.())
    throw Error('La cartella del collaudo deve essere privata.');
  const fd = openSync(firma, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  let chiave: string;
  try {
    const file = fstatSync(fd);
    if (
      !file.isFile() ||
      file.nlink !== 1 ||
      file.uid !== stat.uid ||
      file.size !== 64 ||
      (file.mode & 0o077) !== 0
    )
      throw Error('Identità del nodo assente o non protetta.');
    chiave = readFileSync(fd, 'ascii');
    if (!/^[a-zA-Z0-9_-]{64}$/.test(chiave)) throw Error('Identità del nodo non valida.');
  } finally {
    closeSync(fd);
  }
  const dati = readdirSync(cartella);
  const ripresa = dati.includes('plaza.sqlite') && dati.includes('lounge.sqlite');
  if (!ripresa && (!inizializza || dati.length !== 1)) throw Error('Ripresa incompleta della sala di prova.');
  return { lounge: join(cartella, 'lounge.sqlite'), file: join(cartella, 'plaza.sqlite'), chiave, ripresa };
}

export type Replica = Awaited<ReturnType<typeof import('./postgres7.js').remoto7>>;
export let cartellaProva: ReturnType<typeof archivi7> | undefined;
export let copia: Replica | undefined;
export function collega(v: ReturnType<typeof archivi7>, remoto?: Replica) {
  cartellaProva = v;
  copia = remoto;
}
