import { describe, expect, it } from "vitest";
import { FRAME_BYTES } from "../render/frame.js";
import { renderIcon } from "../render/icons.js";
import type { StatusSnapshot } from "../status/types.js";
import {
  DEFAULT_SETTINGS,
  type DeckAction,
  DeckController,
  type DeckSettings,
} from "./controller.js";
import { FakeDeckDevice, FakeTimers, bot } from "./fakes.js";

const DARK = new Uint8Array(FRAME_BYTES);
const FRAME_MS = DEFAULT_SETTINGS.frameIntervalMs;

const BOTS = [
  bot("c", "active"),
  bot("b", "waiting-input", true, "Beta Bot"),
  bot("d", "done"),
  bot("a", "waiting", true, "Alpha Bot"),
];

function snapshot(bots = BOTS) {
  const empty: StatusSnapshot = {
    version: 1,
    generatedAt: "2030-01-01T00:00:00Z",
    bots,
    loops: [],
    alerts: [],
  };
  return empty;
}

async function harness(settings: Partial<DeckSettings> = {}, bots = snapshot().bots) {
  const device = new FakeDeckDevice();
  const timers = new FakeTimers();
  const actions: DeckAction[] = [];
  const log: string[] = [];
  const controller = new DeckController(
    device,
    timers,
    async () => {},
    { ...DEFAULT_SETTINGS, ...settings },
    (action) => actions.push(action),
    (message) => log.push(message),
  );
  controller.setSnapshot(snapshot(bots));
  await controller.start();
  await controller.settled();
  return { device, timers, actions, controller, log };
}

const lastFrame = (device: FakeDeckDevice, key: number) => device.framesOf(key).at(-1);

/** Let the reconnect loop and the drawing finish. */
async function flush(controller: DeckController): Promise<void> {
  await new Promise((resolve) => setImmediate(resolve));
  await controller.settled();
}

describe("start", () => {
  it("sets the brightness and draws all 15 keys", async () => {
    const { device } = await harness({ brightness: 55 });
    expect(device.brightness).toBe(55);
    expect(device.frames.size).toBe(15);
    expect(lastFrame(device, 4)).toEqual(renderIcon({ kind: "send-idle" }));
  });

  it("puts only the bots that wait on Keys 5 and up, sorted by name", async () => {
    const { device } = await harness();
    expect(lastFrame(device, 5)).toEqual(renderIcon({ kind: "waiting-bot", label: "Alpha Bot" }));
    expect(lastFrame(device, 6)).toEqual(renderIcon({ kind: "waiting-bot", label: "Beta Bot" }));
    expect(lastFrame(device, 7)).toEqual(DARK);
  });

  it("keeps Key 1 and the bot keys dark when nothing runs or waits", async () => {
    const { device } = await harness({}, [bot("d", "done"), bot("p", "paused")]);
    expect(lastFrame(device, 0)).toEqual(renderIcon({ kind: "done" }));
    for (const key of [1, 5, 6, 14]) expect(lastFrame(device, key)).toEqual(DARK);
  });
});

describe("animation", () => {
  it("draws only animated keys, at most 15 times in one second", async () => {
    const { device, timers, controller } = await harness();
    const before = device.framesOf(0).length;
    const staticBefore = device.framesOf(2).length;
    timers.advance(1000);
    await controller.settled();
    const frames = device.framesOf(0).length - before;
    expect(frames).toBeGreaterThan(10);
    expect(frames).toBeLessThanOrEqual(15);
    expect(device.framesOf(2)).toHaveLength(staticBefore);
    expect(device.framesOf(7)).toHaveLength(1);
  });

  it("draws no key when no key is animated", async () => {
    const { device, timers, controller } = await harness({}, [bot("c", "done")]);
    const total = () => [...device.frames.values()].reduce((sum, list) => sum + list.length, 0);
    const before = total();
    timers.advance(1000);
    await controller.settled();
    expect(total()).toBe(before);
  });

  it("changes a key when new status comes", async () => {
    const { device, controller } = await harness();
    controller.setSnapshot(snapshot([bot("z", "waiting", true, "Zed")]));
    await controller.settled();
    expect(lastFrame(device, 5)).toEqual(
      renderIcon({ kind: "waiting-bot", label: "Zed", tick: 0 }),
    );
    expect(lastFrame(device, 6)).toEqual(DARK);
  });
});

describe("taps", () => {
  it("opens the bot of a bot key", async () => {
    const { device, actions } = await harness();
    device.press(6);
    device.release(6);
    expect(actions).toEqual([{ type: "open", botId: "b" }]);
  });

  it("opens the first waiting bot with Key 0", async () => {
    const { device, actions } = await harness();
    device.press(0);
    device.release(0);
    expect(actions).toEqual([{ type: "open", botId: "a" }]);
  });

  it("does nothing for Key 0 without waiting bots, an empty key or Key 1", async () => {
    const { device, actions } = await harness({}, [bot("c", "done")]);
    for (const key of [0, 1, 2, 9]) {
      device.press(key);
      device.release(key);
    }
    expect(actions).toEqual([]);
  });
});

describe("holds", () => {
  it("opens the bot and starts to talk at 350 ms, and stops to talk at release", async () => {
    const { device, timers, actions, controller } = await harness();
    device.press(6);
    timers.advance(349);
    expect(actions).toEqual([]);
    timers.advance(1);
    expect(actions).toEqual([{ type: "open", botId: "b" }, { type: "talkStart" }]);
    device.release(6);
    await controller.settled();
    expect(actions.at(-1)).toEqual({ type: "talkEnd" });
    expect(lastFrame(device, 4)).toEqual(renderIcon({ kind: "send-ready" }));
  });

  it("uses a configured hold threshold", async () => {
    const { device, timers, actions } = await harness({ holdThresholdMs: 100 });
    device.press(0);
    timers.advance(100);
    expect(actions).toEqual([{ type: "open", botId: "a" }, { type: "talkStart" }]);
  });

  it("does nothing when an empty key or Key 1 is held", async () => {
    const { device, timers, actions } = await harness();
    for (const key of [1, 12]) {
      device.press(key);
      timers.advance(400);
      device.release(key);
    }
    expect(actions).toEqual([]);
  });
});

describe("Key 3 and Key 4", () => {
  it("starts to talk at key down and ends at key up", async () => {
    const { device, actions, controller } = await harness();
    device.press(3);
    await controller.settled();
    expect(actions).toEqual([{ type: "talkStart" }]);
    expect(lastFrame(device, 3)?.length).toBe(renderIcon({ kind: "recording" }).length);
    device.release(3);
    await controller.settled();
    expect(actions).toEqual([{ type: "talkStart" }, { type: "talkEnd" }]);
    expect(lastFrame(device, 4)).toEqual(renderIcon({ kind: "send-ready" }));
  });

  it("sends once after a dictation and turns the send light off", async () => {
    const { device, actions, controller } = await harness();
    device.press(4);
    device.release(4);
    expect(actions).toEqual([]);
    device.press(3);
    device.release(3);
    device.press(4);
    device.release(4);
    device.press(4);
    device.release(4);
    await controller.settled();
    expect(actions.filter((action) => action.type === "send")).toHaveLength(1);
    expect(lastFrame(device, 4)).toEqual(renderIcon({ kind: "send-idle" }));
  });

  it("sends at once after a dictation when autoSendAfterDictate is on", async () => {
    const { device, actions } = await harness({ autoSendAfterDictate: true });
    device.press(3);
    device.release(3);
    expect(actions.map((action) => action.type)).toEqual(["talkStart", "talkEnd", "send"]);
  });

  it("lets the key that started the dictation end it", async () => {
    const { device, timers, actions } = await harness();
    device.press(3);
    device.press(6);
    timers.advance(400);
    device.release(6);
    expect(actions.map((action) => action.type)).toEqual(["talkStart", "open"]);
    device.release(3);
    expect(actions.map((action) => action.type)).toEqual(["talkStart", "open", "talkEnd"]);
  });
});

describe("pages", () => {
  const many = Array.from({ length: 11 }, (_, i) =>
    bot(`b${String(i).padStart(2, "0")}`, "waiting", true),
  );

  it("shows Next Page on Key 14 and cycles the pages with a tap", async () => {
    const { device, actions, controller } = await harness({}, many);
    expect(lastFrame(device, 14)).toEqual(renderIcon({ kind: "next-page", label: "1/2" }));
    device.press(14);
    device.release(14);
    await controller.settled();
    expect(lastFrame(device, 14)).toEqual(renderIcon({ kind: "next-page", label: "2/2" }));
    expect(lastFrame(device, 5)).toEqual(renderIcon({ kind: "waiting-bot", label: "b09" }));
    device.press(5);
    device.release(5);
    expect(actions).toEqual([{ type: "open", botId: "b09" }]);
    device.press(14);
    device.release(14);
    await controller.settled();
    expect(lastFrame(device, 14)).toEqual(renderIcon({ kind: "next-page", label: "1/2" }));
  });

  it("goes back to a valid page when the bots become fewer", async () => {
    const { device, controller } = await harness({}, many);
    device.press(14);
    device.release(14);
    controller.setSnapshot(snapshot([bot("only", "waiting", true)]));
    await controller.settled();
    expect(lastFrame(device, 5)).toEqual(renderIcon({ kind: "waiting-bot", label: "only" }));
    expect(lastFrame(device, 14)).toEqual(DARK);
  });

  it("does not use Key 14 as Next Page when one page is enough", async () => {
    const { device, actions } = await harness({}, many.slice(0, 10));
    device.press(14);
    device.release(14);
    expect(actions).toEqual([{ type: "open", botId: "b09" }]);
  });
});

describe("unplug and reconnect", () => {
  it("stops the animation, ends a dictation and draws again after the deck is back", async () => {
    const { device, timers, actions, controller } = await harness();
    device.press(3);
    device.unplug();
    await new Promise((resolve) => setImmediate(resolve));
    await controller.settled();
    expect(actions.map((action) => action.type)).toEqual(["talkStart", "talkEnd"]);
    expect(device.opens).toBe(2);
    expect(timers.pendingCount).toBe(1);
    expect(device.framesOf(2)).toHaveLength(2);
    expect(device.brightness).toBe(DEFAULT_SETTINGS.brightness);
  });

  it("lets a new dictation start after the deck was unplugged during Key 3", async () => {
    const { device, actions } = await harness();
    device.press(3);
    device.unplug();
    await new Promise((resolve) => setImmediate(resolve));
    device.press(3);
    device.release(3);
    expect(actions.map((action) => action.type)).toEqual([
      "talkStart",
      "talkEnd",
      "talkStart",
      "talkEnd",
    ]);
  });

  it("ends a held bot key when the deck goes away", async () => {
    const { device, timers, actions } = await harness();
    device.press(6);
    timers.advance(400);
    device.unplug();
    expect(actions.map((action) => action.type)).toEqual(["open", "talkStart", "talkEnd"]);
  });

  it("treats a failed write as a lost deck", async () => {
    const { device, controller } = await harness();
    device.failFills = 1;
    controller.setSnapshot(snapshot([bot("n", "waiting", true)]));
    await flush(controller);
    expect(device.opens).toBe(2);
    expect(lastFrame(device, 5)).toEqual(renderIcon({ kind: "waiting-bot", label: "n" }));
  });

  it("logs a failed write and opens the deck again once", async () => {
    const { device, controller, log } = await harness();
    device.failFills = 1;
    controller.setSnapshot(snapshot([bot("n", "waiting", true)]));
    controller.setSnapshot(snapshot([bot("m", "waiting", true)]));
    await flush(controller);
    expect(log.filter((line) => line === "deck write failed: reconnect")).toHaveLength(1);
    expect(device.opens).toBe(2);
    expect(lastFrame(device, 5)).toEqual(renderIcon({ kind: "waiting-bot", label: "m" }));
  });

  it("does not wait for the reconnect loop to finish a drawing or a stop", async () => {
    const device = new FakeDeckDevice();
    let waits = 0;
    const controller = new DeckController(
      device,
      new FakeTimers(),
      () => {
        waits += 1;
        return new Promise<void>(() => {});
      },
      DEFAULT_SETTINGS,
      () => {},
    );
    await controller.start();
    await controller.settled();
    device.failFills = 1;
    device.failOpens = 1;
    controller.setSnapshot(snapshot([bot("n", "waiting", true)]));
    await flush(controller);
    expect(waits).toBe(1);
    await controller.stop();
    expect(device.closes).toBe(1);
  });

  it("stops: closes the deck and stops the animation", async () => {
    const { device, timers, controller } = await harness();
    await controller.stop();
    expect(device.closes).toBe(1);
    expect(timers.pendingCount).toBe(0);
    timers.advance(FRAME_MS * 5);
  });

  it("stops: makes all 15 keys dark before it closes the deck", async () => {
    const { device, controller } = await harness();
    await controller.stop();
    for (let key = 0; key < 15; key += 1) {
      expect(lastFrame(device, key)?.every((byte) => byte === 0)).toBe(true);
    }
  });

  it("stops: releases a held dictation and does not send Enter", async () => {
    const { device, timers, actions, controller } = await harness({ autoSendAfterDictate: true });
    device.press(3);
    await controller.stop();
    expect(actions.map((a) => a.type)).toEqual(["talkStart", "talkEnd"]);
    timers.advance(FRAME_MS * 5);
  });

  it("stops: still closes the deck when the clear fails", async () => {
    const { device, controller } = await harness();
    device.failFills = 1;
    await controller.stop();
    expect(device.closes).toBe(1);
  });
});

describe("sleep and wake", () => {
  it("opens the deck again when the clock jumps after a sleep, and keys still work", async () => {
    const { device, timers, actions, controller, log } = await harness();
    const before = device.framesOf(2).length;
    timers.suspend(60_000);
    timers.advance(FRAME_MS);
    await flush(controller);
    expect(log).toContain("deck sleep/wake: reconnect");
    expect(device.opens).toBe(2);
    expect(device.framesOf(2)).toHaveLength(before + 1);
    expect(timers.pendingCount).toBe(1);
    device.press(6);
    device.release(6);
    expect(actions).toEqual([{ type: "open", botId: "b" }]);
  });

  it("does not reconnect for normal frame gaps", async () => {
    const { device, timers, controller } = await harness();
    timers.advance(FRAME_MS * 300);
    await flush(controller);
    expect(device.opens).toBe(1);
  });

  it("starts one reconnect loop when a sleep and an unplug come together", async () => {
    const { device, timers, controller, log } = await harness();
    device.failOpens = 1;
    timers.suspend(60_000);
    timers.advance(FRAME_MS);
    device.unplug();
    await flush(controller);
    expect(log.filter((line) => line === "deck disconnected")).toHaveLength(1);
    expect(device.opens).toBe(3);
    expect(timers.pendingCount).toBe(1);
  });
});

describe("log", () => {
  it("writes key events, actions and device events", async () => {
    const { device, timers, log } = await harness();
    device.press(6);
    device.release(6);
    device.press(5);
    timers.advance(400);
    device.release(5);
    device.press(4);
    device.release(4);
    device.unplug();
    await new Promise((resolve) => setImmediate(resolve));
    expect(log).toEqual([
      "deck connected",
      "key 6 tap",
      "open Beta Bot (b)",
      "key 5 holdStart",
      "open Alpha Bot (a)",
      "talkStart",
      "key 5 holdEnd",
      "talkEnd",
      "key 4 tap",
      "send",
      "deck disconnected",
      "deck connected",
    ]);
  });

  it("writes the page change", async () => {
    const many = Array.from({ length: 11 }, (_, i) => bot(`p${i + 10}`, "waiting", true));
    const { device, log } = await harness({}, many);
    device.press(14);
    device.release(14);
    expect(log.at(-1)).toBe("nextPage 2/2");
  });

  it("removes secrets from the log", async () => {
    const secret = `token=${"s3cr3t"}-${Date.now()}`;
    const { device, log } = await harness({}, [bot("x", "waiting", true, secret)]);
    device.press(5);
    device.release(5);
    expect(log.join("\n")).not.toContain(secret);
    expect(log).toContain("open [REDACTED] (x)");
  });

  it("logs nothing when no log hook is given", async () => {
    const device = new FakeDeckDevice();
    const controller = new DeckController(
      device,
      new FakeTimers(),
      async () => {},
      DEFAULT_SETTINGS,
      () => {},
    );
    await controller.start();
    expect(device.opens).toBe(1);
    await controller.stop();
  });
});
