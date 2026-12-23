import { parseArgs } from "node:util";
import { ActionDispatcher } from "./actions/dispatcher.js";
import { parseShortcut } from "./actions/shortcut.js";
import type { ActionRunner } from "./actions/types.js";
import { ConfigError } from "./config/errors.js";
import { loadConfig } from "./config/load.js";
import type { Config } from "./config/schema.js";
import { DeckController, type DeckSettings } from "./deck/controller.js";
import type { Sleep } from "./deck/reconnect.js";
import type { DeckDevice, Timers } from "./deck/types.js";
import { errorMessage } from "./error-message.js";
import { redact } from "./redaction.js";
import { FRAME_INTERVAL_MS } from "./render/icons.js";
import { createSource } from "./status/create-source.js";
import type { FetchLike } from "./status/gist.js";
import { StatusPoller } from "./status/poller.js";
import type { BoxFs } from "./status/types.js";

export const DEFAULT_CONFIG_PATH = "config.yaml";
export const USAGE = [
  "Usage: streamdeck-status [--config <path>]",
  `  --config <path>   The configuration file. Default: ${DEFAULT_CONFIG_PATH}.`,
].join("\n");

/** Everything that the daemon takes from the outside world. Tests give fakes. */
export interface DaemonDeps {
  fs: BoxFs;
  fetch: FetchLike;
  env: Record<string, string | undefined>;
  device: DeckDevice;
  runner: ActionRunner;
  timers: Timers;
  sleep: Sleep;
  log(message: string): void;
  /** Resolves when the process gets SIGINT or SIGTERM. */
  waitForSignal(): Promise<void>;
}

/** Read the command line. Throw an Error when an option is not known. */
export function parseDaemonArgs(argv: readonly string[]): { configPath: string } {
  const { values } = parseArgs({ args: [...argv], options: { config: { type: "string" } } });
  return { configPath: values.config ?? DEFAULT_CONFIG_PATH };
}

/** Time between two frames for a frame rate. It is never shorter than the 15 FPS limit. */
export function frameIntervalMs(fps: number): number {
  return Math.max(FRAME_INTERVAL_MS, Math.round(1000 / fps));
}

/** The deck settings that the configuration gives. */
export function deckSettings(config: Config): DeckSettings {
  return {
    brightness: config.deck.brightness,
    holdThresholdMs: config.handy.holdThresholdMs,
    autoSendAfterDictate: config.handy.autoSendAfterDictate,
    frameIntervalMs: frameIntervalMs(config.deck.fps),
  };
}

/** A file source has no interval in the configuration. It uses this one. */
export const FILE_POLL_MS = 2000;

/** A running daemon. */
interface Running {
  stop(): Promise<void>;
}

function startDaemon(config: Config, deps: DaemonDeps): Running {
  const dispatcher = new ActionDispatcher(deps.runner, {
    shortcut: config.handy.shortcut,
    log: deps.log,
  });
  const controller = new DeckController(
    deps.device,
    deps.timers,
    deps.sleep,
    deckSettings(config),
    (action) => dispatcher.handle(action),
    deps.log,
  );
  const poller = new StatusPoller(createSource(config.source, deps), deps.timers, {
    intervalMs: config.source.type === "gist" ? config.source.pollIntervalMs : FILE_POLL_MS,
    onSnapshot: (snapshot) => controller.setSnapshot(snapshot),
    log: deps.log,
  });
  void controller.start();
  poller.start();
  return {
    async stop() {
      poller.stop();
      await controller.stop();
      await dispatcher.idle();
    },
  };
}

async function runConfigured(argv: readonly string[], deps: DaemonDeps): Promise<void> {
  const config = await loadConfig(deps.fs, parseDaemonArgs(argv).configPath);
  parseShortcut(config.handy.shortcut);
  const running = startDaemon(config, deps);
  deps.log("streamdeck-status is running.");
  await deps.waitForSignal();
  deps.log("streamdeck-status is stopping.");
  await running.stop();
}

function describeFailure(error: unknown): string {
  const reason = errorMessage(error);
  return error instanceof ConfigError ? reason : `${reason}\n${USAGE}`;
}

/** Entry of the daemon. Return the exit code: 0 after a signal, 2 when the start fails. */
export async function runDaemon(argv: readonly string[], deps: DaemonDeps): Promise<number> {
  try {
    await runConfigured(argv, deps);
    return 0;
  } catch (error) {
    deps.log(redact(describeFailure(error)));
    return 2;
  }
}
