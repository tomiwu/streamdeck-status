import type { Timers } from "./types.js";

/** `tap`: a short press. `holdStart`: the press passed the threshold. `holdEnd`: the key came up after a hold. */
export type KeyEventType = "tap" | "holdStart" | "holdEnd";

export interface KeyEvent {
  type: KeyEventType;
  key: number;
}

/** The default time for a hold, in milliseconds. */
export const DEFAULT_HOLD_THRESHOLD_MS = 350;

/** Tells a tap from a hold for each key. A key that is already down ignores a second down. */
export class HoldDetector {
  private readonly waiting = new Map<number, unknown>();
  private readonly holding = new Set<number>();

  constructor(
    private readonly timers: Timers,
    private readonly emit: (event: KeyEvent) => void,
    private readonly holdThresholdMs = DEFAULT_HOLD_THRESHOLD_MS,
  ) {}

  down(key: number): void {
    if (this.waiting.has(key) || this.holding.has(key)) return;
    this.waiting.set(
      key,
      this.timers.setTimeout(() => this.startHold(key), this.holdThresholdMs),
    );
  }

  up(key: number): void {
    if (this.holding.delete(key)) {
      this.emit({ type: "holdEnd", key });
      return;
    }
    if (this.cancelWaiting(key)) this.emit({ type: "tap", key });
  }

  /** End every press. Use it when the deck goes away. Held keys give `holdEnd`. */
  reset(): void {
    for (const key of [...this.waiting.keys()]) this.cancelWaiting(key);
    for (const key of [...this.holding]) this.up(key);
  }

  private startHold(key: number): void {
    this.waiting.delete(key);
    this.holding.add(key);
    this.emit({ type: "holdStart", key });
  }

  private cancelWaiting(key: number): boolean {
    if (!this.waiting.has(key)) return false;
    this.timers.clearTimeout(this.waiting.get(key));
    this.waiting.delete(key);
    return true;
  }
}
