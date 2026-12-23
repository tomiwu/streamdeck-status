import { z } from "zod";

/** First key of the bot tiles. Keys 0 to 4 have fixed functions. */
export const FIRST_BOT_KEY = 5;
/** Last key of the bot tiles. */
export const LAST_BOT_KEY = 14;

const DEFAULT_TOKEN_ENV_VAR = "STREAMDECK_GIST_TOKEN";

/** Make a validator for a whole number in a range. The message says what is expected. */
function wholeNumber(min: number, max: number) {
  const message = `a whole number from ${min} to ${max}`;
  return z.number({ message }).int(message).min(min, message).max(max, message);
}

const text = (name: string) => z.string().min(1, `a non-empty ${name}`);

const gistSource = z
  .object({
    type: z.literal("gist"),
    gistId: text("Gist ID").optional(),
    gistUrl: z.string().url("a URL, for example https://gist.github.com/<user>/<id>").optional(),
    tokenEnvVar: text("environment variable name").default(DEFAULT_TOKEN_ENV_VAR),
    pollIntervalMs: wholeNumber(1000, 3_600_000).default(30_000),
  })
  .strict();

const fileSource = z
  .object({
    type: z.literal("file"),
    path: text("path to a local JSON file"),
  })
  .strict();

const hasGistLocation = (source: { type: string; gistId?: string; gistUrl?: string }) =>
  source.type !== "gist" || source.gistId !== undefined || source.gistUrl !== undefined;

const source = z
  .discriminatedUnion("type", [gistSource, fileSource])
  .refine(hasGistLocation, { message: "a gistId or a gistUrl", path: ["gistId"] });

const deck = z
  .object({
    brightness: wholeNumber(0, 100).default(80),
    fps: wholeNumber(1, 15).default(15),
  })
  .strict();

const handy = z
  .object({
    shortcut: text("shortcut").default("ctrl_left+space"),
    holdThresholdMs: wholeNumber(1, 10_000).default(350),
    autoSendAfterDictate: z.boolean({ message: "true or false" }).default(false),
  })
  .strict();

const gifPath = z.string().regex(/\.gif$/i, "a path to a .gif file");

const isBotKey = (key: string) => {
  const number = Number(key);
  return String(number) === key && number >= FIRST_BOT_KEY && number <= LAST_BOT_KEY;
};

const botKey = z.string().refine(isBotKey, `a key number from ${FIRST_BOT_KEY} to ${LAST_BOT_KEY}`);

/** The schema of `config.yaml`. */
export const configSchema = z
  .object({
    source,
    deck: deck.default({}),
    handy: handy.default({}),
    waitingStatePrefixes: z
      .array(text("prefix"))
      .min(1, "at least one prefix")
      .default(["waiting"]),
    icons: z.record(text("state name or bot ID"), gifPath).optional(),
    keyOverrides: z.record(botKey, text("bot ID")).optional(),
  })
  .strict();

/** A valid configuration, with all defaults applied. */
export type Config = z.output<typeof configSchema>;
