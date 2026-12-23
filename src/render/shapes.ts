import { KEY_SIZE, type Rgb, fillRect, setPixel } from "./frame.js";

/** Center of a key image. */
export const CENTER = (KEY_SIZE - 1) / 2;

/** Distance of the pixel center from the point (cx, cy). */
function distance(x: number, y: number, cx: number, cy: number): number {
  return Math.hypot(x - cx, y - cy);
}

/** Fill a disc. */
export function fillDisc(
  frame: Uint8Array,
  cx: number,
  cy: number,
  radius: number,
  color: Rgb,
): void {
  for (let y = 0; y < KEY_SIZE; y += 1) {
    for (let x = 0; x < KEY_SIZE; x += 1) {
      if (distance(x, y, cx, cy) <= radius) setPixel(frame, x, y, color);
    }
  }
}

/** Angle of the pixel as a fraction of a turn, from 0 up to (not including) 1. */
function turnOf(x: number, y: number, cx: number, cy: number): number {
  const turn = Math.atan2(y - cy, x - cx) / (2 * Math.PI);
  return turn < 0 ? turn + 1 : turn;
}

/** True when `turn` is inside the arc that starts at `start` and covers `span` of a turn. */
export function inArc(turn: number, start: number, span: number): boolean {
  const offset = (((turn - start) % 1) + 1) % 1;
  return offset < span;
}

function inRing(dist: number, radius: number, thickness: number): boolean {
  return dist <= radius && dist > radius - thickness;
}

/**
 * Draw a ring. The ring shows only the arc that starts at `start` and covers `span`.
 * Both values are fractions of a turn. A span of 1 gives a full ring.
 */
export function drawRing(
  frame: Uint8Array,
  radius: number,
  thickness: number,
  color: Rgb,
  arc: { start: number; span: number } = { start: 0, span: 1 },
): void {
  for (let y = 0; y < KEY_SIZE; y += 1) {
    for (let x = 0; x < KEY_SIZE; x += 1) {
      const inShape = inRing(distance(x, y, CENTER, CENTER), radius, thickness);
      if (inShape && inArc(turnOf(x, y, CENTER, CENTER), arc.start, arc.span)) {
        setPixel(frame, x, y, color);
      }
    }
  }
}

/** Draw a square border along the edge of the frame. */
export function drawBorder(frame: Uint8Array, thickness: number, color: Rgb): void {
  const far = KEY_SIZE - thickness;
  fillRect(frame, 0, 0, KEY_SIZE, thickness, color);
  fillRect(frame, 0, far, KEY_SIZE, thickness, color);
  fillRect(frame, 0, 0, thickness, KEY_SIZE, color);
  fillRect(frame, far, 0, thickness, KEY_SIZE, color);
}
