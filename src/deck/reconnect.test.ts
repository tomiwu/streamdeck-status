import { describe, expect, it } from "vitest";
import { FakeDeckDevice } from "./fakes.js";
import { RECONNECT_MAX_MS, Reconnector, backoffDelay } from "./reconnect.js";

function setup() {
  const device = new FakeDeckDevice();
  const delays: number[] = [];
  const log: string[] = [];
  const reconnector = new Reconnector(device, async (ms) => void delays.push(ms), {
    onConnected: async () => void log.push("connected"),
    onLost: () => void log.push("lost"),
  });
  return { device, delays, log, reconnector };
}

describe("backoffDelay", () => {
  it("doubles from 500 ms up to 30 s", () => {
    const delays = [0, 1, 2, 3, 4, 5, 6, 7, 20].map((attempt) => backoffDelay(attempt));
    expect(delays).toEqual([500, 1000, 2000, 4000, 8000, 16000, 30000, 30000, 30000]);
    expect(RECONNECT_MAX_MS).toBe(30000);
  });

  it("accepts other limits", () => {
    expect(backoffDelay(3, 100, 500)).toBe(500);
    expect(backoffDelay(1, 100, 500)).toBe(200);
  });
});

describe("Reconnector", () => {
  it("opens at once when the deck is there", async () => {
    const { reconnector, delays, log } = setup();
    await reconnector.start();
    expect(log).toEqual(["connected"]);
    expect(delays).toEqual([]);
  });

  it("waits with a growing delay while the deck is missing", async () => {
    const { reconnector, device, delays, log } = setup();
    device.failOpens = 3;
    await reconnector.start();
    expect(device.opens).toBe(4);
    expect(delays).toEqual([500, 1000, 2000]);
    expect(log).toEqual(["connected"]);
  });

  it("tries again when onConnected throws", async () => {
    const device = new FakeDeckDevice();
    const delays: number[] = [];
    let calls = 0;
    const reconnector = new Reconnector(device, async (ms) => void delays.push(ms), {
      onConnected: async () => {
        calls += 1;
        if (calls === 1) throw new Error("brightness failed");
      },
      onLost: () => {},
    });
    await reconnector.start();
    expect(calls).toBe(2);
    expect(delays).toEqual([500]);
  });

  it("opens again after an unplug and starts the delay from the beginning", async () => {
    const { reconnector, device, delays, log } = setup();
    device.failOpens = 2;
    await reconnector.start();
    device.failOpens = 1;
    device.unplug();
    await new Promise((resolve) => setImmediate(resolve));
    expect(log).toEqual(["connected", "lost", "connected"]);
    expect(delays).toEqual([500, 1000, 500]);
  });

  it("does not start a second loop while one runs", async () => {
    const { reconnector, device, log } = setup();
    await reconnector.start();
    device.failOpens = 1;
    const first = reconnector.lost();
    const second = reconnector.lost();
    await Promise.all([first, second]);
    expect(log).toEqual(["connected", "lost", "connected"]);
  });

  it("opens again when the new device goes away while it connects", async () => {
    const device = new FakeDeckDevice();
    const log: string[] = [];
    const reconnector: Reconnector = new Reconnector(device, async () => {}, {
      onConnected: async () => {
        log.push("connected");
        if (device.opens === 1) void reconnector.lost();
      },
      onLost: () => void log.push("lost"),
    });
    await reconnector.start();
    expect(log).toEqual(["connected", "lost", "connected"]);
    expect(device.opens).toBe(2);
  });

  it("stops the loop and closes the deck", async () => {
    const device = new FakeDeckDevice();
    device.failOpens = 100;
    const reconnector: Reconnector = new Reconnector(device, () => reconnector.stop(), {
      onConnected: async () => {},
      onLost: () => {},
    });
    await reconnector.start();
    expect(device.opens).toBe(1);
    expect(device.closes).toBe(1);
  });

  it("halts the loop and keeps the device open", async () => {
    const { device, reconnector } = setup();
    expect(reconnector.isStopped).toBe(false);
    reconnector.halt();
    expect(reconnector.isStopped).toBe(true);
    expect(device.closes).toBe(0);
    await reconnector.start();
    expect(device.opens).toBe(0);
  });
});
