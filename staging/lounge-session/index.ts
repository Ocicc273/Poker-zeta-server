// Solo sandbox. Nessun endpoint browser, né CORS. Non installata automaticamente.
import { createClient } from 'jsr:@supabase/supabase-js@2.110.8';
import { timingSafeEqual } from 'node:crypto';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { autoRefreshToken: false, persistSession: false },
});
const bytes = (s: string) => new TextEncoder().encode(s);
const segreto = bytes(Deno.env.get('PZ_LOUNGE_TEST_SECRET') ?? '');
Deno.serve(async (req: Request) => {
  if (req.method !== 'POST' || Deno.env.get('PZ_LOUNGE_SANDBOX') !== '1')
    return new Response(null, { status: 404 });
  const header = bytes(req.headers.get('x-match-server-secret') ?? '');
  if (segreto.length < 32 || header.length !== segreto.length || !timingSafeEqual(header, segreto))
    return new Response(null, { status: 401 });
  try {
    const testo = await req.text();
    if (testo.length > 131072) return new Response(null, { status: 413 });
    const { azione, nodo, dati } = JSON.parse(testo);
    if (!['apri', 'salva'].includes(azione)) return new Response(null, { status: 400 });
    const { data, error } = await db.rpc('pz_lounge_7', { azione, nodo, dati });
    if (error) {
      if (error.code === 'P0001' || error.code === '23505')
        return Response.json({ errore: error.message === 'saldo' ? 'saldo' : 'rifiuto' }, { status: 409 });
      return new Response(null, { status: 503 });
    }
    return Response.json(data);
  } catch {
    return new Response(null, { status: 503 });
  }
});
