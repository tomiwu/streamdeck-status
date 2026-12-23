import { createFrame } from "../render/frame.js";
import { type IconRequest, isAnimated, renderIcon } from "../render/icons.js";
import { KEY_COUNT } from "./types.js";
import type { DeckDevice } from "./types.js";

/** One entry for each key. `undefined` means a dark key. */
export type KeyIcons = readonly (IconRequest | undefined)[];

function signature(icon: IconRequest | undefined): string {
  return icon ? `${icon.kind}:${icon.label ?? ""}` : "blank";
}

function needsFrame(icon: IconRequest | undefined): boolean {
  return icon !== undefined && isAnimated(icon.kind);
}

function draw(icon: IconRequest | undefined, tick: number): Uint8Array {
  return icon ? renderIcon({ ...icon, tick }) : createFrame();
}

/** Sends frames to the deck. A key gets a frame when it is animated or when its icon changed. */
export class KeyPainter {
  private readonly drawn = new Map<number, string>();

  constructor(private readonly device: DeckDevice) {}

  /** Forget what is on the keys. Use it after the deck opens again. */
  forget(): void {
    this.drawn.clear();
  }

  /** Make all keys dark. */
  async clear(): Promise<void> {
    for (let key = 0; key < KEY_COUNT; key += 1) {
      await this.device.fillKey(key, createFrame());
    }
    this.drawn.clear();
  }

  async paint(icons: KeyIcons, tick: number): Promise<void> {
    for (let key = 0; key < KEY_COUNT; key += 1) {
      await this.paintKey(key, icons[key], tick);
    }
  }

  private async paintKey(key: number, icon: IconRequest | undefined, tick: number): Promise<void> {
    const next = signature(icon);
    if (!needsFrame(icon) && this.drawn.get(key) === next) return;
    await this.device.fillKey(key, draw(icon, tick));
    this.drawn.set(key, next);
  }
}
