import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ParticipationTracker } from "../journey/participation.js";
import { ParticipationOutbox } from "../journey/participation-outbox.js";
const facts = {
  userId: "00000000-0000-4000-8000-000000000001",
  handId: "session-uuid:hand-uuid",
  mode: "holdem" as const,
  startedAt: 1000000,
};
test("Partecipazione: AFK zero, azione valida richiesta, fold/all-in non perdono attese fisiologiche", () => {
  assert.equal(new ParticipationTracker(facts).finish(1060000), null);
  const manual = new ParticipationTracker(facts);
  manual.acceptedManualAction();
  const event = manual.finish(1060000)!;
  assert.equal(event.manualActions, 1);
  assert.equal(Date.parse(event.endedAt) - Date.parse(event.startedAt), 60000);
  assert.equal(manual.finish(1060000), null);
  const timed = new ParticipationTracker(facts);
  timed.acceptedManualAction();
  timed.timeout(1030000);
  assert.equal(Date.parse(timed.finish(1060000)!.endedAt), 1030000);
});
test("Outbox: persistita prima della conferma, riavvio, retry con lo stesso ID e ack duplicato", async () => {
  const dir = mkdtempSync(join(tmpdir(), "pz-xp-test-"));
  try {
    const tracker = new ParticipationTracker(facts);
    tracker.acceptedManualAction();
    const e = tracker.finish(1060000)!;
    let out = new ParticipationOutbox(dir);
    out.enqueue(e);
    out.enqueue(e);
    assert.equal(out.pending(), 1);
    assert.throws(() => out.enqueue({ ...e, manualActions: 99 }), /conflitto/);
    await assert.rejects(
      out.drain(async () => {
        throw new Error("rete non disponibile");
      }),
    );
    out = new ParticipationOutbox(dir);
    assert.equal(out.pending(), 1);
    await out.drain(async () => ({ confirmed: false }));
    assert.equal(out.pending(), 1);
    let sent: any;
    assert.equal(
      await out.drain(async (event) => {
        sent = event;
        return { confirmed: true };
      }),
      1,
    );
    assert.deepEqual(sent, e);
    assert.equal(out.pending(), 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
