import type { ZodIssue } from "zod";

/** One invalid field. */
export interface ConfigIssue {
  /** Dotted path of the field, for example `deck.fps`. `(root)` means the whole file. */
  field: string;
  /** Short text that says which value is valid. */
  expected: string;
  /** Full sentence for the user. */
  message: string;
}

/** The error for a configuration that cannot be used. */
export class ConfigError extends Error {
  constructor(readonly issues: ConfigIssue[]) {
    super(issues.map((issue) => issue.message).join("\n"));
    this.name = "ConfigError";
  }
}

/** Make a `ConfigError` from one issue. */
export function singleIssue(field: string, expected: string, detail: string): ConfigError {
  return new ConfigError([{ field, expected, message: describe(field, expected, detail) }]);
}

function describe(field: string, expected: string, detail: string): string {
  return `Invalid config field "${field}": expected ${expected}. ${detail}`;
}

/** True when the issue has the standard Zod text and not a text from our schema. */
function isDefaultMessage(issue: ZodIssue): boolean {
  return issue.message === "Required" || issue.message.startsWith("Expected ");
}

function expectedOf(issue: ZodIssue): string {
  switch (issue.code) {
    case "invalid_type":
      return isDefaultMessage(issue) ? `a value of type ${issue.expected}` : issue.message;
    case "invalid_union_discriminator":
      return `one of ${issue.options.map((option) => `"${String(option)}"`).join(", ")}`;
    case "unrecognized_keys":
      return "only the documented keys";
    default:
      return issue.message;
  }
}

function detailOf(issue: ZodIssue): string {
  switch (issue.code) {
    case "unrecognized_keys":
      return `Remove: ${issue.keys.join(", ")}.`;
    case "invalid_type":
      return issue.received === "undefined"
        ? "The field is missing."
        : `The value has the type ${issue.received}.`;
    default:
      return "";
  }
}

/** Dotted path of an issue. */
export function fieldOf(issue: ZodIssue): string {
  return issue.path.length === 0 ? "(root)" : issue.path.join(".");
}

/** Change one Zod issue into a `ConfigIssue`. */
export function toConfigIssue(issue: ZodIssue): ConfigIssue {
  const field = fieldOf(issue);
  const expected = expectedOf(issue);
  return { field, expected, message: describe(field, expected, detailOf(issue)).trim() };
}
