import { describe, expect, it } from "vitest";
import { FakeActionRunner } from "./actions/fakes.js";
import {
  DEFAULT_CONFIG_PATH,
  type DaemonDeps,
  FILE_POLL_MS,
  deckSettings,
  frameIntervalMs,
  parseDaemonArgs,
  runDaemon,
} from "./cli.js";
import { parseConfig } from "./config/load.js";
import { FakeDeckDevice, FakeTimers } from "./deck/fakes.js";
import { renderIcon } from "./render/icons.js";
import { fakeFetch, memoryFs } from "./status/fakes.js";

const STATUS_PATH = "/tmp/status.json";

function statusText(generatedAt: string, bots: [string, string, boolean][]): string {
  return JSON.stringify({
    version: 1,
    generatedAt,
    bots: bots.map(([id, state, waiting]) => ({ id, name: id, state, waiting, summary: "" })),
    loops: [],
    alerts: [],
  });
}

const BOTS = statusText("t1", [
  ["alpha", "waiting", true],
  ["beta", "active", false],
]);

function configText(extra = ""): string {
  return `source:\n  type: file\n  path: ${STATUS_PATH}\n${extra}`;
}

function harness(config = configText(), files: Record<string, string> = {}) {
  const all = { "config.yaml": config, [STATUS_PATH]: BOTS, ...files };
  const device = new FakeDeckDevice();
  const timers = new FakeTimers();
  const runner = new FakeActionRunner();
  const log: string[] = [];
  let signal: () => void = () => {};
  const signalled = new Promise<void>((resolve) => {
    signal = resolve;
  });
  const deps: DaemonDeps = {
    fs: memoryFs(all),
    fetch: fakeFetch(200, {}).fetch,
    env: {},
    device,
    runner,
    timers,
    sleep: async () => {},
    log: (message) => log.push(message),
    waitForSignal: () => signalled,
  };
  const files_ = all;
  return { device, timers, runner, log, signal, deps, files: files_ };
}

/** Let the promises and the first poll finish. */
async function settle(): Promise<void> {
  for (let i = 0; i < 5; i += 1) await new Promise<void>((resolve) => setImmediate(resolve));
}

async function started(config = configText()) {
  const h = harness(config);
  const done = runDaemon([], h.deps);
  await settle();
  return { ...h, done };
}

const lastFrame = (device: FakeDeckDevice, key: number) => device.framesOf(key).at(-1);

describe("parseDaemonArgs", () => {
  it("uses config.yaml by default", () => {
    expect(parseDaemonArgs([])).toEqual({ configPath: DEFAULT_CONFIG_PATH });
  });

  it("reads --config", () => {
    expect(parseDaemonArgs(["--config", "other.yaml"])).toEqual({ configPath: "other.yaml" });
  });

  it("throws for an option that is not known", () => {
    expect(() => parseDaemonArgs(["--nope"])).toThrow();
  });
});

describe("deckSettings", () => {
  it("takes the settings from the configuration", () => {
    const config = parseConfig(
      configText(
        "deck:\n  brightness: 40\n  fps: 5\nhandy:\n  holdThresholdMs: 500\n  autoSendAfterDictate: true\n",
      ),
    );
    expect(deckSettings(config)).toEqual({
      brightness: 40,
      holdThresholdMs: 500,
      autoSendAfterDictate: true,
      frameIntervalMs: 200,
    });
  });

  it("never goes above 15 frames each second", () => {
    expect(frameIntervalMs(15)).toBe(67);
    expect(frameIntervalMs(1)).toBe(1000);
    expect(frameIntervalMs(60)).toBe(67);
  });
});

describe("start", () => {
  it("loads the config, connects the deck and draws the status", async () => {
    const { device, signal, done } = await started(configText("deck:\n  brightness: 30\n"));
    expect(device.opens).toBe(1);
    expect(device.brightness).toBe(30);
    expect(lastFrame(device, 5)).toEqual(renderIcon({ kind: "waiting-bot", label: "alpha" }));
    expect(lastFrame(device, 6)?.every((byte) => byte === 0)).toBe(true);
    signal();
    expect(await done).toBe(0);
  });

  it("reads the status again at the interval of the file source", async () => {
    const { device, timers, files, signal, done } = await started();
    files[STATUS_PATH] = statusText("t2", [["gamma", "waiting", true]]);
    timers.advance(FILE_POLL_MS);
    await settle();
    // The tile is animated. Its pulse repeats after 12 ticks.
    const pulse = Array.from({ length: 12 }, (_, tick) =>
      renderIcon({ kind: "waiting-bot", label: "gamma", tick }),
    );
    expect(pulse).toContainEqual(lastFrame(device, 5));
    signal();
    await done;
  });

  it("uses the poll interval of a Gist source", async () => {
    const gist = "source:\n  type: gist\n  gistId: abc\n  pollIntervalMs: 5000\n";
    const h = harness(gist);
    const requests: string[] = [];
    h.deps.fetch = (async (url: string) => {
      requests.push(url);
      return new Response(JSON.stringify({ files: { "status.json": { content: BOTS } } }));
    }) as unknown as typeof fetch;
    const done = runDaemon([], h.deps);
    await settle();
    h.timers.advance(5000);
    await settle();
    expect(requests).toHaveLength(2);
    h.signal();
    await done;
  });
});

describe("keys", () => {
  it("opens the bot on a tap of a bot key", async () => {
    const { device, runner, signal, done } = await started();
    device.press(5);
    device.release(5);
    await settle();
    expect(runner.calls).toEqual(["openBot:alpha"]);
    signal();
    await done;
  });

  it("opens the bot and holds the dictation on a hold, then releases it", async () => {
    const { device, timers, runner, signal, done } = await started();
    device.press(0);
    timers.advance(350);
    await settle();
    expect(runner.calls).toEqual(["openBot:alpha", "startDictation:ctrl_left+space"]);
    device.release(0);
    await settle();
    expect(runner.calls.at(-1)).toBe("stopDictation:ctrl_left+space");
    signal();
    await done;
  });

  it("holds the dictation on Key 3, lights Key 4, and sends Enter on a tap of Key 4", async () => {
    const { device, runner, signal, done } = await started(
      configText("handy:\n  shortcut: option+shift+space\n"),
    );
    device.press(3);
    await settle();
    expect(lastFrame(device, 3)).toEqual(renderIcon({ kind: "recording", tick: 0 }));
    device.release(3);
    await settle();
    expect(lastFrame(device, 4)).toEqual(renderIcon({ kind: "send-ready" }));
    expect(runner.calls).toEqual([
      "startDictation:option+shift+space",
      "stopDictation:option+shift+space",
    ]);
    device.press(4);
    device.release(4);
    await settle();
    expect(runner.calls.at(-1)).toBe("sendEnter");
    expect(lastFrame(device, 4)).toEqual(renderIcon({ kind: "send-idle" }));
    signal();
    await done;
  });

  it("sends Enter at once after a dictation when autoSendAfterDictate is true", async () => {
    const { device, runner, signal, done } = await started(
      configText("handy:\n  autoSendAfterDictate: true\n"),
    );
    device.press(3);
    device.release(3);
    await settle();
    expect(runner.calls).toEqual([
      "startDictation:ctrl_left+space",
      "stopDictation:ctrl_left+space",
      "sendEnter",
    ]);
    signal();
    await done;
  });

  it("does not send Enter after a dictation when autoSendAfterDictate is false", async () => {
    const { device, runner, signal, done } = await started();
    device.press(3);
    device.release(3);
    await settle();
    expect(runner.calls).not.toContain("sendEnter");
    signal();
    await done;
  });

  it("goes on when an action fails, and logs the failure", async () => {
    const { device, runner, log, signal, done } = await started();
    runner.failing.add("openBot:alpha");
    device.press(5);
    device.release(5);
    await settle();
    expect(log).toContain("Action open failed: openBot:alpha failed");
    expect(log).toContain("key 5 tap");
    expect(log).toContain("open alpha (alpha)");
    signal();
    await done;
  });
});

describe("shutdown", () => {
  it("releases a held key, clears the deck, closes it and stops the timers", async () => {
    const { device, timers, runner, signal, done, log } = await started(
      configText("handy:\n  autoSendAfterDictate: true\n"),
    );
    device.press(3);
    await settle();
    signal();
    expect(await done).toBe(0);
    expect(runner.calls).toEqual([
      "startDictation:ctrl_left+space",
      "stopDictation:ctrl_left+space",
    ]);
    for (let key = 0; key < 15; key += 1) {
      expect(lastFrame(device, key)?.every((byte) => byte === 0)).toBe(true);
    }
    expect(device.closes).toBe(1);
    expect(timers.pendingCount).toBe(0);
    expect(log).toContain("streamdeck-status is stopping.");
  });

  it("stops at once when the deck is not there", async () => {
    const h = harness();
    h.device.failOpens = 1000;
    const done = runDaemon([], h.deps);
    await settle();
    h.signal();
    expect(await done).toBe(0);
    expect(h.device.closes).toBe(1);
  });
});

describe("start errors", () => {
  it("returns 2 when the config file is missing", async () => {
    const h = harness();
    expect(await runDaemon(["--config", "missing.yaml"], h.deps)).toBe(2);
    expect(h.log.join("\n")).toContain("Cannot find missing.yaml.");
    expect(h.device.opens).toBe(0);
  });

  it("returns 2 and names the field when the config is not valid", async () => {
    const h = harness(configText("deck:\n  fps: 99\n"));
    expect(await runDaemon([], h.deps)).toBe(2);
    expect(h.log.join("\n")).toContain('"deck.fps"');
    expect(h.device.opens).toBe(0);
  });

  it("returns 2 when the shortcut has an unknown key", async () => {
    const h = harness(configText("handy:\n  shortcut: hyper+space\n"));
    expect(await runDaemon([], h.deps)).toBe(2);
    expect(h.log.join("\n")).toContain("unknown key");
    expect(h.device.opens).toBe(0);
  });

  it("returns 2 with the usage for a bad option", async () => {
    const h = harness();
    expect(await runDaemon(["--nope"], h.deps)).toBe(2);
    expect(h.log.join("\n")).toContain("Usage: streamdeck-status");
  });

  it("writes no secret to the log", async () => {
    const h = harness();
    const token = `ghp${"_"}${"c".repeat(36)}`;
    h.deps.fs = { listDir: async () => [], readText: async () => Promise.reject(new Error(token)) };
    expect(await runDaemon([], h.deps)).toBe(2);
    expect(h.log.join("\n")).not.toContain(token);
  });

  it("logs a value that is not an Error", async () => {
    const h = harness();
    h.deps.fs = { listDir: async () => [], readText: async () => Promise.reject("plain") };
    expect(await runDaemon([], h.deps)).toBe(2);
    expect(h.log.join("\n")).toContain("plain");
  });
});
