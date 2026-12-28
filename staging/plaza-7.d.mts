import type { IncomingMessage, Server, ServerResponse } from 'node:http';

export function collaudo(origini: string[], volume?: {file:string;chiave:string;ripresa:boolean}, simulazioni?:boolean, conferma?:()=>Promise<void>): {
  canale: Server;
  permesso(req: IncomingMessage, res: ServerResponse): Promise<void>;
  chiudi: (()=>Promise<void>) & {individuale?:{richiesta:(u:string,d:any)=>any};sportL2?:{consulta:unknown;aggiorna:()=>Promise<void>};cassa?:{leggi:(u:string)=>number;pausa:(u:string)=>number}};
  tenuta(id: string, token: string): Promise<{ modello: string; dorso: string | null } | undefined>;
  pronto(): boolean;
};

export function laterali(a:number,b:number,c:number,pp:number,tre:number): {pari:number;trio:number;pp:number;tre:number};
