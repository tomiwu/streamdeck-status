import { parseSnapshot } from "./snapshot.js";
import type { BoxFs, StatusSnapshot, StatusSource } from "./types.js";

/** Reads the snapshot from a local file. Use it for tests on the local machine. */
export class FileStatusSource implements StatusSource {
  constructor(
    private readonly fs: BoxFs,
    private readonly path: string,
  ) {}

  async read(): Promise<StatusSnapshot> {
    const text = await this.fs.readText(this.path);
    if (text === undefined) throw new Error(`The status file ${this.path} does not exist.`);
    return parseSnapshot(text);
  }
}
