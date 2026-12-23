import { describe, expect, it } from "vitest";
import { KEY_SIZE, createFrame } from "./frame.js";
import {
  TILE_LINE_LENGTH,
  drawCenteredText,
  drawTextLines,
  shortLabel,
  textWidth,
  tileLines,
  toAsciiText,
} from "./font.js";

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

describe("toAsciiText", () => {
  it.each([
    ["Filtr Połączeń", "Filtr Polaczen"],
    ["Kolędy Pianino", "Koledy Pianino"],
    ["ąćęłńóśźż ĄĆĘŁŃÓŚŹŻ", "acelnoszz ACELNOSZZ"],
    ["Straße Øre", "Strasse Ore"],
    ["Plain 42", "Plain 42"],
  ])("changes %j to %j", (text, ascii) => {
    expect(toAsciiText(text)).toBe(ascii);
  });
});

describe("tileLines", () => {
  it.each([
    ["Stream Deck Status", ["STREAM", "DECK"]],
    ["Filtr Połączeń", ["FILTR", "POLACZ"]],
    ["Code Factory Dashboard", ["CODE", "FACTOR"]],
    ["Dashboard", ["DASHBO", "ARD"]],
    ["Grok", ["GROK"]],
    ["a-b", ["A", "B"]],
    ["", []],
    ["— !", []],
  ])("splits %j into %j", (name, lines) => {
    expect(tileLines(name)).toEqual(lines);
  });

  it("gives at most two lines of six characters", () => {
    expect(TILE_LINE_LENGTH).toBe(6);
    const lines = tileLines("Abcdefghijklmnopqrstuvwxyz and more words");
    expect(lines).toHaveLength(2);
    expect(lines.every((line) => line.length <= TILE_LINE_LENGTH)).toBe(true);
  });
});

describe("glyphs", () => {
  it.each([..."ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"])("draws %s", (char) => {
    const frame = createFrame();
    drawCenteredText(frame, char, 2, [255, 255, 255]);
    expect(litCount(frame)).toBeGreaterThan(0);
  });

  it("gives a different shape to each letter", () => {
    const shapes = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"].map((char) => {
      const frame = createFrame();
      drawCenteredText(frame, char, 1, [255, 255, 255]);
      return frame.join(",");
    });
    expect(new Set(shapes).size).toBe(26);
  });
});

describe("drawTextLines", () => {
  it("draws one line like drawCenteredText", () => {
    const lines = createFrame();
    const text = createFrame();
    drawTextLines(lines, ["SEND"], 3, [255, 255, 255]);
    drawCenteredText(text, "SEND", 3, [255, 255, 255]);
    expect(lines).toEqual(text);
  });

  it("does not cut a line to four characters", () => {
    const six = createFrame();
    const four = createFrame();
    drawTextLines(six, ["ABCDEF"], 2, [255, 255, 255]);
    drawTextLines(four, ["ABCD"], 2, [255, 255, 255]);
    expect(litCount(six)).toBeGreaterThan(litCount(four));
  });

  it("puts two lines one above the other", () => {
    const frame = createFrame();
    drawTextLines(frame, ["1", "1"], 2, [255, 255, 255]);
    expect(litCount(frame)).toBe(64);
    const middleRow = (KEY_SIZE / 2) * KEY_SIZE * 3;
    expect(frame.slice(middleRow, middleRow + KEY_SIZE * 3).every((byte) => byte === 0)).toBe(true);
  });

  it("draws nothing for no lines", () => {
    const frame = createFrame();
    drawTextLines(frame, [], 2, [255, 255, 255]);
    expect(litCount(frame)).toBe(0);
  });
});
