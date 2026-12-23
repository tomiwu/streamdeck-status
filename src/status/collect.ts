import { DEFAULT_WAITING_PREFIXES, parseBotStatus } from "./bot-parser.js";
import {
  DEFAULT_RECENT_WINDOW_MS,
  DEFAULT_STALE_AFTER_MS,
  type LoopDeps,
  type LoopResult,
  parseLoop,
} from "./loop-parser.js";
import { redactDeep } from "./sanitize.js";
import type { BotStatus, BoxFs, StatusSnapshot } from "./types.js";

export interface CollectOptions {
  fs: BoxFs;
  isAlive: LoopDeps["isAlive"];
  now: LoopDeps["now"];
  /** Directory that holds the bot files and the loop state directories. */
  root?: string;
  staleAfterMs?: number;
  /** A loop that does not run and is older than this gives no alert. Default: 24 hours. */
  recentWindowMs?: number;
  waitingPrefixes?: readonly string[];
}

const BOT_DIRECTORY = "bot-status";
const STATE_SUFFIX = "-state";
const LOOP_STATUS_SUFFIX = ".status.json";

function joinPath(...parts: string[]): string {
  return parts.join("/");
}

async function collectBots(options: CollectOptions, root: string): Promise<BotStatus[]> {
  const dir = joinPath(root, BOT_DIRECTORY);
  const names = (await options.fs.listDir(dir)).filter((name) => name.endsWith(".md")).sort();
  const bots = await Promise.all(names.map((name) => readBot(options, dir, name)));
  return bots.filter((bot): bot is BotStatus => bot !== undefined);
}

async function readBot(
  options: CollectOptions,
  dir: string,
  name: string,
): Promise<BotStatus | undefined> {
  const text = await options.fs.readText(joinPath(dir, name));
  if (text === undefined) return undefined;
  const prefixes = options.waitingPrefixes ?? DEFAULT_WAITING_PREFIXES;
  return parseBotStatus(name.slice(0, -".md".length), text, prefixes);
}

async function readLoop(options: CollectOptions, dir: string, name: string): Promise<LoopResult> {
  const id = name.slice(0, -LOOP_STATUS_SUFFIX.length);
  const [statusText, pidText] = await Promise.all([
    options.fs.readText(joinPath(dir, name)),
    options.fs.readText(joinPath(dir, `${id}.pid`)),
  ]);
  return parseLoop({ id, statusText, pidText }, loopDeps(options));
}

function loopDeps(options: CollectOptions): LoopDeps {
  return {
    isAlive: options.isAlive,
    now: options.now,
    staleAfterMs: options.staleAfterMs ?? DEFAULT_STALE_AFTER_MS,
    recentWindowMs: options.recentWindowMs ?? DEFAULT_RECENT_WINDOW_MS,
  };
}

async function collectLoopsIn(options: CollectOptions, dir: string): Promise<LoopResult[]> {
  const names = (await options.fs.listDir(dir))
    .filter((name) => name.endsWith(`-loop${LOOP_STATUS_SUFFIX}`))
    .sort();
  return Promise.all(names.map((name) => readLoop(options, dir, name)));
}

async function collectLoops(options: CollectOptions, root: string): Promise<LoopResult[]> {
  const dirs = (await options.fs.listDir(root))
    .filter((name) => name.endsWith(STATE_SUFFIX))
    .sort();
  const groups = await Promise.all(dirs.map((dir) => collectLoopsIn(options, joinPath(root, dir))));
  return groups.flat();
}

/** Collect bot and loop status from the box. Every output string is redacted. */
export async function collectSnapshot(options: CollectOptions): Promise<StatusSnapshot> {
  const root = options.root ?? "/workspace";
  const [bots, loops] = await Promise.all([
    collectBots(options, root),
    collectLoops(options, root),
  ]);
  return redactDeep({
    version: 1,
    generatedAt: new Date(options.now()).toISOString(),
    bots,
    loops: loops.map((result) => result.loop),
    alerts: loops.flatMap((result) => result.alerts),
  });
}
