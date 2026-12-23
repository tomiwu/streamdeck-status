import { describe, expect, it } from "vitest";
import { KEY_SIZE, createFrame } from "./frame.js";
import { drawCenteredText, shortLabel, textWidth } from "./font.js";

function litCount(frame: Uint8Array): number {
  let count = 0;
  for (let offset = 0; offset < frame.length; offset += 3) {
    if (frame[offset] !== 0) count += 1;
  }
  return count;
}

describe("font", () => {
  it("measures text width with one blank column between glyphs", () => {
    expect(textWidth("", 2)).toBe(0);
    expect(textWidth("1", 1)).toBe(3);
    expect(textWidth("12", 2)).toBe(14);
  });

  it("cuts a label to four characters", () => {
    expect(shortLabel("12345")).toBe("1234");
    expect(shortLabel("ab")).toBe("ab");
  });

  it("draws the digit 1 with 8 lit pixels at scale 1", () => {
    const frame = createFrame();
    drawCenteredText(frame, "1", 1, [255, 255, 255]);
    expect(litCount(frame)).toBe(8);
  });

  it("scales a glyph", () => {
    const frame = createFrame();
    drawCenteredText(frame, "1", 3, [255, 255, 255]);
    expect(litCount(frame)).toBe(72);
  });

  it("draws nothing for an unknown character", () => {
    const frame = createFrame();
    drawCenteredText(frame, "~", 2, [255, 255, 255]);
    expect(litCount(frame)).toBe(0);
  });

  it("is case-insensitive and puts the text in the middle", () => {
    const upper = createFrame();
    const lower = createFrame();
    drawCenteredText(upper, "SEND", 3, [255, 255, 255]);
    drawCenteredText(lower, "send", 3, [255, 255, 255]);
    expect(lower).toEqual(upper);
    expect(upper[(KEY_SIZE / 2) * KEY_SIZE * 3]).toBe(0);
  });
});
