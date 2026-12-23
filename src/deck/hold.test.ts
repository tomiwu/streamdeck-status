import { describe, expect, it } from "vitest";
import { FakeTimers } from "./fakes.js";
import { HoldDetector, type KeyEvent } from "./hold.js";

function setup(thresholdMs?: number) {
  const timers = new FakeTimers();
  const events: KeyEvent[] = [];
  const detector = new HoldDetector(timers, (event) => events.push(event), thresholdMs);
  return { timers, events, detector };
}

describe("HoldDetector", () => {
  it("gives a tap when the key comes up before 350 ms", () => {
    const { timers, events, detector } = setup();
    detector.down(5);
    timers.advance(349);
    detector.up(5);
    expect(events).toEqual([{ type: "tap", key: 5 }]);
    expect(timers.pendingCount).toBe(0);
  });

  it("gives holdStart at 350 ms and holdEnd at key up", () => {
    const { timers, events, detector } = setup();
    detector.down(6);
    timers.advance(349);
    expect(events).toEqual([]);
    timers.advance(1);
    expect(events).toEqual([{ type: "holdStart", key: 6 }]);
    timers.advance(5000);
    detector.up(6);
    expect(events).toEqual([
      { type: "holdStart", key: 6 },
      { type: "holdEnd", key: 6 },
    ]);
  });

  it("uses a configured threshold", () => {
    const { timers, events, detector } = setup(100);
    detector.down(7);
    timers.advance(100);
    expect(events).toEqual([{ type: "holdStart", key: 7 }]);
  });

  it("tracks each key alone", () => {
    const { timers, events, detector } = setup();
    detector.down(5);
    timers.advance(200);
    detector.down(6);
    timers.advance(150);
    detector.up(6);
    detector.up(5);
    expect(events).toEqual([
      { type: "holdStart", key: 5 },
      { type: "tap", key: 6 },
      { type: "holdEnd", key: 5 },
    ]);
  });

  it("ignores a second down and an up without a down", () => {
    const { timers, events, detector } = setup();
    detector.up(5);
    detector.down(5);
    detector.down(5);
    timers.advance(400);
    detector.down(5);
    expect(events).toEqual([{ type: "holdStart", key: 5 }]);
    expect(timers.pendingCount).toBe(0);
  });

  it("reset cancels waiting keys and ends held keys", () => {
    const { timers, events, detector } = setup();
    detector.down(5);
    timers.advance(400);
    detector.down(6);
    detector.reset();
    timers.advance(1000);
    expect(events).toEqual([
      { type: "holdStart", key: 5 },
      { type: "holdEnd", key: 5 },
    ]);
    expect(timers.pendingCount).toBe(0);
  });
});
