import { YAMLParseError, parse } from "yaml";
import type { BoxFs } from "../status/types.js";
import { ConfigError, singleIssue, toConfigIssue } from "./errors.js";
import { type Config, configSchema } from "./schema.js";

function parseYaml(text: string): unknown {
  try {
    return parse(text);
  } catch (error) {
    if (!(error instanceof YAMLParseError)) throw error;
    const line = error.linePos?.[0].line ?? 0;
    throw singleIssue("(file)", "valid YAML", `${error.code} at line ${line}.`);
  }
}

/** Check a value and apply the defaults. Throw a `ConfigError` when the value is not valid. */
export function validateConfig(value: unknown): Config {
  const result = configSchema.safeParse(value);
  if (result.success) return result.data;
  throw new ConfigError(result.error.issues.map(toConfigIssue));
}

/** Read a `config.yaml` text. Throw a `ConfigError` when the text is not valid. */
export function parseConfig(text: string): Config {
  return validateConfig(parseYaml(text));
}

/** Load a `config.yaml` file. Throw a `ConfigError` when it is missing or not valid. */
export async function loadConfig(fs: BoxFs, path: string): Promise<Config> {
  const text = await fs.readText(path);
  if (text === undefined) throw singleIssue("(file)", "an existing file", `Cannot find ${path}.`);
  return parseConfig(text);
}
