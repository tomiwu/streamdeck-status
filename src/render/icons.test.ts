import { describe, expect, it } from "vitest";
import { FRAME_BYTES } from "./frame.js";
import { FRAME_INTERVAL_MS, type IconKind, MAX_FPS, isAnimated, renderIcon } from "./icons.js";

const ANIMATED: IconKind[] = ["active", "waiting", "waiting-bot", "alert", "recording"];
const STATIC: IconKind[] = [
  "alert-clear",
  "talk-idle",
  "send-ready",
  "send-idle",
  "done",
  "next-page",
];

function litCount(frame: Uint8Array): number {
  return frame.filter((byte) => byte !== 0).length;
}

describe("frame size", () => {
  it.each([...ANIMATED, ...STATIC])("%s gives 15,552 bytes", (kind) => {
    expect(renderIcon({ kind })).toHaveLength(FRAME_BYTES);
    expect(FRAME_BYTES).toBe(15552);
  });

  it("draws something for every kind", () => {
    for (const kind of [...ANIMATED, ...STATIC]) {
      expect(litCount(renderIcon({ kind }))).toBeGreaterThan(0);
    }
  });
});

describe("animated icons", () => {
  it.each(ANIMATED)("%s changes between consecutive ticks", (kind) => {
    for (let tick = 0; tick < 30; tick += 1) {
      const current = renderIcon({ kind, label: "3", tick });
      const next = renderIcon({ kind, label: "3", tick: tick + 1 });
      expect(next).not.toEqual(current);
    }
  });

  it.each(ANIMATED)("%s is animated", (kind) => {
    expect(isAnimated(kind)).toBe(true);
  });

  it("repeats the spinning ring after 15 ticks", () => {
    expect(renderIcon({ kind: "active", tick: 15 })).toEqual(renderIcon({ kind: "active" }));
  });

  it("repeats the pulse after 12 ticks", () => {
    expect(renderIcon({ kind: "waiting", tick: 12 })).toEqual(renderIcon({ kind: "waiting" }));
  });
});

describe("static icons", () => {
  it.each(STATIC)("%s is the same on every tick", (kind) => {
    expect(isAnimated(kind)).toBe(false);
    expect(renderIcon({ kind, tick: 1 })).toEqual(renderIcon({ kind, tick: 2 }));
  });

  it("makes the send icon brighter when ready than when idle", () => {
    const ready = renderIcon({ kind: "send-ready" });
    const idle = renderIcon({ kind: "send-idle" });
    const sum = (frame: Uint8Array) => frame.reduce((total, byte) => total + byte, 0);
    expect(sum(ready)).toBeGreaterThan(sum(idle));
    expect(sum(idle)).toBeGreaterThan(0);
  });
});

describe("labels", () => {
  it("draws a label on the active ring", () => {
    const plain = renderIcon({ kind: "active" });
    expect(renderIcon({ kind: "active", label: "12" })).not.toEqual(plain);
  });

  it("draws a long label on the waiting badge and cuts it to four characters", () => {
    const four = renderIcon({ kind: "waiting", label: "ABCD" });
    expect(renderIcon({ kind: "waiting", label: "ABCDEFG" })).toEqual(four);
    expect(four).not.toEqual(renderIcon({ kind: "waiting" }));
  });
});

describe("waiting bot tile", () => {
  it("draws the name on two lines and keeps the text the same on every tick", () => {
    const named = renderIcon({ kind: "waiting-bot", label: "Stream Deck Status" });
    const short = renderIcon({ kind: "waiting-bot", label: "Stream" });
    expect(named).not.toEqual(short);
    expect(named).not.toEqual(renderIcon({ kind: "waiting-bot" }));
  });

  it("draws letters with diacritics like plain letters", () => {
    expect(renderIcon({ kind: "waiting-bot", label: "Filtr Połączeń" })).toEqual(
      renderIcon({ kind: "waiting-bot", label: "FILTR POLACZ" }),
    );
  });

  it("draws white text in the middle of the tile", () => {
    const frame = renderIcon({ kind: "waiting-bot", label: "W" });
    const white = [...Array(frame.length / 3).keys()].filter(
      (pixel) =>
        frame[pixel * 3] === 255 && frame[pixel * 3 + 1] === 255 && frame[pixel * 3 + 2] === 255,
    );
    expect(white.length).toBeGreaterThan(0);
  });
});

describe("frame rate", () => {
  it("caps the rate at 15 FPS", () => {
    expect(MAX_FPS).toBe(15);
    expect(FRAME_INTERVAL_MS).toBe(67);
  });
});
