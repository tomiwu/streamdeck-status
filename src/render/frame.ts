/** Width and height of one key image, in pixels. */
export const KEY_SIZE = 72;

/** Bytes in one RGB24 key frame (72 * 72 * 3). */
export const FRAME_BYTES = KEY_SIZE * KEY_SIZE * 3;

/** One color as red, green and blue values from 0 to 255. */
export type Rgb = readonly [number, number, number];

/** Make a frame that has the same color in every pixel. */
export function createFrame(fill: Rgb = [0, 0, 0]): Uint8Array {
  const frame = new Uint8Array(FRAME_BYTES);
  for (let offset = 0; offset < FRAME_BYTES; offset += 3) {
    frame.set(fill, offset);
  }
  return frame;
}

function inside(x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < KEY_SIZE && y < KEY_SIZE;
}

/** Set one pixel. Do nothing when the pixel is outside the frame. */
export function setPixel(frame: Uint8Array, x: number, y: number, color: Rgb): void {
  if (!inside(x, y)) return;
  frame.set(color, (y * KEY_SIZE + x) * 3);
}

/** Make a color darker. A level of 1 keeps the color. A level of 0 gives black. */
export function scaleColor(color: Rgb, level: number): Rgb {
  const clamped = Math.min(1, Math.max(0, level));
  return [
    Math.round(color[0] * clamped),
    Math.round(color[1] * clamped),
    Math.round(color[2] * clamped),
  ];
}

/** Fill a rectangle. The rectangle can be partly outside the frame. */
export function fillRect(
  frame: Uint8Array,
  x: number,
  y: number,
  width: number,
  height: number,
  color: Rgb,
): void {
  for (let row = y; row < y + height; row += 1) {
    for (let column = x; column < x + width; column += 1) {
      setPixel(frame, column, row, color);
    }
  }
}
