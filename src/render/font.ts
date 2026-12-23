import { KEY_SIZE, type Rgb, fillRect } from "./frame.js";

const GLYPH_WIDTH = 3;
const GLYPH_HEIGHT = 5;

/** A glyph has 5 rows. Each row has 3 characters: `#` is a lit pixel. */
const GLYPHS: Record<string, string> = {
  "0": "### #.# #.# #.# ###",
  "1": ".#. ##. .#. .#. ###",
  "2": "### ..# ### #.. ###",
  "3": "### ..# ### ..# ###",
  "4": "#.# #.# ### ..# ..#",
  "5": "### #.. ### ..# ###",
  "6": "### #.. ### #.# ###",
  "7": "### ..# ..# ..# ..#",
  "8": "### #.# ### #.# ###",
  "9": "### #.# ### ..# ###",
  "+": "... .#. ### .#. ...",
  "/": "..# ..# .#. #.. #..",
  A: ".#. #.# ### #.# #.#",
  B: "##. #.# ##. #.# ##.",
  C: ".## #.. #.. #.. .##",
  D: "##. #.# #.# #.# ##.",
  E: "### #.. ### #.. ###",
  F: "### #.. ##. #.. #..",
  G: ".## #.. #.# #.# .##",
  H: "#.# #.# ### #.# #.#",
  I: "### .#. .#. .#. ###",
  J: "..# ..# ..# #.# .#.",
  K: "#.# #.# ##. #.# #.#",
  L: "#.. #.. #.. #.. ###",
  M: "#.# ### ### #.# #.#",
  N: "### #.# #.# #.# #.#",
  O: "### #.# #.# #.# ###",
  P: "##. #.# ##. #.. #..",
  Q: ".#. #.# #.# ##. .##",
  R: "##. #.# ##. #.# #.#",
  S: "### #.. ### ..# ###",
  T: "### .#. .#. .#. .#.",
  U: "#.# #.# #.# #.# ###",
  V: "#.# #.# #.# #.# .#.",
  W: "#.# #.# ### ### #.#",
  X: "#.# #.# .#. #.# #.#",
  Y: "#.# #.# .#. .#. .#.",
  Z: "### ..# .#. #.. ###",
};

/** Maximum number of characters in a label. */
export const MAX_LABEL_LENGTH = 4;

/** Maximum number of characters in one line of a bot tile. */
export const TILE_LINE_LENGTH = 6;

/** Maximum number of lines on a bot tile. */
const TILE_LINE_COUNT = 2;

/** Latin letters that Unicode does not split into a base letter and a mark. */
const SPECIAL_LETTERS: Record<string, string> = {
  ł: "l",
  Ł: "L",
  ø: "o",
  Ø: "O",
  đ: "d",
  Đ: "D",
  ß: "ss",
  æ: "ae",
  Æ: "AE",
  œ: "oe",
  Œ: "OE",
};

function rowsOf(char: string): string[] {
  return (GLYPHS[char.toUpperCase()] ?? "").split(" ");
}

function drawGlyph(
  frame: Uint8Array,
  char: string,
  origin: { x: number; y: number },
  scale: number,
  color: Rgb,
): void {
  rowsOf(char).forEach((row, rowIndex) => {
    [...row].forEach((cell, columnIndex) => {
      if (cell !== "#") return;
      const x = origin.x + columnIndex * scale;
      fillRect(frame, x, origin.y + rowIndex * scale, scale, scale, color);
    });
  });
}

/** Width of a label in pixels. One blank column sits between two glyphs. */
export function textWidth(text: string, scale: number): number {
  return Math.max(0, text.length * (GLYPH_WIDTH + 1) - 1) * scale;
}

/** Shorten a label to `MAX_LABEL_LENGTH` characters. */
export function shortLabel(text: string): string {
  return text.slice(0, MAX_LABEL_LENGTH);
}

/** Change common Latin letters with marks (for example Polish `ą ł ż`) to plain ASCII letters. */
export function toAsciiText(text: string): string {
  const plain = [...text].map((char) => SPECIAL_LETTERS[char] ?? char).join("");
  return plain.normalize("NFD").replace(/\p{M}/gu, "");
}

/** Lines for one long word: the word cut into parts of `TILE_LINE_LENGTH` characters. */
function splitWord(word: string): string[] {
  return [word.slice(0, TILE_LINE_LENGTH), word.slice(TILE_LINE_LENGTH, 2 * TILE_LINE_LENGTH)];
}

/**
 * Make up to 2 upper-case lines of up to 6 characters from a bot name.
 * Each of the first two words gets one line. One long word continues on the second line.
 */
export function tileLines(name: string): string[] {
  const words =
    toAsciiText(name)
      .toUpperCase()
      .match(/[A-Z0-9]+/g) ?? [];
  const lines = words.length === 1 ? splitWord(words[0] ?? "") : words;
  return lines
    .slice(0, TILE_LINE_COUNT)
    .map((line) => line.slice(0, TILE_LINE_LENGTH))
    .filter((line) => line !== "");
}

/** Draw one line, not cut, so that its middle is at the middle of the frame width. */
function drawLine(
  frame: Uint8Array,
  text: string,
  scale: number,
  color: Rgb,
  centerY: number,
): void {
  const left = Math.round((KEY_SIZE - textWidth(text, scale)) / 2);
  const top = Math.round(centerY - (GLYPH_HEIGHT * scale) / 2);
  [...text].forEach((char, index) => {
    const x = left + index * (GLYPH_WIDTH + 1) * scale;
    drawGlyph(frame, char, { x, y: top }, scale, color);
  });
}

/** Draw a label so that its middle is at the middle of the frame. */
export function drawCenteredText(
  frame: Uint8Array,
  text: string,
  scale: number,
  color: Rgb,
  centerY = KEY_SIZE / 2,
): void {
  drawLine(frame, shortLabel(text), scale, color, centerY);
}

/** Draw lines one above the other. The block of lines is in the middle of the frame. */
export function drawTextLines(
  frame: Uint8Array,
  lines: readonly string[],
  scale: number,
  color: Rgb,
): void {
  const pitch = (GLYPH_HEIGHT + 2) * scale;
  const firstCenter = KEY_SIZE / 2 - ((lines.length - 1) * pitch) / 2;
  lines.forEach((line, index) => {
    drawLine(frame, line, scale, color, firstCenter + index * pitch);
  });
}
