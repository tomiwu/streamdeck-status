import { redact } from "../redaction.js";
import { parseMarkdown } from "./frontmatter.js";
import type { BotStatus } from "./types.js";

export const DEFAULT_WAITING_PREFIXES: readonly string[] = ["waiting"];
export const UNKNOWN_STATE = "unknown";
const MAX_SUMMARY_LENGTH = 200;
const MAX_NAME_LENGTH = 80;
/** A heading such as `# Name — Status 2030-01-01` or `# Name - status: ok`. */
const HEADING = /^\s*#+\s*(.*?)\s*$/;
const STATUS_SUFFIX = /(?:^|\s+)[—–-]\s*status\b.*$/i;

/** True when the state is a prefix, or starts with the prefix and a dash. */
export function isWaitingState(state: string, prefixes: readonly string[]): boolean {
  const names = prefixes.map((prefix) => prefix.trim().toLowerCase()).filter((name) => name !== "");
  return names.some((name) => state === name || state.startsWith(`${name}-`));
}

function normalizeState(raw: string | undefined): string {
  const state = (raw ?? "").trim().toLowerCase();
  return state === "" ? UNKNOWN_STATE : state;
}

function firstTextLine(body: string): string {
  const line = body.split("\n").find((item) => item.trim() !== "") ?? "";
  // Redact before the cut. A cut token could be too short to match a secret pattern.
  return redact(line.replace(/^\s*#+\s*/, "").trim()).slice(0, MAX_SUMMARY_LENGTH);
}

function cleanName(raw: string): string {
  // Redact before the cut. A cut token could be too short to match a secret pattern.
  return redact(raw.trim()).slice(0, MAX_NAME_LENGTH);
}

/** Text of the first markdown heading without the `— status ...` suffix. Empty when there is no heading. */
function headingName(body: string): string {
  const heading = body.split("\n").find((line) => HEADING.test(line)) ?? "";
  return (HEADING.exec(heading)?.[1] ?? "").replace(STATUS_SUFFIX, "");
}

/** The `bot:` field, then the first heading, then the ID. */
function botName(id: string, field: string | undefined, body: string): string {
  const name = cleanName(field ?? "") || cleanName(headingName(body));
  return name === "" ? id : name;
}

/** Parse one bot status file. The parser never throws: bad input gives an `unknown` state. */
export function parseBotStatus(
  id: string,
  text: string,
  waitingPrefixes: readonly string[] = DEFAULT_WAITING_PREFIXES,
): BotStatus {
  const { fields, body } = parseMarkdown(text);
  const state = normalizeState(fields.state);
  return {
    id,
    name: botName(id, fields.bot, body),
    state,
    waiting: isWaitingState(state, waitingPrefixes),
    summary: firstTextLine(body),
  };
}
