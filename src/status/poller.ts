import { redact } from "../redaction.js";
import type { Timers } from "../deck/types.js";
import type { StatusSnapshot, StatusSource } from "./types.js";

export interface PollerOptions {
  intervalMs: number;
  onSnapshot(snapshot: StatusSnapshot): void;
  log(message: string): void;
}

/** Reads a `StatusSource` at a fixed interval. A failed read is logged. The last snapshot stays. */
export class StatusPoller {
  private timer: unknown;
  private running = false;

  constructor(
    private readonly source: StatusSource,
    private readonly timers: Timers,
    private readonly options: PollerOptions,
  ) {}

  /** Read now, then at each interval. */
  start(): void {
    this.running = true;
    void this.cycle();
  }

  /** Stop the timer. A read that is in progress gives no snapshot. */
  stop(): void {
    this.running = false;
    this.timers.clearTimeout(this.timer);
  }

  private async cycle(): Promise<void> {
    await this.readOnce();
    if (this.running) {
      this.timer = this.timers.setTimeout(() => void this.cycle(), this.options.intervalMs);
    }
  }

  private async readOnce(): Promise<void> {
    try {
      const snapshot = await this.source.read();
      if (this.running) this.options.onSnapshot(snapshot);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      this.options.log(redact(`Status read failed: ${reason}`));
    }
  }
}
