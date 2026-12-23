import * as fs from "node:fs/promises";
import { runCli } from "./cli.js";
import { createNodeBoxFs, createPidChecker } from "./node-adapters.js";

// Entry point of the collector CLI. Run it with `npm run collect -- --gist <id>`.
process.exitCode = await runCli(process.argv.slice(2), process.env, {
  fs: createNodeBoxFs(fs),
  isAlive: createPidChecker(process.kill.bind(process)),
  now: Date.now,
  fetch,
  log: console.log,
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  shouldStop: () => false,
});
