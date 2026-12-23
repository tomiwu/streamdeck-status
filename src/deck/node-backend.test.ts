import type { StreamDeck } from "@elgato-stream-deck/node";
import { describe, expect, it } from "vitest";
import { adaptStreamDeck, buttonIndex, pickOriginalV2 } from "./node-backend.js";

describe("pickOriginalV2", () => {
  it("takes the first Original V2 and skips other models", () => {
    const found = [
      { path: "usb-xl", modelInfo: { id: "xl" } },
      { path: "usb-a", modelInfo: { id: "originalv2" } },
      { path: "usb-b", modelInfo: { id: "originalv2" } },
    ];
    expect(pickOriginalV2(found)).toBe("usb-a");
  });

  it("gives undefined when there is no Original V2", () => {
    expect(pickOriginalV2([])).toBeUndefined();
    expect(pickOriginalV2([{ path: "x", modelInfo: { id: "mini" } }])).toBeUndefined();
  });
});

type Listener = (control: { index: number; type?: string }) => void;

function fakeStreamDeck() {
  const listeners = new Map<string, Listener>();
  const calls: unknown[][] = [];
  const deck = {
    on: (event: string, listener: Listener) => void listeners.set(event, listener),
    fillKeyBuffer: async (...args: unknown[]) => void calls.push(["fill", ...args]),
    setBrightness: async (...args: unknown[]) => void calls.push(["brightness", ...args]),
    close: async () => void calls.push(["close"]),
  };
  return { deck: deck as unknown as StreamDeck, listeners, calls };
}

describe("adaptStreamDeck", () => {
  it("sends RGB frames, brightness and close to the library", async () => {
    const { deck, calls } = fakeStreamDeck();
    const handle = adaptStreamDeck(deck);
    const frame = new Uint8Array(3);
    await handle.fill(2, frame);
    await handle.setBrightness(40);
    await handle.close();
    expect(calls).toEqual([["fill", 2, frame, { format: "rgb" }], ["brightness", 40], ["close"]]);
  });

  it("turns down and up events into key events", () => {
    const { deck, listeners } = fakeStreamDeck();
    const seen: [number, boolean][] = [];
    adaptStreamDeck(deck).onKey((key, down) => seen.push([key, down]));
    listeners.get("down")?.({ index: 9 });
    listeners.get("up")?.({ index: 9 });
    expect(seen).toEqual([
      [9, true],
      [9, false],
    ]);
  });

  it("forwards buttons and ignores encoders and LCD segments", () => {
    const { deck, listeners } = fakeStreamDeck();
    const seen: [number, boolean][] = [];
    adaptStreamDeck(deck).onKey((key, down) => seen.push([key, down]));
    listeners.get("down")?.({ index: 1, type: "encoder" });
    listeners.get("up")?.({ index: 2, type: "lcd-segment" });
    listeners.get("down")?.({ index: 7, type: "button" });
    listeners.get("up")?.({ index: 7, type: "button" });
    expect(seen).toEqual([
      [7, true],
      [7, false],
    ]);
  });

  it("turns an error event into an error callback", () => {
    const { deck, listeners } = fakeStreamDeck();
    let errors = 0;
    adaptStreamDeck(deck).onError(() => {
      errors += 1;
    });
    listeners.get("error")?.({ index: 0 });
    expect(errors).toBe(1);
  });
});

describe("buttonIndex", () => {
  it("gives the index of a button or of a control without a type", () => {
    expect(buttonIndex({ index: 3, type: "button" })).toBe(3);
    expect(buttonIndex({ index: 4 })).toBe(4);
  });

  it("gives undefined for a control that is not a button", () => {
    expect(buttonIndex({ index: 0, type: "encoder" })).toBeUndefined();
  });
});
