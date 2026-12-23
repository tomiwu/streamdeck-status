import { redact } from "../redaction.js";
import { parseMarkdown } from "./frontmatter.js";
import type { BotStatus } from "./types.js";

export const DEFAULT_WAITING_PREFIXES: readonly string[] = ["waiting"];
export const UNKNOWN_STATE = "unknown";
const MAX_SUMMARY_LENGTH = 200;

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
    state,
    waiting: isWaitingState(state, waitingPrefixes),
    summary: firstTextLine(body),
  };
}
