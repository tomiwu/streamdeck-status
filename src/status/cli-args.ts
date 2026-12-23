import { parseArgs } from "node:util";
import { DEFAULT_WAITING_PREFIXES } from "./bot-parser.js";
import { DEFAULT_STALE_AFTER_MS } from "./loop-parser.js";

export interface CliConfig {
  gist: string;
  token: string | undefined;
  /** Time between two runs. Undefined means one run. */
  intervalMs: number | undefined;
  root: string;
  staleAfterMs: number;
  waitingPrefixes: readonly string[];
}

export const DEFAULT_TOKEN_ENV = "STREAMDECK_GIST_TOKEN";
export const USAGE = [
  "Usage: collect-and-publish --gist <id-or-url> [options]",
  "  --gist <id-or-url>     Target Gist. Default: env STREAMDECK_GIST.",
  `  --token-env <name>     Env variable with the token. Default: ${DEFAULT_TOKEN_ENV}.`,
  "  --interval-ms <n>      Run again every n ms. Default: run once.",
  "  --root <path>          Directory with bot-status and *-state. Default: /workspace.",
  "  --stale-after-ms <n>   Loop age that counts as stalled. Default: 600000.",
  "  --waiting-prefix <p>   Waiting state prefix. Repeat for more. Default: waiting.",
].join("\n");

function toPositiveInt(name: string, value: string | undefined): number | undefined {
  if (value === undefined) return undefined;
  const number = Number(value);
  if (!Number.isInteger(number) || number <= 0)
    throw new Error(`${name} must be a positive integer.`);
  return number;
}

function requireGist(gist: string | undefined): string {
  if (!gist) throw new Error("A Gist ID or URL is required.");
  return gist;
}

function readOptions(argv: readonly string[]) {
  return parseArgs({
    args: [...argv],
    options: {
      gist: { type: "string" },
      "token-env": { type: "string" },
      "interval-ms": { type: "string" },
      root: { type: "string" },
      "stale-after-ms": { type: "string" },
      "waiting-prefix": { type: "string", multiple: true },
    },
  }).values;
}

type Options = ReturnType<typeof readOptions>;
type Env = Record<string, string | undefined>;

function readTarget(values: Options, env: Env): Pick<CliConfig, "gist" | "token"> {
  return {
    gist: requireGist(values.gist ?? env.STREAMDECK_GIST),
    token: env[values["token-env"] ?? DEFAULT_TOKEN_ENV],
  };
}

function readSettings(values: Options): Omit<CliConfig, "gist" | "token"> {
  return {
    intervalMs: toPositiveInt("--interval-ms", values["interval-ms"]),
    root: values.root ?? "/workspace",
    staleAfterMs:
      toPositiveInt("--stale-after-ms", values["stale-after-ms"]) ?? DEFAULT_STALE_AFTER_MS,
    waitingPrefixes: values["waiting-prefix"] ?? DEFAULT_WAITING_PREFIXES,
  };
}

/** Read the command line and the environment. Throw an Error with a short reason when they are bad. */
export function parseCliArgs(argv: readonly string[], env: Env): CliConfig {
  const values = readOptions(argv);
  return { ...readTarget(values, env), ...readSettings(values) };
}
