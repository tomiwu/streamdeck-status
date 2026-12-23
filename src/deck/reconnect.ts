import type { DeckDevice } from "./types.js";

export const RECONNECT_BASE_MS = 500;
export const RECONNECT_MAX_MS = 30_000;

/** Wait time before attempt number `attempt` (from 0). It doubles each time up to the maximum. */
export function backoffDelay(
  attempt: number,
  baseMs = RECONNECT_BASE_MS,
  maxMs = RECONNECT_MAX_MS,
): number {
  return Math.min(maxMs, baseMs * 2 ** attempt);
}

export type Sleep = (ms: number) => Promise<void>;

export interface ReconnectHooks {
  /** Called each time the device opens. If it throws, the loop tries again. */
  onConnected(): Promise<void>;
  /** Called each time the device goes away. */
  onLost(): void;
}

/** Opens the deck and opens it again after an unplug. It waits longer after each failure. */
export class Reconnector {
  private stopped = false;
  private connecting = false;
  /** True when the device opened in the current attempt. */
  private opened = false;
  /** True when the device that opened in the current attempt went away again. */
  private lostAgain = false;

  constructor(
    private readonly device: DeckDevice,
    private readonly sleep: Sleep,
    private readonly hooks: ReconnectHooks,
  ) {}

  /** Start to watch the device and open it. It returns when the device is open or stopped. */
  async start(): Promise<void> {
    this.device.onDisconnect(() => void this.lost());
    await this.connect();
  }

  /**
   * Tell the reconnector that the device is gone. It starts to open the device again.
   * While a loop runs, it starts no second loop. A loss of the device that the loop
   * opened makes the loop try again.
   */
  async lost(): Promise<void> {
    if (this.connecting) {
      this.lostAgain = this.opened;
      return;
    }
    this.hooks.onLost();
    await this.connect();
  }

  /** True after `halt` or `stop`. */
  get isStopped(): boolean {
    return this.stopped;
  }

  /** Stop the open loop. The device stays open. */
  halt(): void {
    this.stopped = true;
  }

  async stop(): Promise<void> {
    this.halt();
    await this.device.close();
  }

  private async connect(): Promise<void> {
    if (this.connecting) return;
    this.connecting = true;
    try {
      for (let attempt = 0; !this.stopped; attempt += 1) {
        if ((await this.tryOpen()) && this.kept()) return;
        await this.sleep(backoffDelay(attempt));
      }
    } finally {
      this.connecting = false;
    }
  }

  private async tryOpen(): Promise<boolean> {
    this.opened = false;
    this.lostAgain = false;
    try {
      await this.device.open();
      this.opened = true;
      await this.hooks.onConnected();
      return true;
    } catch {
      return false;
    }
  }

  /** True when the device stayed open while it connected. Else tell the owner that it is gone. */
  private kept(): boolean {
    if (!this.lostAgain) return true;
    this.hooks.onLost();
    return false;
  }
}
