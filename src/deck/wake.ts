/**
 * A gap between two timer ticks that is longer than this means that the computer slept.
 * After a macOS sleep, `node-hid` can keep a USB handle that does not work and gives no error.
 */
export const WAKE_GAP_MS = 15_000;

/** True when the wall clock moved more than `gapMs` between two ticks. */
export function sleptBetween(lastMs: number, nowMs: number, gapMs = WAKE_GAP_MS): boolean {
  return nowMs - lastMs > gapMs;
}
