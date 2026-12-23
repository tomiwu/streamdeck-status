import { describe, expect, it } from "vitest";
import { type LoopDeps, parseLoop } from "./loop-parser.js";

const NOW = Date.parse("2026-12-23T12:00:00.000Z");
const MINUTE = 60 * 1000;

function deps(alivePids: number[]): LoopDeps {
  return { isAlive: (pid) => alivePids.includes(pid), now: () => NOW, staleAfterMs: 10 * MINUTE };
}

function statusText(fields: Record<string, unknown>): string {
  return JSON.stringify(fields);
}

function minutesAgo(minutes: number): string {
  return new Date(NOW - minutes * MINUTE).toISOString();
}

describe("parseLoop", () => {
  it("reports a healthy loop without alerts", () => {
    const files = {
      id: "a-loop",
      statusText: statusText({ state: "running", updatedAt: minutesAgo(1) }),
      pidText: "42\n",
    };
    const result = parseLoop(files, deps([42]));
    expect(result.loop).toMatchObject({
      id: "a-loop",
      state: "running",
      pid: 42,
      alive: true,
      stale: false,
    });
    expect(result.alerts).toEqual([]);
  });

  it("raises a crashed alert for a dead PID", () => {
    const files = {
      id: "a-loop",
      statusText: statusText({ state: "running", updatedAt: minutesAgo(1) }),
      pidText: "42",
    };
    const result = parseLoop(files, deps([]));
    expect(result.loop.alive).toBe(false);
    expect(result.alerts.map((alert) => alert.kind)).toEqual(["loop-crashed"]);
  });

  it("raises a stalled alert for an old timestamp", () => {
    const files = {
      id: "a-loop",
      statusText: statusText({ state: "running", pid: 7, updatedAt: minutesAgo(30) }),
      pidText: undefined,
    };
    const result = parseLoop(files, deps([7]));
    expect(result.loop.stale).toBe(true);
    expect(result.alerts.map((alert) => alert.kind)).toEqual(["loop-stalled"]);
  });

  it("treats a missing timestamp as stale", () => {
    const result = parseLoop(
      { id: "a-loop", statusText: statusText({ state: "running" }), pidText: "5" },
      deps([5]),
    );
    expect(result.loop.updatedAt).toBeNull();
    expect(result.alerts.map((alert) => alert.kind)).toEqual(["loop-stalled"]);
  });

  it("reads an epoch millisecond timestamp", () => {
    const files = {
      id: "a-loop",
      statusText: statusText({ state: "running", updatedAt: NOW - MINUTE }),
      pidText: "5",
    };
    expect(parseLoop(files, deps([5])).loop.updatedAt).toBe(minutesAgo(1));
  });

  it("treats an out of range timestamp as missing", () => {
    for (const updatedAt of [1e20, "9999999-01-01", Number.NaN]) {
      const files = { id: "a-loop", statusText: statusText({ updatedAt }), pidText: "5" };
      const result = parseLoop(files, deps([5]));
      expect(result.loop).toMatchObject({ updatedAt: null, stale: true });
    }
  });

  it("does not call a future timestamp stale", () => {
    const files = {
      id: "a-loop",
      statusText: statusText({ state: "running", updatedAt: minutesAgo(-5) }),
      pidText: "5",
    };
    expect(parseLoop(files, deps([5])).loop.stale).toBe(false);
  });

  it("raises both alerts for a dead and old loop", () => {
    const files = {
      id: "a-loop",
      statusText: statusText({ state: "running", updatedAt: minutesAgo(60) }),
      pidText: "5",
    };
    expect(parseLoop(files, deps([])).alerts).toHaveLength(2);
  });

  it("gives no alert for a loop that ended on purpose", () => {
    const files = {
      id: "a-loop",
      statusText: statusText({ state: "Done", updatedAt: minutesAgo(600) }),
      pidText: "5",
    };
    expect(parseLoop(files, deps([])).alerts).toEqual([]);
  });

  it("tolerates malformed JSON, a non-object and missing files", () => {
    for (const statusText of ["{broken", "[1]", "null", undefined]) {
      const result = parseLoop({ id: "a-loop", statusText, pidText: undefined }, deps([]));
      expect(result.loop).toMatchObject({ state: "unknown", pid: null, alive: false, stale: true });
      expect(result.alerts.map((alert) => alert.kind)).toEqual(["loop-stalled"]);
    }
  });

  it("ignores a bad PID", () => {
    const files = {
      id: "a-loop",
      statusText: statusText({ state: "running", pid: -3 }),
      pidText: "abc",
    };
    expect(parseLoop(files, deps([])).loop.pid).toBeNull();
  });

  it("uses the PID file before the PID in the JSON", () => {
    const files = { id: "a-loop", statusText: statusText({ pid: 9 }), pidText: " 8 " };
    expect(parseLoop(files, deps([8])).loop.pid).toBe(8);
  });

  it("uses a PID from the JSON as a string", () => {
    expect(
      parseLoop(
        { id: "a-loop", statusText: statusText({ pid: "9" }), pidText: undefined },
        deps([9]),
      ).loop.pid,
    ).toBe(9);
  });
});
