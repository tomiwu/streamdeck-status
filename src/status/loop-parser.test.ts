import { describe, expect, it } from "vitest";
import { DEFAULT_RECENT_WINDOW_MS, type LoopDeps, parseLoop } from "./loop-parser.js";

const NOW = Date.parse("2026-12-23T12:00:00.000Z");
const MINUTE = 60 * 1000;

function deps(alivePids: number[]): LoopDeps {
  return {
    isAlive: (pid) => alivePids.includes(pid),
    now: () => NOW,
    staleAfterMs: 10 * MINUTE,
    recentWindowMs: DEFAULT_RECENT_WINDOW_MS,
  };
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
      expect(result.alerts).toEqual([]);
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

describe("loop fields", () => {
  it("reads phase when state is missing or empty", () => {
    for (const state of [undefined, " "]) {
      const files = {
        id: "a-loop",
        statusText: statusText({ state, phase: "Reviewer" }),
        pidText: "5",
      };
      expect(parseLoop(files, deps([5])).loop.state).toBe("reviewer");
    }
  });

  it("prefers state to phase", () => {
    const files = {
      id: "a-loop",
      statusText: statusText({ state: "running", phase: "implementer" }),
      pidText: "5",
    };
    expect(parseLoop(files, deps([5])).loop.state).toBe("running");
  });

  it.each(["updatedAt", "updated_at", "last_progress_at"])("reads the time from %s", (key) => {
    const files = { id: "a-loop", statusText: statusText({ [key]: minutesAgo(2) }), pidText: "5" };
    expect(parseLoop(files, deps([5])).loop.updatedAt).toBe(minutesAgo(2));
  });

  it("uses the first valid time", () => {
    const files = {
      id: "a-loop",
      statusText: statusText({ updatedAt: "bad", updated_at: minutesAgo(3), last_progress_at: 1 }),
      pidText: "5",
    };
    expect(parseLoop(files, deps([5])).loop.updatedAt).toBe(minutesAgo(3));
  });
});

describe("loop alerts", () => {
  function alertKinds(
    fields: Record<string, unknown>,
    pidText: string | undefined,
    alive: number[],
  ) {
    const result = parseLoop(
      { id: "a-loop", statusText: statusText(fields), pidText },
      deps(alive),
    );
    return result.alerts.map((alert) => alert.kind);
  }

  it.each(["done", "complete", "completed", "stopped", "idle"])(
    "gives no alert for the finished state %s",
    (phase) => {
      expect(alertKinds({ phase, updated_at: minutesAgo(30) }, "5", [])).toEqual([]);
    },
  );

  it("gives no alert for a dead loop older than the recent window", () => {
    expect(alertKinds({ phase: "reviewer", updated_at: minutesAgo(25 * 60) }, "5", [])).toEqual([]);
  });

  it("gives no alert for a dead loop without a time", () => {
    expect(alertKinds({ state: "running" }, "5", [])).toEqual([]);
  });

  it("raises a crashed alert for a loop that died in the recent window", () => {
    expect(alertKinds({ phase: "implementer", updated_at: minutesAgo(5) }, "5", [])).toEqual([
      "loop-crashed",
    ]);
  });

  it("raises a stalled alert for a live loop with an old time, also outside the window", () => {
    expect(alertKinds({ phase: "reviewer", updated_at: minutesAgo(48 * 60) }, "5", [5])).toEqual([
      "loop-stalled",
    ]);
  });

  it("gives no alert for a loop without a PID and without an active state", () => {
    expect(alertKinds({ updated_at: minutesAgo(30) }, undefined, [])).toEqual([]);
  });

  it("raises a stalled alert for a recent active loop without a PID", () => {
    expect(alertKinds({ phase: "reviewer", updated_at: minutesAgo(30) }, undefined, [])).toEqual([
      "loop-stalled",
    ]);
  });

  it("uses the recent window from the dependencies", () => {
    const files = {
      id: "a-loop",
      statusText: statusText({ state: "running", updatedAt: minutesAgo(5) }),
      pidText: "5",
    };
    const result = parseLoop(files, { ...deps([]), recentWindowMs: MINUTE });
    expect(result.alerts).toEqual([]);
  });

  it("has a default recent window of 24 hours", () => {
    expect(DEFAULT_RECENT_WINDOW_MS).toBe(24 * 60 * MINUTE);
  });
});
