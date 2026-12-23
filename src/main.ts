import { execFile } from "node:child_process";
import * as fs from "node:fs/promises";
import { MacOsActionRunner } from "./actions/macos.js";
import { createExecFileRunner } from "./actions/node-commands.js";
import { OsascriptKeyPoster } from "./actions/osascript.js";
import { runDaemon } from "./cli.js";
import { ElgatoDeckDevice } from "./deck/elgato.js";
import { nodeBackend } from "./deck/node-backend.js";
import { createNodeBoxFs } from "./status/node-adapters.js";

// Entry point of the daemon. Run it with `npm start -- --config config.yaml`.
const commands = createExecFileRunner((file, args, done) => execFile(file, [...args], done));

process.exitCode = await runDaemon(process.argv.slice(2), {
  fs: createNodeBoxFs(fs),
  fetch,
  env: process.env,
  device: new ElgatoDeckDevice(nodeBackend),
  runner: new MacOsActionRunner(commands, new OsascriptKeyPoster(commands)),
  timers: {
    setTimeout: (callback, ms) => setTimeout(callback, ms),
    clearTimeout: (handle) => clearTimeout(handle as NodeJS.Timeout),
    now: () => Date.now(),
  },
  // The timer does not keep the process alive. A stop need not wait for a retry delay.
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms).unref()),
  log: console.log,
  waitForSignal: () =>
    new Promise((resolve) => {
      process.once("SIGINT", () => resolve());
      process.once("SIGTERM", () => resolve());
    }),
});
