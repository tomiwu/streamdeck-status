import type { BoxFs } from "./types.js";

/** The parts of `node:fs/promises` that the collector uses. */
export interface FsApi {
  readdir(path: string): Promise<string[]>;
  readFile(path: string, encoding: "utf8"): Promise<string>;
}

function isMissing(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code;
  return code === "ENOENT" || code === "ENOTDIR";
}

/** Make a `BoxFs` from the Node.js file API. A missing path is not an error. */
export function createNodeBoxFs(api: FsApi): BoxFs {
  return {
    async listDir(path) {
      return api.readdir(path).catch(missingAs<string[]>([]));
    },
    async readText(path) {
      return api.readFile(path, "utf8").catch(missingAs<string | undefined>(undefined));
    },
  };
}

function missingAs<T>(fallback: T): (error: unknown) => T {
  return (error) => {
    if (isMissing(error)) return fallback;
    throw error;
  };
}

/** Make an `isAlive` check from `process.kill`. Signal 0 only tests that the process exists. */
export function createPidChecker(
  kill: (pid: number, signal: 0) => unknown,
): (pid: number) => boolean {
  return (pid) => {
    try {
      kill(pid, 0);
      return true;
    } catch (error) {
      // EPERM: the process exists but belongs to another user.
      return (error as { code?: unknown }).code === "EPERM";
    }
  };
}
