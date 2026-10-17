import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  participationSender,
  createParticipationDelivery,
} from "../journey/participation-delivery.js";
import type { ParticipationEvent } from "../journey/participation.js";
const event: ParticipationEvent = {
  userId: "00000000-0000-4000-8000-000000000001",
  eventId: "social-v1:hand:user",
  handId: "hand",
  mode: "holdem",
  manualActions: 1,
  startedAt: "2026-10-12T10:00:00Z",
  endedAt: "2026-10-12T10:10:00Z",
};
const options = {
  endpoint: "https://example.invalid/functions/v1/social-progress",
  secret: "x".repeat(40),
};
const receipt = {
  eventId: event.eventId,
  userId: event.userId,
  duplicate: false,
  xpAwarded: 120,
};

test("Invio: POST autenticato e ricevuta correlata; niente cancellazione per falsi ack", async () => {
  let init: RequestInit | undefined;
  const fakeFetch: typeof fetch = async (_url, request) => {
    init = request;
    return Response.json(receipt);
  };
  assert.deepEqual(
    await participationSender({ ...options, fetch: fakeFetch })(event),
    { confirmed: true },
  );
  assert.equal(init?.method, "POST");
  assert.equal(init?.redirect, "error");
  assert.equal(
    (init?.headers as Record<string, string>)["x-match-server-secret"],
    options.secret,
  );
  assert.deepEqual(JSON.parse(String(init?.body)), event);
  assert.ok(init?.signal);
  for (const body of [
    {},
    { ...receipt, eventId: "other" },
    { ...receipt, userId: "other" },
    { ...receipt, xpAwarded: -1 },
    { ...receipt, xpAwarded: 1.5 },
    { ...receipt, duplicate: undefined },
  ]) {
    assert.deepEqual(
      await participationSender({
        ...options,
        fetch: async () => Response.json(body),
      })(event),
      { confirmed: false },
    );
  }
  assert.deepEqual(
    await participationSender({
      ...options,
      fetch: async () =>
        Response.json({ ...receipt, duplicate: true, xpAwarded: 0 }),
    })(event),
    { confirmed: true },
  );
  assert.deepEqual(
    await participationSender({
      ...options,
      fetch: async () => new Response("", { status: 503 }),
    })(event),
    { confirmed: false },
  );
  assert.throws(
    () =>
      participationSender({ ...options, endpoint: "http://example.invalid" }),
    /HTTPS/,
  );
  assert.throws(
    () => participationSender({ ...options, secret: "" }),
    /Segreto/,
  );
});

test("Worker: conferma persa dopo accredito, riavvio e replay idempotente senza perdita", async () => {
  const directory = mkdtempSync(join(tmpdir(), "pz-xp-delivery-"));
  const database = new Set<string>();
  let balance = 0;
  let loseAck = true;
  let failures = 0;
  const fakeFetch: typeof fetch = async (_url, request) => {
    const sent = JSON.parse(String(request?.body)) as ParticipationEvent;
    const duplicate = database.has(sent.eventId);
    if (!duplicate) {
      database.add(sent.eventId);
      balance += 120;
    }
    if (loseAck) throw new Error("Connessione persa dopo commit");
    return Response.json({
      ...receipt,
      duplicate,
      xpAwarded: duplicate ? 0 : 120,
    });
  };
  const deps = {
    ...options,
    directory,
    fetch: fakeFetch,
    onFailure: () => {
      failures++;
    },
  };
  let worker = createParticipationDelivery(deps);
  try {
    await worker.flush();
    worker.enqueue(event);
    await worker.flush();
    assert.equal(balance, 120);
    assert.equal(worker.pending(), 1);
    assert.equal(failures, 1);
    await worker.stop();
    assert.throws(() => worker.enqueue(event), /arrestato/);
    loseAck = false;
    worker = createParticipationDelivery(deps);
    await worker.flush();
    assert.equal(balance, 120);
    assert.equal(worker.pending(), 0);
  } finally {
    await worker.stop();
    rmSync(directory, { recursive: true, force: true });
  }
});

test("Worker: flush concorrenti non producono invii simultanei", async () => {
  const directory = mkdtempSync(join(tmpdir(), "pz-xp-serial-"));
  let release!: () => void;
  let calls = 0;
  const barrier = new Promise<void>((resolve) => {
    release = resolve;
  });
  const worker = createParticipationDelivery({
    ...options,
    directory,
    onFailure: () => {},
    fetch: async () => {
      calls++;
      await barrier;
      return Response.json(receipt);
    },
  });
  try {
    await worker.flush();
    worker.enqueue(event);
    const first = worker.flush(),
      second = worker.flush();
    assert.equal(first, second);
    assert.equal(calls, 1);
    release();
    await first;
    assert.equal(worker.pending(), 0);
  } finally {
    release();
    await worker.stop();
    rmSync(directory, { recursive: true, force: true });
  }
});
