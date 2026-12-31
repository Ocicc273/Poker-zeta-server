import { createParticipationDelivery } from './participation-delivery.js';
import { ParticipationObserver } from './participation-observer.js';
import type { ParticipationEvent } from './participation.js';
export const socialEnabled = () => process.env.SOCIAL_XP_V1_ENABLED === 'true';
let delivery: ReturnType<typeof createParticipationDelivery> | undefined;
export function socialParticipation(mode: ParticipationEvent['mode']): ParticipationObserver | undefined {
  if (!socialEnabled()) return undefined;
  delivery ??= createParticipationDelivery({
    endpoint: `${process.env.SUPABASE_URL ?? ''}/functions/v1/social-progress`,
    secret: process.env.MATCH_SERVER_SECRET ?? '',
    directory: process.env.SOCIAL_XP_OUTBOX_DIR ?? '',
    onFailure: reason => console.error(`Social Progress: ${reason}; eventi non confermati conservati`),
  });
  return new ParticipationObserver(mode, event => delivery!.enqueue(event),
    () => console.error('Social Progress: errore scrittura; intervallo da ritentare'));
}
export async function stopSocialParticipation() {
  if (!delivery) return;
  await delivery.flush();
  await delivery.stop();
}

export function enqueueSocialEvent(event: ParticipationEvent): boolean {
  if (!socialEnabled()) return false;
  socialParticipation(event.mode);
  delivery!.enqueue(event);
  return true;
}
