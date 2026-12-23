import type { StreamDeck } from "@elgato-stream-deck/node";
import type { DeckBackend, DeckHandle } from "./elgato.js";
import type { KeyHandler } from "./types.js";

/** The model name of the Stream Deck Original V2 (USB `0x0FD9:0x006D`) in the Elgato library. */
export const ORIGINAL_V2_MODEL = "originalv2";

export interface FoundDeck {
  path: string;
  modelInfo: { id: string };
}

/** Pick the USB path of the first Stream Deck Original V2. */
export function pickOriginalV2(found: readonly FoundDeck[]): string | undefined {
  return found.find((deck) => deck.modelInfo.id === ORIGINAL_V2_MODEL)?.path;
}

/** A control that the Elgato library gives with a `down` or `up` event. */
export interface KeyControl {
  index: number;
  type?: string;
}

/** The key number of a control. It is undefined when the control is not a button (for example an encoder). */
export function buttonIndex(control: KeyControl): number | undefined {
  return control.type === undefined || control.type === "button" ? control.index : undefined;
}

function forwardKey(handler: KeyHandler, control: KeyControl, down: boolean): void {
  const key = buttonIndex(control);
  if (key !== undefined) handler(key, down);
}

/** Wrap an open Elgato `StreamDeck` as a `DeckHandle`. Frames are RGB24. The library makes the JPEG. */
export function adaptStreamDeck(deck: StreamDeck): DeckHandle {
  return {
    fill: (key, frame) => deck.fillKeyBuffer(key, frame, { format: "rgb" }),
    setBrightness: (percent) => deck.setBrightness(percent),
    close: () => deck.close(),
    onKey: (handler) => {
      deck.on("down", (control) => forwardKey(handler, control, true));
      deck.on("up", (control) => forwardKey(handler, control, false));
    },
    onError: (handler) => {
      deck.on("error", () => handler());
    },
  };
}

/**
 * The backend for real USB. The library loads on first use, so that tests and other tools
 * do not load the native `node-hid` module. No test runs this object, because it needs a deck.
 */
export const nodeBackend: DeckBackend = {
  findPath: async () => {
    const library = await import("@elgato-stream-deck/node");
    return pickOriginalV2(await library.listStreamDecks());
  },
  open: async (path) => {
    const library = await import("@elgato-stream-deck/node");
    return adaptStreamDeck(await library.openStreamDeck(path));
  },
};
