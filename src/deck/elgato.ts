import type { DeckDevice, KeyHandler } from "./types.js";

/** One open Stream Deck. The Elgato library is behind this interface, so that tests do not need USB. */
export interface DeckHandle {
  fill(key: number, frame: Uint8Array): Promise<void>;
  setBrightness(percent: number): Promise<void>;
  close(): Promise<void>;
  onKey(handler: KeyHandler): void;
  /** The handler runs when the deck reports an error, for example after an unplug. */
  onError(handler: () => void): void;
}

/** Finds and opens Stream Decks. */
export interface DeckBackend {
  /** The USB path of a Stream Deck Original V2, or undefined when there is none. */
  findPath(): Promise<string | undefined>;
  open(path: string): Promise<DeckHandle>;
}

/** A `DeckDevice` for a real Stream Deck Original V2. Each `open` makes a new handle. */
export class ElgatoDeckDevice implements DeckDevice {
  private handle: DeckHandle | undefined;
  private keyHandler: KeyHandler = () => {};
  private disconnectHandler: () => void = () => {};

  constructor(private readonly backend: DeckBackend) {}

  async open(): Promise<void> {
    await this.close();
    const path = await this.backend.findPath();
    if (path === undefined) throw new Error("Stream Deck not found");
    const handle = await this.backend.open(path);
    handle.onKey((key, down) => this.keyHandler(key, down));
    handle.onError(() => this.fail(handle));
    this.handle = handle;
  }

  async close(): Promise<void> {
    const handle = this.handle;
    this.handle = undefined;
    await handle?.close().catch(() => {});
  }

  async setBrightness(percent: number): Promise<void> {
    await this.current().setBrightness(percent);
  }

  async fillKey(key: number, frame: Uint8Array): Promise<void> {
    await this.current().fill(key, frame);
  }

  onKey(handler: KeyHandler): void {
    this.keyHandler = handler;
  }

  onDisconnect(handler: () => void): void {
    this.disconnectHandler = handler;
  }

  private current(): DeckHandle {
    if (this.handle === undefined) throw new Error("Stream Deck is not open");
    return this.handle;
  }

  /** The deck reported an error. Drop the handle and tell the owner, once for each handle. */
  private fail(handle: DeckHandle): void {
    if (this.handle !== handle) return;
    this.handle = undefined;
    void handle.close().catch(() => {});
    this.disconnectHandler();
  }
}
