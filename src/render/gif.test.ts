import { describe, expect, it } from "vitest";
import { decodeGif, frameIndexAt, loadCustomIcons } from "./gif.js";
import { FRAME_BYTES, KEY_SIZE } from "./frame.js";
import { buildGif } from "./gif-fixture.js";

const PALETTE: [number, number, number][] = [
  [255, 0, 0],
  [0, 255, 0],
  [0, 0, 255],
  [255, 255, 255],
];

function pixelAt(frame: Uint8Array, x: number, y: number): number[] {
  const offset = (y * KEY_SIZE + x) * 3;
  return [...frame.subarray(offset, offset + 3)];
}

function twoFrameGif(): Uint8Array {
  return buildGif({
    width: 2,
    height: 2,
    palette: PALETTE,
    frames: [
      { left: 0, top: 0, width: 2, height: 2, indexes: [0, 0, 0, 0], delay: 10 },
      { left: 0, top: 0, width: 2, height: 2, indexes: [1, 1, 2, 2], delay: 20 },
    ],
  });
}

describe("decodeGif", () => {
  it("decodes frames to 72x72 RGB24 buffers", () => {
    const animation = decodeGif(twoFrameGif());
    expect(animation.frames).toHaveLength(2);
    for (const frame of animation.frames) expect(frame).toHaveLength(FRAME_BYTES);
  });

  it("scales the pixels up with the right colors", () => {
    const [first, second] = decodeGif(twoFrameGif()).frames;
    expect(pixelAt(first as Uint8Array, 0, 0)).toEqual([255, 0, 0]);
    expect(pixelAt(first as Uint8Array, 71, 71)).toEqual([255, 0, 0]);
    expect(pixelAt(second as Uint8Array, 10, 10)).toEqual([0, 255, 0]);
    expect(pixelAt(second as Uint8Array, 60, 60)).toEqual([0, 0, 255]);
  });

  it("reads the delays and keeps at least one frame interval", () => {
    expect(decodeGif(twoFrameGif()).delaysMs).toEqual([100, 200]);
    const fast = buildGif({
      width: 1,
      height: 1,
      palette: PALETTE,
      frames: [{ left: 0, top: 0, width: 1, height: 1, indexes: [3], delay: 1 }],
    });
    expect(decodeGif(fast).delaysMs).toEqual([67]);
  });

  it("keeps earlier pixels where a later frame is transparent", () => {
    const gif = buildGif({
      width: 2,
      height: 1,
      palette: PALETTE,
      frames: [
        { left: 0, top: 0, width: 2, height: 1, indexes: [0, 1], delay: 10 },
        { left: 0, top: 0, width: 2, height: 1, indexes: [3, 2], delay: 10, transparent: 3 },
      ],
    });
    const second = decodeGif(gif).frames[1] as Uint8Array;
    expect(pixelAt(second, 0, 0)).toEqual([255, 0, 0]);
    expect(pixelAt(second, 71, 0)).toEqual([0, 0, 255]);
  });

  it("clears the frame area for disposal method 2", () => {
    const gif = buildGif({
      width: 2,
      height: 1,
      palette: PALETTE,
      frames: [
        { left: 0, top: 0, width: 2, height: 1, indexes: [0, 0], delay: 10, disposal: 2 },
        { left: 1, top: 0, width: 1, height: 1, indexes: [2], delay: 10 },
      ],
    });
    const second = decodeGif(gif).frames[1] as Uint8Array;
    expect(pixelAt(second, 0, 0)).toEqual([0, 0, 0]);
    expect(pixelAt(second, 71, 0)).toEqual([0, 0, 255]);
  });

  it("restores the earlier canvas for disposal method 3", () => {
    const gif = buildGif({
      width: 2,
      height: 1,
      palette: PALETTE,
      frames: [
        { left: 0, top: 0, width: 2, height: 1, indexes: [0, 0], delay: 10 },
        { left: 0, top: 0, width: 1, height: 1, indexes: [2], delay: 10, disposal: 3 },
        { left: 1, top: 0, width: 1, height: 1, indexes: [1], delay: 10 },
      ],
    });
    const [, second, third] = decodeGif(gif).frames as Uint8Array[];
    expect(pixelAt(second as Uint8Array, 0, 0)).toEqual([0, 0, 255]);
    expect(pixelAt(third as Uint8Array, 0, 0)).toEqual([255, 0, 0]);
    expect(pixelAt(third as Uint8Array, 71, 0)).toEqual([0, 255, 0]);
  });

  it("ignores the part of a frame that is outside the canvas", () => {
    const gif = buildGif({
      width: 2,
      height: 2,
      palette: PALETTE,
      frames: [
        { left: 1, top: 1, width: 2, height: 2, indexes: [0, 1, 2, 3], delay: 10, disposal: 2 },
        { left: 0, top: 0, width: 1, height: 1, indexes: [2], delay: 10 },
      ],
    });
    const [first, second] = decodeGif(gif).frames as Uint8Array[];
    expect(pixelAt(first as Uint8Array, 71, 71)).toEqual([255, 0, 0]);
    expect(pixelAt(first as Uint8Array, 0, 71)).toEqual([0, 0, 0]);
    expect(pixelAt(second as Uint8Array, 71, 71)).toEqual([0, 0, 0]);
    expect(pixelAt(second as Uint8Array, 0, 0)).toEqual([0, 0, 255]);
  });

  it("decodes bytes that are a view into a larger buffer", () => {
    const bytes = twoFrameGif();
    const padded = new Uint8Array(bytes.length + 5);
    padded.set(bytes, 5);
    expect(decodeGif(padded.subarray(5)).frames).toHaveLength(2);
  });

  it("rejects a GIF with no frames", () => {
    const empty = buildGif({ width: 2, height: 2, palette: PALETTE, frames: [] });
    expect(() => decodeGif(empty)).toThrow("The GIF has no frames.");
  });

  it("rejects bytes that are not a GIF", () => {
    expect(() => decodeGif(new Uint8Array([1, 2, 3, 4]))).toThrow();
  });
});

describe("frameIndexAt", () => {
  const animation = { frames: [], delaysMs: [100, 200] };

  it("picks the frame by elapsed time and loops", () => {
    expect(frameIndexAt(animation, 0)).toBe(0);
    expect(frameIndexAt(animation, 99)).toBe(0);
    expect(frameIndexAt(animation, 100)).toBe(1);
    expect(frameIndexAt(animation, 299)).toBe(1);
    expect(frameIndexAt(animation, 300)).toBe(0);
    expect(frameIndexAt(animation, 450)).toBe(1);
  });
});

describe("loadCustomIcons", () => {
  it("loads each configured path through the reader", async () => {
    const files: Record<string, Uint8Array> = { "./a.gif": twoFrameGif() };
    const read = async (path: string) => files[path] as Uint8Array;
    const loaded = await loadCustomIcons({ active: "./a.gif" }, read);
    expect([...loaded.keys()]).toEqual(["active"]);
    expect(loaded.get("active")?.frames).toHaveLength(2);
  });

  it("passes on a read error", async () => {
    const read = async () => {
      throw new Error("missing");
    };
    await expect(loadCustomIcons({ active: "./a.gif" }, read)).rejects.toThrow("missing");
  });
});
