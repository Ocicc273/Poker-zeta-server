import { createHash, randomUUID } from "node:crypto";
import {
  mkdirSync,
  openSync,
  closeSync,
  writeFileSync,
  fsyncSync,
  renameSync,
  readFileSync,
  readdirSync,
  unlinkSync,
  existsSync,
} from "node:fs";
import { isAbsolute, join } from "node:path";
import type { ParticipationEvent } from "./participation.js";
/** Richiede un percorso persistente esplicito. Nessun fallback silenzioso a /tmp. */
export class ParticipationOutbox {
  private draining = false;
  constructor(private readonly directory: string) {
    if (!isAbsolute(directory))
      throw new Error("Directory persistente assoluta richiesta");
    mkdirSync(directory, { recursive: true, mode: 0o700 });
  }
  private syncDirectory() {
    const fd = openSync(this.directory, "r");
    try {
      fsyncSync(fd);
    } finally {
      closeSync(fd);
    }
  }
  enqueue(event: ParticipationEvent) {
    const hash = createHash("sha256")
      .update(event.userId + "\0" + event.eventId)
      .digest("hex");
    const path = join(this.directory, hash + ".json");
    const content = JSON.stringify(event);
    if (existsSync(path)) {
      if (readFileSync(path, "utf8") !== content)
        throw new Error("Evento outbox in conflitto");
      return;
    }
    const temp = join(this.directory, hash + "." + randomUUID() + ".tmp");
    const fd = openSync(temp, "wx", 0o600);
    try {
      writeFileSync(fd, content);
      fsyncSync(fd);
    } finally {
      closeSync(fd);
    }
    renameSync(temp, path);
    this.syncDirectory();
  }
  /** Un solo worker per directory; ack soltanto dopo ricevuta server verificata. */
  async drain(
    send: (event: ParticipationEvent) => Promise<{ confirmed: boolean }>,
  ): Promise<number> {
    if (this.draining) return 0;
    this.draining = true;
    let delivered = 0;
    try {
      for (const file of readdirSync(this.directory).filter((f) =>
        /^[a-f0-9]{64}\.json$/.test(f),
      )) {
        const path = join(this.directory, file);
        const event = JSON.parse(
          readFileSync(path, "utf8"),
        ) as ParticipationEvent;
        const receipt = await send(event);
        if (!receipt.confirmed) break;
        unlinkSync(path);
        this.syncDirectory();
        delivered++;
      }
      return delivered;
    } finally {
      this.draining = false;
    }
  }
  pending() {
    return readdirSync(this.directory).filter((f) =>
      /^[a-f0-9]{64}\.json$/.test(f),
    ).length;
  }
}
