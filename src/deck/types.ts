/** Number of keys on a Stream Deck Original V2 (5 columns, 3 rows). */
export const KEY_COUNT = 15;

/** Key numbers with a fixed function. */
export const KEY_NEXT_WAITING = 0;
export const KEY_ACTIVE = 1;
export const KEY_ALERTS = 2;
export const KEY_TALK = 3;
export const KEY_SEND = 4;
/** The last bot key. It shows Next Page when there is more than one page. */
export const KEY_NEXT_PAGE = 14;

/** Called when a key goes down (`down` is true) or up (`down` is false). */
export type KeyHandler = (key: number, down: boolean) => void;

/** A Stream Deck. The code uses this interface only, so that tests can use a fake. */
export interface DeckDevice {
  /** Find and open the device. It throws when the device is not there. */
  open(): Promise<void>;
  /** Close the device. It does nothing when the device is closed. */
  close(): Promise<void>;
  /** Set the brightness from 0 to 100. */
  setBrightness(percent: number): Promise<void>;
  /** Show an RGB24 frame of 72x72 pixels on one key. */
  fillKey(key: number, frame: Uint8Array): Promise<void>;
  /** Set the handler for key events. */
  onKey(handler: KeyHandler): void;
  /** Set the handler that runs when the device goes away (for example, unplugged). */
  onDisconnect(handler: () => void): void;
}

/** The timer functions that the code uses. Tests replace them. */
export interface Timers {
  setTimeout(callback: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
  /** The wall clock in milliseconds. After a computer sleep, it jumps forward. */
  now(): number;
}
