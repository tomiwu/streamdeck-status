import type { CommandRunner } from "./types.js";

/** The part of `node:child_process` that the runner uses. */
export type ExecFileLike = (
  file: string,
  args: readonly string[],
  callback: (error: Error | null) => void,
) => unknown;

/** Make a `CommandRunner` from `execFile`. It starts the program directly, with no shell. */
export function createExecFileRunner(execFile: ExecFileLike): CommandRunner {
  return {
    run: (file, args) =>
      new Promise((resolve, reject) => {
        execFile(file, args, (error) => (error ? reject(error) : resolve()));
      }),
  };
}
