import { type ParsedFrame, decompressFrames, parseGIF } from "gifuct-js";
import { FRAME_INTERVAL_MS } from "./icons.js";
import { FRAME_BYTES, KEY_SIZE } from "./frame.js";

/** A decoded GIF. Every frame is a 72x72 RGB24 buffer. */
export interface GifAnimation {
  frames: Uint8Array[];
  /** Show time of each frame, in milliseconds. At least one frame interval at 15 FPS. */
  delaysMs: number[];
}

interface Canvas {
  width: number;
  height: number;
  /** RGBA bytes. */
  pixels: Uint8ClampedArray;
}

function newCanvas(width: number, height: number): Canvas {
  return { width, height, pixels: new Uint8ClampedArray(width * height * 4) };
}

/** Size of the part of a frame patch that lies inside the canvas. A broken GIF can have a larger frame. */
function visibleSize(canvas: Canvas, frame: ParsedFrame): { width: number; height: number } {
  const { left, top, width, height } = frame.dims;
  return {
    width: Math.max(0, Math.min(width, canvas.width - left)),
    height: Math.max(0, Math.min(height, canvas.height - top)),
  };
}

/** Copy the opaque pixels of one frame patch onto the canvas. */
function drawPatch(canvas: Canvas, frame: ParsedFrame): void {
  const { left, top, width } = frame.dims;
  const visible = visibleSize(canvas, frame);
  for (let row = 0; row < visible.height; row += 1) {
    for (let column = 0; column < visible.width; column += 1) {
      const source = (row * width + column) * 4;
      if (frame.patch[source + 3] === 0) continue;
      const target = ((top + row) * canvas.width + left + column) * 4;
      canvas.pixels.set(frame.patch.subarray(source, source + 4), target);
    }
  }
}

/** Clear the area of one frame. This is the GIF disposal method 2. */
function clearArea(canvas: Canvas, frame: ParsedFrame): void {
  const { left, top } = frame.dims;
  const visible = visibleSize(canvas, frame);
  for (let row = 0; row < visible.height; row += 1) {
    const start = ((top + row) * canvas.width + left) * 4;
    canvas.pixels.fill(0, start, start + visible.width * 4);
  }
}

/** Scale the canvas to 72x72 with nearest-neighbor sampling. Clear pixels become black. */
function scaleToKey(canvas: Canvas): Uint8Array {
  const output = new Uint8Array(FRAME_BYTES);
  for (let y = 0; y < KEY_SIZE; y += 1) {
    const sourceRow = Math.floor((y * canvas.height) / KEY_SIZE);
    for (let x = 0; x < KEY_SIZE; x += 1) {
      const source = (sourceRow * canvas.width + Math.floor((x * canvas.width) / KEY_SIZE)) * 4;
      output.set(canvas.pixels.subarray(source, source + 3), (y * KEY_SIZE + x) * 3);
    }
  }
  return output;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

/** Draw one frame, copy it to a key image, and then apply the disposal method of the frame. */
function renderFrame(canvas: Canvas, frame: ParsedFrame): Uint8Array {
  const backup = frame.disposalType === 3 ? canvas.pixels.slice() : undefined;
  drawPatch(canvas, frame);
  const output = scaleToKey(canvas);
  if (backup) canvas.pixels.set(backup);
  else if (frame.disposalType === 2) clearArea(canvas, frame);
  return output;
}

/**
 * Decode GIF bytes. Each frame is drawn on top of the earlier frames (with disposal)
 * and then stretched to 72x72.
 * @throws Error when the bytes are not a GIF or the GIF has no frames.
 */
export function decodeGif(bytes: Uint8Array): GifAnimation {
  const gif = parseGIF(toArrayBuffer(bytes));
  const parsed = decompressFrames(gif, true);
  if (parsed.length === 0 || gif.lsd.width === 0 || gif.lsd.height === 0) {
    throw new Error("The GIF has no frames.");
  }
  const canvas = newCanvas(gif.lsd.width, gif.lsd.height);
  return {
    frames: parsed.map((frame) => renderFrame(canvas, frame)),
    delaysMs: parsed.map((frame) => Math.max(FRAME_INTERVAL_MS, frame.delay)),
  };
}

/** Index of the frame to show after `elapsedMs`. The animation loops. */
export function frameIndexAt(animation: GifAnimation, elapsedMs: number): number {
  const total = animation.delaysMs.reduce((sum, delay) => sum + delay, 0);
  let remaining = ((elapsedMs % total) + total) % total;
  const index = animation.delaysMs.findIndex((delay) => {
    remaining -= delay;
    return remaining < 0;
  });
  return Math.max(0, index);
}

/** Read bytes of a file. */
export type ReadBytes = (path: string) => Promise<Uint8Array>;

/** Load the GIF files of the `icons` section of `config.yaml`. The key is a state name or a bot ID. */
export async function loadCustomIcons(
  icons: Record<string, string>,
  readBytes: ReadBytes,
): Promise<Map<string, GifAnimation>> {
  const loaded = new Map<string, GifAnimation>();
  for (const [name, path] of Object.entries(icons)) {
    loaded.set(name, decodeGif(await readBytes(path)));
  }
  return loaded;
}
