export function avversariLocali(v: NodeJS.ProcessEnv) {
  if (!v.PZ_LOUNGE_BOT_7) return false;
  if (v.PZ_LOUNGE_BOT_7 !== 'practice' || v.PZ_LOUNGE_7 !== 'practice')
    throw Error('Avversari automatici consentiti soltanto in allenamento.');
  return true;
}
