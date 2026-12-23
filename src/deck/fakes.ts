import type { BotStatus } from "../status/types.js";
import type { DeckDevice, KeyHandler, Timers } from "./types.js";

/** Make a bot for tests. The name is the ID when the test gives no name. */
export function bot(id: string, state: string, waiting = false, name = id): BotStatus {
  return { id, name, state, waiting, summary: "" };
}

/** A deck in memory. It records the frames. It can fail to open and it can be unplugged. */
export class FakeDeckDevice implements DeckDevice {
  /** Number of `fillKey` calls that still fail. */
  failFills = 0;
  /** Number of `open` calls that still fail. */
  failOpens = 0;
  opens = 0;
  closes = 0;
  brightness: number | undefined;
  readonly frames = new Map<number, Uint8Array[]>();
  private keyHandler: KeyHandler = () => {};
  private disconnectHandler: () => void = () => {};

  async open(): Promise<void> {
    this.opens += 1;
    if (this.failOpens > 0) {
      this.failOpens -= 1;
      throw new Error("deck not found");
    }
  }

  async close(): Promise<void> {
    this.closes += 1;
  }

  async setBrightness(percent: number): Promise<void> {
    this.brightness = percent;
  }

  async fillKey(key: number, frame: Uint8Array): Promise<void> {
    if (this.failFills > 0) {
      this.failFills -= 1;
      throw new Error("write failed");
    }
    this.frames.set(key, [...this.framesOf(key), frame]);
  }

  onKey(handler: KeyHandler): void {
    this.keyHandler = handler;
  }

  onDisconnect(handler: () => void): void {
    this.disconnectHandler = handler;
  }

  framesOf(key: number): Uint8Array[] {
    return this.frames.get(key) ?? [];
  }

  press(key: number): void {
    this.keyHandler(key, true);
  }

  release(key: number): void {
    this.keyHandler(key, false);
  }

  unplug(): void {
    this.disconnectHandler();
  }
}

/** Timers with a clock that moves only when the test says so. */
export class FakeTimers implements Timers {
  private time = 0;
  /** Wall clock time that passed without timers, as during a computer sleep. */
  private slept = 0;
  private nextId = 1;
  private readonly pending = new Map<number, { at: number; callback: () => void }>();

  setTimeout(callback: () => void, ms: number): unknown {
    const id = this.nextId;
    this.nextId += 1;
    this.pending.set(id, { at: this.time + ms, callback });
    return id;
  }

  clearTimeout(handle: unknown): void {
    this.pending.delete(handle as number);
  }

  now(): number {
    return this.time + this.slept;
  }

  /** Move only the wall clock, as a computer that sleeps does. No timer runs. */
  suspend(ms: number): void {
    this.slept += ms;
  }

  get pendingCount(): number {
    return this.pending.size;
  }

  /** Move the clock. Timers that are due run in time order. */
  advance(ms: number): void {
    const end = this.time + ms;
    for (let next = this.nextDue(end); next !== undefined; next = this.nextDue(end)) {
      this.time = next.at;
      this.pending.delete(next.id);
      next.callback();
    }
    this.time = end;
  }

  private nextDue(end: number): { id: number; at: number; callback: () => void } | undefined {
    const due = [...this.pending.entries()]
      .map(([id, timer]) => ({ id, ...timer }))
      .filter((timer) => timer.at <= end);
    return due.sort((a, b) => a.at - b.at || a.id - b.id)[0];
  }
}
