// L’identità e il solo controllo dei livelli richiedono esclusivamente
// l’indirizzo e la chiave pubblicabile. I segreti di scrittura restano in env.
export function required(name: string): string {
  const value = process.env[name];
  if (!value || value.trim() === '') {
    throw new Error(
      `Variabile d'ambiente mancante: ${name}. ` + `Impostala nelle Variables del servizio su Railway.`,
    );
  }
  return value.trim();
}

export const lettura = {
  SUPABASE_URL: required('SUPABASE_URL'),
  SUPABASE_PUBLISHABLE_KEY: required('SUPABASE_PUBLISHABLE_KEY'),
} as const;
