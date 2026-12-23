import { describe, expect, it } from "vitest";
import { FRAME_BYTES, KEY_SIZE, createFrame, fillRect, scaleColor, setPixel } from "./frame.js";

function pixelAt(frame: Uint8Array, x: number, y: number): number[] {
  const offset = (y * KEY_SIZE + x) * 3;
  return [...frame.subarray(offset, offset + 3)];
}

describe("frame", () => {
  it("has 15,552 bytes", () => {
    expect(FRAME_BYTES).toBe(15552);
    expect(createFrame()).toHaveLength(15552);
  });

  it("fills every pixel with the fill color", () => {
    const frame = createFrame([1, 2, 3]);
    expect(pixelAt(frame, 0, 0)).toEqual([1, 2, 3]);
    expect(pixelAt(frame, 71, 71)).toEqual([1, 2, 3]);
  });

  it("sets one pixel and ignores pixels outside the frame", () => {
    const frame = createFrame();
    setPixel(frame, 5, 6, [9, 8, 7]);
    setPixel(frame, -1, 0, [9, 8, 7]);
    setPixel(frame, 0, KEY_SIZE, [9, 8, 7]);
    expect(pixelAt(frame, 5, 6)).toEqual([9, 8, 7]);
    expect(frame.filter((byte) => byte !== 0)).toHaveLength(3);
  });

  it("fills a rectangle that is partly outside", () => {
    const frame = createFrame();
    fillRect(frame, 70, 70, 5, 5, [255, 0, 0]);
    expect(pixelAt(frame, 71, 71)).toEqual([255, 0, 0]);
    expect(frame.filter((byte) => byte !== 0)).toHaveLength((4 * 3) / 3);
  });

  it("scales a color and clamps the level", () => {
    expect(scaleColor([200, 100, 50], 0.5)).toEqual([100, 50, 25]);
    expect(scaleColor([200, 100, 50], 2)).toEqual([200, 100, 50]);
    expect(scaleColor([200, 100, 50], -1)).toEqual([0, 0, 0]);
  });
});
