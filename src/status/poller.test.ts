import { describe, expect, it } from "vitest";
import { FakeTimers } from "../deck/fakes.js";
import { StatusPoller } from "./poller.js";
import type { StatusSnapshot, StatusSource } from "./types.js";

const snapshotOf = (generatedAt: string): StatusSnapshot => ({
  version: 1,
  generatedAt,
  bots: [],
  loops: [],
  alerts: [],
});

class ScriptedSource implements StatusSource {
  reads = 0;
  constructor(private readonly results: (StatusSnapshot | Error | string)[]) {}

  async read(): Promise<StatusSnapshot> {
    const result = this.results[Math.min(this.reads, this.results.length - 1)];
    this.reads += 1;
    if (result instanceof Error) throw result;
    if (typeof result === "string") throw result;
    return result as StatusSnapshot;
  }
}

const flush = () => new Promise<void>((resolve) => setImmediate(resolve));

function setup(results: (StatusSnapshot | Error | string)[]) {
  const timers = new FakeTimers();
  const source = new ScriptedSource(results);
  const seen: string[] = [];
  const log: string[] = [];
  const poller = new StatusPoller(source, timers, {
    intervalMs: 30_000,
    onSnapshot: (s) => seen.push(s.generatedAt),
    log: (m) => log.push(m),
  });
  return { timers, source, seen, log, poller };
}

describe("StatusPoller", () => {
  it("reads at once and then at each interval", async () => {
    const { timers, source, seen, poller } = setup([snapshotOf("t1"), snapshotOf("t2")]);
    poller.start();
    await flush();
    expect(seen).toEqual(["t1"]);
    timers.advance(29_999);
    await flush();
    expect(source.reads).toBe(1);
    timers.advance(1);
    await flush();
    expect(seen).toEqual(["t1", "t2"]);
  });

  it("logs a failed read and reads again later", async () => {
    const { timers, seen, log, poller } = setup([new Error("offline"), snapshotOf("t2")]);
    poller.start();
    await flush();
    expect(log).toEqual(["Status read failed: offline"]);
    timers.advance(30_000);
    await flush();
    expect(seen).toEqual(["t2"]);
  });

  it("logs a failure that is not an Error, without a secret", async () => {
    const token = `ghp${"_"}${"b".repeat(36)}`;
    const { log, poller } = setup([`token ${token}`]);
    poller.start();
    await flush();
    expect(log.join()).not.toContain(token);
  });

  it("stops: clears the timer and drops a read that is in progress", async () => {
    const { timers, seen, poller } = setup([snapshotOf("t1")]);
    poller.start();
    poller.stop();
    await flush();
    expect(seen).toEqual([]);
    expect(timers.pendingCount).toBe(0);
  });
});
