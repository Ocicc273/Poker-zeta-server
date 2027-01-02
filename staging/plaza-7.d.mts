import type { IncomingMessage, Server, ServerResponse } from 'node:http';

export function collaudo(origini: string[], volume?: {file:string;chiave:string;ripresa:boolean}, simulazioni?:boolean, conferma?:()=>Promise<void>, fonte?: undefined, senzaFeed?:boolean): {
  canale: Server;
  permesso(req: IncomingMessage, res: ServerResponse): Promise<void>;
  chiudi: (()=>Promise<void>) & {individuale?:{richiesta:(u:string,d:any)=>any};sportL2?:{consulta:unknown;sala?:unknown;aggiorna:()=>Promise<void>};cassa?:{leggi:(u:string)=>number;pausa:(u:string)=>number}};
  dorsoPubblico(id: string): Promise<string | null>;
  visieraPubblica(id: string, modello: string): Promise<boolean>;
  tenuta(id: string, token: string): Promise<{ modello: string; dorso: string | null; visiera?: boolean } | undefined>;
  pronto(): boolean;
};

export function laterali(a:number,b:number,c:number,pp:number,tre:number): {pari:number;trio:number;pp:number;tre:number};
export function giochiVisita(io: import('socket.io').Server, db: import('node:sqlite').DatabaseSync, isolata?: boolean): {
  scheda?: {condivisa:(id:string,area:string,sala:string,mano:string)=>void,salotto:(id:string,dato:unknown)=>{id:string;saldo:number;prezzo:number;abilitato:boolean},opera:(id:string,permanente:boolean,dati:unknown)=>{nome:string;modello:string;dorso:{dorso:string|null};visiera:{modelli:string[]}},attesta:(id:string,cosa:string)=>void,dorso:(id:string)=>string|null,visiera:(id:string,modello:string)=>Promise<boolean>,modello:(id:string)=>string};
  cassa: { leggi(id:string):number; pausa(id:string):number; storico(id:string):unknown[] };
  solo: { richiesta(id:string, dati:unknown):unknown; manutenzione():boolean };
  chiudi():void;
  modelli:string[];
  posto(id:string, modello:unknown):Promise<{ticket:string}>;
};
export function retePrivata(opzioni: {
  db: import('node:sqlite').DatabaseSync;
  origine: string;
  archivio: string;
  cerca: (alias:string) => string;
  nome: (utente:string) => string|undefined;
}): {
  canale: Server;
  comitiva(utente:string, dati:unknown): unknown;
  permesso(utente:string, dati:unknown): Promise<unknown>;
  pronto():boolean;
  scollega(id:string): void;
  chiudi(): Promise<void>;
};
