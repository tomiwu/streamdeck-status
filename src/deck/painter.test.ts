import { describe, expect, it } from "vitest";
import { FakeDeckDevice } from "./fakes.js";
import { type KeyIcons, KeyPainter } from "./painter.js";
import { KEY_COUNT } from "./types.js";

const icons = (overrides: KeyIcons = []): KeyIcons =>
  Array.from({ length: KEY_COUNT }, (_, key) => overrides[key]);

describe("KeyPainter", () => {
  it("draws every key at the first paint, dark keys too", async () => {
    const device = new FakeDeckDevice();
    await new KeyPainter(device).paint(icons([{ kind: "done" }]), 0);
    expect([...device.frames.keys()]).toHaveLength(KEY_COUNT);
    expect(device.framesOf(1)[0]?.every((byte) => byte === 0)).toBe(true);
  });

  it("does not draw a static key again when it did not change", async () => {
    const device = new FakeDeckDevice();
    const painter = new KeyPainter(device);
    const same = icons([{ kind: "paused" }]);
    await painter.paint(same, 0);
    await painter.paint(same, 1);
    expect(device.framesOf(0)).toHaveLength(1);
    expect(device.framesOf(1)).toHaveLength(1);
  });

  it("draws a static key again when the kind or the label changes", async () => {
    const device = new FakeDeckDevice();
    const painter = new KeyPainter(device);
    await painter.paint(icons([{ kind: "next-page", label: "1/2" }]), 0);
    await painter.paint(icons([{ kind: "next-page", label: "2/2" }]), 0);
    await painter.paint(icons([{ kind: "done" }]), 0);
    await painter.paint(icons(), 0);
    expect(device.framesOf(0)).toHaveLength(4);
  });

  it("draws an animated key on every tick and no other key", async () => {
    const device = new FakeDeckDevice();
    const painter = new KeyPainter(device);
    const state = icons([{ kind: "waiting", label: "2" }, { kind: "done" }]);
    for (let tick = 0; tick < 5; tick += 1) await painter.paint(state, tick);
    expect(device.framesOf(0)).toHaveLength(5);
    expect(device.framesOf(1)).toHaveLength(1);
    expect(device.framesOf(2)).toHaveLength(1);
  });

  it("draws every key again after forget", async () => {
    const device = new FakeDeckDevice();
    const painter = new KeyPainter(device);
    await painter.paint(icons(), 0);
    painter.forget();
    await painter.paint(icons(), 0);
    expect(device.framesOf(5)).toHaveLength(2);
  });

  it("does not remember a frame that failed", async () => {
    const device = new FakeDeckDevice();
    const painter = new KeyPainter(device);
    device.failFills = 1;
    await expect(painter.paint(icons(), 0)).rejects.toThrow("write failed");
    await painter.paint(icons(), 0);
    expect(device.framesOf(0)).toHaveLength(1);
  });

  it("clears every key to dark and draws a changed key again after", async () => {
    const device = new FakeDeckDevice();
    const painter = new KeyPainter(device);
    await painter.paint(icons([{ kind: "done" }]), 0);
    await painter.clear();
    expect(device.framesOf(0)).toHaveLength(2);
    expect(
      device
        .framesOf(0)
        .at(-1)
        ?.every((byte) => byte === 0),
    ).toBe(true);
    await painter.paint(icons([{ kind: "done" }]), 1);
    expect(device.framesOf(0)).toHaveLength(3);
  });
});
