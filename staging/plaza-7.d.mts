import type { IncomingMessage, Server, ServerResponse } from 'node:http';

export function collaudo(origini: string[], volume?: {file:string;chiave:string;ripresa:boolean}, simulazioni?:boolean, conferma?:()=>Promise<void>): {
  canale: Server;
  permesso(req: IncomingMessage, res: ServerResponse): Promise<void>;
  chiudi(): Promise<void>;
  tenuta(id: string, token: string): Promise<{ modello: string; dorso: string | null } | undefined>;
  pronto(): boolean;
};
