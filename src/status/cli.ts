import { redact } from "../redaction.js";
import { type CliConfig, USAGE, parseCliArgs } from "./cli-args.js";
import { collectSnapshot } from "./collect.js";
import { type FetchLike, GistPublisher } from "./gist.js";
import type { BoxFs } from "./types.js";

/** Everything that the CLI takes from the outside world. Tests give fakes. */
export interface CliDeps {
  fs: BoxFs;
  isAlive(pid: number): boolean;
  now(): number;
  fetch: FetchLike;
  log(message: string): void;
  sleep(ms: number): Promise<void>;
  /** The repeat loop ends when this returns true. */
  shouldStop(): boolean;
}

async function publishOnce(config: CliConfig, deps: CliDeps): Promise<void> {
  const snapshot = await collectSnapshot({
    fs: deps.fs,
    isAlive: deps.isAlive,
    now: deps.now,
    root: config.root,
    staleAfterMs: config.staleAfterMs,
    waitingPrefixes: config.waitingPrefixes,
  });
  const publisher = new GistPublisher({
    gist: config.gist,
    token: config.token,
    fetch: deps.fetch,
  });
  await publisher.publish(snapshot);
  deps.log(
    `Published ${snapshot.bots.length} bots, ${snapshot.loops.length} loops, ${snapshot.alerts.length} alerts.`,
  );
}

/** Run one cycle. Return true on success. The log gets a redacted reason on failure. */
async function tryPublish(config: CliConfig, deps: CliDeps): Promise<boolean> {
  try {
    await publishOnce(config, deps);
    return true;
  } catch (error) {
    deps.log(redact(`Publish failed: ${error instanceof Error ? error.message : String(error)}`));
    return false;
  }
}

async function repeat(config: CliConfig, intervalMs: number, deps: CliDeps): Promise<void> {
  while (!deps.shouldStop()) {
    await tryPublish(config, deps);
    await deps.sleep(intervalMs);
  }
}

async function execute(config: CliConfig, deps: CliDeps): Promise<number> {
  if (config.intervalMs === undefined) return (await tryPublish(config, deps)) ? 0 : 1;
  await repeat(config, config.intervalMs, deps);
  return 0;
}

/** Entry for the `collect-and-publish` command. Return the exit code. */
export async function runCli(
  argv: readonly string[],
  env: Record<string, string | undefined>,
  deps: CliDeps,
): Promise<number> {
  try {
    return await execute(parseCliArgs(argv, env), deps);
  } catch (error) {
    deps.log(redact(`${error instanceof Error ? error.message : String(error)}\n${USAGE}`));
    return 2;
  }
}
