import type { IncomingMessage, Server, ServerResponse } from 'node:http';

export function collaudo(origini: string[], volume?: {file:string;chiave:string;ripresa:boolean}, simulazioni?:boolean): {
  canale: Server;
  permesso(req: IncomingMessage, res: ServerResponse): Promise<void>;
  chiudi(): Promise<void>;
  pronto(): boolean;
};
