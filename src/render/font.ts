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
  D: "##. #.# #.# #.# ##.",
  E: "### #.. ### #.. ###",
  K: "#.# #.# ##. #.# #.#",
  N: "### #.# #.# #.# #.#",
  O: "### #.# #.# #.# ###",
  S: "### #.. ### ..# ###",
};

/** Maximum number of characters in a label. */
export const MAX_LABEL_LENGTH = 4;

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

/** Draw a label so that its middle is at the middle of the frame. */
export function drawCenteredText(
  frame: Uint8Array,
  text: string,
  scale: number,
  color: Rgb,
  centerY = KEY_SIZE / 2,
): void {
  const label = shortLabel(text);
  const left = Math.round((KEY_SIZE - textWidth(label, scale)) / 2);
  const top = Math.round(centerY - (GLYPH_HEIGHT * scale) / 2);
  [...label].forEach((char, index) => {
    const x = left + index * (GLYPH_WIDTH + 1) * scale;
    drawGlyph(frame, char, { x, y: top }, scale, color);
  });
}
