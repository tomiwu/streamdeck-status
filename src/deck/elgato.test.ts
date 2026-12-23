import { describe, expect, it } from "vitest";
import { type DeckBackend, type DeckHandle, ElgatoDeckDevice } from "./elgato.js";
import type { KeyHandler } from "./types.js";

class FakeHandle implements DeckHandle {
  fills: [number, Uint8Array][] = [];
  brightness: number | undefined;
  closed = false;
  failClose = false;
  keyHandler: KeyHandler = () => {};
  errorHandler: () => void = () => {};

  async fill(key: number, frame: Uint8Array) {
    this.fills.push([key, frame]);
  }
  async setBrightness(percent: number) {
    this.brightness = percent;
  }
  async close() {
    this.closed = true;
    if (this.failClose) throw new Error("already gone");
  }
  onKey(handler: KeyHandler) {
    this.keyHandler = handler;
  }
  onError(handler: () => void) {
    this.errorHandler = handler;
  }
}

function setup(found = true) {
  const handles: FakeHandle[] = [];
  const backend: DeckBackend = {
    findPath: async () => (found ? "usb-1" : undefined),
    open: async () => {
      const handle = new FakeHandle();
      handles.push(handle);
      return handle;
    },
  };
  return { handles, device: new ElgatoDeckDevice(backend) };
}

describe("ElgatoDeckDevice", () => {
  it("throws when no deck is found", async () => {
    const { device } = setup(false);
    await expect(device.open()).rejects.toThrow("Stream Deck not found");
  });

  it("throws when a command comes before open", async () => {
    const { device } = setup();
    await expect(device.fillKey(0, new Uint8Array(1))).rejects.toThrow("not open");
  });

  it("sends frames and brightness to the open deck", async () => {
    const { device, handles } = setup();
    await device.open();
    const frame = new Uint8Array([1, 2, 3]);
    await device.fillKey(4, frame);
    await device.setBrightness(60);
    expect(handles[0]?.fills).toEqual([[4, frame]]);
    expect(handles[0]?.brightness).toBe(60);
  });

  it("passes key events to the handler", async () => {
    const { device, handles } = setup();
    const seen: [number, boolean][] = [];
    device.onKey((key, down) => seen.push([key, down]));
    await device.open();
    handles[0]?.keyHandler(7, true);
    handles[0]?.keyHandler(7, false);
    expect(seen).toEqual([
      [7, true],
      [7, false],
    ]);
  });

  it("passes key events of the new handle after it opens again", async () => {
    const { device, handles } = setup();
    const seen: [number, boolean][] = [];
    device.onKey((key, down) => seen.push([key, down]));
    await device.open();
    await device.open();
    handles[1]?.keyHandler(9, true);
    expect(seen).toEqual([[9, true]]);
  });

  it("tells the owner once when the deck reports an error, and closes the handle", async () => {
    const { device, handles } = setup();
    let lost = 0;
    device.onDisconnect(() => {
      lost += 1;
    });
    await device.open();
    handles[0]?.errorHandler();
    handles[0]?.errorHandler();
    expect(lost).toBe(1);
    expect(handles[0]?.closed).toBe(true);
    await expect(device.setBrightness(1)).rejects.toThrow("not open");
  });

  it("closes the old handle when it opens again, and ignores errors of the old handle", async () => {
    const { device, handles } = setup();
    let lost = 0;
    device.onDisconnect(() => {
      lost += 1;
    });
    await device.open();
    await device.open();
    expect(handles[0]?.closed).toBe(true);
    handles[0]?.errorHandler();
    expect(lost).toBe(0);
  });

  it("does not fail when the old handle cannot close", async () => {
    const { device, handles } = setup();
    await device.open();
    if (handles[0]) handles[0].failClose = true;
    await expect(device.close()).resolves.toBeUndefined();
    await expect(device.close()).resolves.toBeUndefined();
  });
});
