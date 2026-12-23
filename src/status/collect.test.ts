import { describe, expect, it } from "vitest";
import { collectSnapshot } from "./collect.js";
import { fakeGithubToken, memoryFs } from "./fakes.js";

const NOW = Date.parse("2026-12-23T12:00:00.000Z");
const FRESH = "2026-12-23T11:59:00.000Z";
const OLD = "2026-12-23T08:00:00.000Z";

function options(files: Record<string, string>, alive: number[] = []) {
  return { fs: memoryFs(files), isAlive: (pid: number) => alive.includes(pid), now: () => NOW };
}

describe("collectSnapshot", () => {
  it("collects bots and loops in sorted order", async () => {
    const snapshot = await collectSnapshot(
      options(
        {
          "/workspace/bot-status/b.md": "---\nstate: waiting-input\n---\nNeeds an answer",
          "/workspace/bot-status/a.md": "---\nstate: working\n---\nBusy",
          "/workspace/bot-status/notes.txt": "ignored",
          "/workspace/x-state/x-loop.status.json": JSON.stringify({
            state: "running",
            updatedAt: FRESH,
          }),
          "/workspace/x-state/x-loop.pid": "11",
          "/workspace/other/y-loop.status.json": "{}",
        },
        [11],
      ),
    );
    expect(snapshot.generatedAt).toBe("2026-12-23T12:00:00.000Z");
    expect(snapshot.bots.map((bot) => [bot.id, bot.waiting])).toEqual([
      ["a", false],
      ["b", true],
    ]);
    expect(snapshot.loops).toHaveLength(1);
    expect(snapshot.loops[0]).toMatchObject({ id: "x-loop", alive: true, stale: false });
    expect(snapshot.alerts).toEqual([]);
  });

  it("raises alerts for a dead PID and a stale timestamp", async () => {
    const snapshot = await collectSnapshot(
      options({
        "/workspace/x-state/x-loop.status.json": JSON.stringify({
          state: "running",
          updatedAt: OLD,
        }),
        "/workspace/x-state/x-loop.pid": "11",
      }),
    );
    expect(snapshot.alerts.map((alert) => alert.kind).sort()).toEqual([
      "loop-crashed",
      "loop-stalled",
    ]);
  });

  it("gives no alert for a dead loop older than a custom recent window", async () => {
    const snapshot = await collectSnapshot({
      ...options({
        "/workspace/x-state/x-loop.status.json": JSON.stringify({
          phase: "reviewer",
          updated_at: OLD,
        }),
        "/workspace/x-state/x-loop.pid": "11",
      }),
      recentWindowMs: 60 * 60 * 1000,
    });
    expect(snapshot.loops[0]).toMatchObject({ state: "reviewer", alive: false, stale: true });
    expect(snapshot.alerts).toEqual([]);
  });

  it("gives an empty snapshot when no directory exists", async () => {
    const snapshot = await collectSnapshot(options({}));
    expect(snapshot).toMatchObject({ version: 1, bots: [], loops: [], alerts: [] });
  });

  it("skips a bot file that disappears and uses a custom root and prefixes", async () => {
    const files = { "/data/bot-status/a.md": "---\nstate: paused\n---\n" };
    const fs = memoryFs(files);
    const vanishing = { ...fs, listDir: async () => ["a.md", "gone.md"] };
    const snapshot = await collectSnapshot({
      ...options(files),
      fs: vanishing,
      root: "/data",
      waitingPrefixes: ["paused"],
    });
    expect(snapshot.bots).toEqual([
      { id: "a", name: "a", state: "paused", waiting: true, summary: "" },
    ]);
  });

  it("removes secrets from every output field", async () => {
    const token = fakeGithubToken();
    const snapshot = await collectSnapshot(
      options({
        [`/workspace/bot-status/leak-${token}.md`]: `---\nstate: waiting-${token}\n---\nuse token=abc123 and ${token}`,
        "/workspace/x-state/x-loop.status.json": JSON.stringify({
          state: `run ${token}`,
          updatedAt: FRESH,
          pid: 3,
        }),
      }),
    );
    const text = JSON.stringify(snapshot);
    expect(text).not.toContain(token);
    expect(text).not.toContain("abc123");
    expect(text).toContain("[REDACTED]");
  });
});
