import { describe, expect, it } from "vitest";
import { KEY_SIZE, createFrame } from "./frame.js";
import { CENTER, drawBorder, drawRing, fillDisc, inArc } from "./shapes.js";

function lit(frame: Uint8Array, x: number, y: number): boolean {
  return frame[(y * KEY_SIZE + x) * 3] !== 0;
}

describe("shapes", () => {
  it("fills a disc around its center and not outside", () => {
    const frame = createFrame();
    fillDisc(frame, CENTER, CENTER, 10, [255, 0, 0]);
    expect(lit(frame, 36, 36)).toBe(true);
    expect(lit(frame, 0, 0)).toBe(false);
  });

  it("draws a full ring with an empty middle", () => {
    const frame = createFrame();
    drawRing(frame, 30, 5, [255, 0, 0]);
    expect(lit(frame, 36, 36)).toBe(false);
    expect(lit(frame, 36, 7)).toBe(true);
    expect(lit(frame, 7, 36)).toBe(true);
  });

  it("draws only the arc of a partial ring", () => {
    const frame = createFrame();
    drawRing(frame, 30, 5, [255, 0, 0], { start: 0, span: 0.25 });
    expect(lit(frame, 65, 40)).toBe(true);
    expect(lit(frame, 7, 36)).toBe(false);
  });

  it("tests arcs that wrap past a full turn", () => {
    expect(inArc(0.05, 0.9, 0.2)).toBe(true);
    expect(inArc(0.5, 0.9, 0.2)).toBe(false);
    expect(inArc(0.95, 0.9, 0.2)).toBe(true);
  });

  it("draws a border and leaves the middle", () => {
    const frame = createFrame();
    drawBorder(frame, 4, [255, 0, 0]);
    expect(lit(frame, 0, 36)).toBe(true);
    expect(lit(frame, 71, 36)).toBe(true);
    expect(lit(frame, 36, 0)).toBe(true);
    expect(lit(frame, 36, 71)).toBe(true);
    expect(lit(frame, 36, 36)).toBe(false);
  });
});
