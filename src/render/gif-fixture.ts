/** One frame of a synthetic test GIF. */
export interface FixtureFrame {
  left: number;
  top: number;
  width: number;
  height: number;
  /** Color index of each pixel, row by row. Each index is 0 to 3. */
  indexes: number[];
  /** Delay in hundredths of a second. */
  delay: number;
  /** GIF disposal method, 0 to 3. */
  disposal?: number;
  /** Color index that is transparent. */
  transparent?: number;
}

export interface FixtureGif {
  width: number;
  height: number;
  /** Up to 4 colors. */
  palette: [number, number, number][];
  frames: FixtureFrame[];
}

const CLEAR_CODE = 4;
const END_CODE = 5;
const CODE_BITS = 3;

function word(value: number): number[] {
  return [value & 0xff, value >> 8];
}

/** Pack 3-bit codes into bytes, lowest bit first. */
function packCodes(codes: number[]): number[] {
  const bytes: number[] = [];
  let bits = 0;
  let count = 0;
  for (const code of codes) {
    bits |= code << count;
    count += CODE_BITS;
    while (count >= 8) {
      bytes.push(bits & 0xff);
      bits >>= 8;
      count -= 8;
    }
  }
  if (count > 0) bytes.push(bits & 0xff);
  return bytes;
}

/** A clear code before each pixel keeps the code table empty, so no LZW compression is needed. */
function lzwData(indexes: number[]): number[] {
  const codes = indexes.flatMap((index) => [CLEAR_CODE, index]);
  return packCodes([...codes, END_CODE]);
}

function subBlocks(data: number[]): number[] {
  const blocks: number[] = [];
  for (let start = 0; start < data.length; start += 255) {
    const chunk = data.slice(start, start + 255);
    blocks.push(chunk.length, ...chunk);
  }
  return [...blocks, 0];
}

function frameBytes(frame: FixtureFrame): number[] {
  const transparent = frame.transparent === undefined ? 0 : 1;
  const flags = ((frame.disposal ?? 0) << 2) | transparent;
  return [
    ...[0x21, 0xf9, 4, flags, ...word(frame.delay), frame.transparent ?? 0, 0],
    ...[0x2c, ...word(frame.left), ...word(frame.top), ...word(frame.width), ...word(frame.height)],
    ...[0, 2, ...subBlocks(lzwData(frame.indexes))],
  ];
}

/** Make the bytes of a GIF89a file with a 4-color global palette. */
export function buildGif(gif: FixtureGif): Uint8Array {
  const palette = [0, 1, 2, 3].flatMap((index) => gif.palette[index] ?? [0, 0, 0]);
  const header = [...Buffer.from("GIF89a"), ...word(gif.width), ...word(gif.height), 0xf1, 0, 0];
  const frames = gif.frames.flatMap(frameBytes);
  return Uint8Array.from([...header, ...palette, ...frames, 0x3b]);
}
