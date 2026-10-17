import { ParticipationOutbox } from "./participation-outbox.js";
import type { ParticipationEvent } from "./participation.js";

interface DeliveryOptions {
  endpoint: string;
  secret: string;
  fetch?: typeof fetch;
  timeoutMs?: number;
}

/** Conferma correlata all'evento: un semplice HTTP 200 non basta a cancellarlo. */
export function participationSender(options: DeliveryOptions) {
  const endpoint = new URL(options.endpoint);
  if (
    endpoint.protocol !== "https:" ||
    endpoint.username ||
    endpoint.password
  ) {
    throw new Error("Endpoint Social Progress HTTPS richiesto");
  }
  if (options.secret.length < 32)
    throw new Error("Segreto Social Progress non valido");
  const request = options.fetch ?? fetch;
  return async (event: ParticipationEvent): Promise<{ confirmed: boolean }> => {
    const response = await request(endpoint, {
      method: "POST",
      redirect: "error", // Mai inoltrare il segreto a una destinazione di redirect.
      headers: {
        "Content-Type": "application/json",
        "x-match-server-secret": options.secret,
      },
      body: JSON.stringify(event),
      signal: AbortSignal.timeout(options.timeoutMs ?? 8000),
    });
    if (!response.ok) return { confirmed: false };
    const receipt: unknown = await response.json();
    if (!receipt || typeof receipt !== "object") return { confirmed: false };
    const r = receipt as Record<string, unknown>;
    return {
      confirmed:
        r.eventId === event.eventId &&
        r.userId === event.userId &&
        typeof r.duplicate === "boolean" &&
        Number.isSafeInteger(r.xpAwarded) &&
        Number(r.xpAwarded) >= 0,
    };
  };
}

interface WorkerOptions extends DeliveryOptions {
  directory: string;
  retryMs?: number;
  onFailure: (reason: "delivery" | "storage") => void;
}

/** Modulo non avviato dall'app: il collegamento richiede il passaggio coordinato dai vecchi XP. */
export function createParticipationDelivery(options: WorkerOptions) {
  const outbox = new ParticipationOutbox(options.directory);
  const send = participationSender(options);
  const retryMs = options.retryMs ?? 15000;
  if (!Number.isSafeInteger(retryMs) || retryMs < 1000)
    throw new Error("Intervallo retry non valido");
  let stopped = false;
  let running: Promise<void> | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const report = (reason: "delivery" | "storage") => {
    // Anche un logger difettoso non deve interrompere il poker o produrre rejection non gestite.
    try {
      options.onFailure(reason);
    } catch {
      /* Il dato resta nell'outbox. */
    }
  };
  const flush = (): Promise<void> => {
    if (running) return running;
    if (stopped) return Promise.resolve();
    running = (async () => {
      try {
        await outbox.drain(async (event) => {
          const receipt = await send(event);
          if (!receipt.confirmed) report("delivery");
          return receipt;
        });
      } catch {
        report("delivery");
      }
    })().finally(() => {
      running = undefined;
    });
    return running;
  };
  const schedule = () => {
    if (stopped) return;
    timer = setTimeout(() => {
      void flush().then(schedule);
    }, retryMs);
    timer.unref();
  };
  // Ritenta anche gli eventi rimasti su disco prima dell'avvio del processo.
  void flush().then(schedule);
  return {
    enqueue(event: ParticipationEvent) {
      if (stopped) throw new Error("Invio Social Progress arrestato");
      try {
        outbox.enqueue(event);
      } catch (error) {
        report("storage");
        throw error;
      }
      void flush();
    },
    flush,
    pending: () => outbox.pending(),
    async stop() {
      stopped = true;
      if (timer) clearTimeout(timer);
      await running;
      // Gli eventi non confermati rimangono su disco, recuperabili al prossimo avvio.
    },
  };
}
