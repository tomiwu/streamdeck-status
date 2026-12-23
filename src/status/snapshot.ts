import type { StatusSnapshot } from "./types.js";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function hasLists(value: Record<string, unknown>): boolean {
  return [value.bots, value.loops, value.alerts].every(Array.isArray);
}

function isSnapshot(value: unknown): value is StatusSnapshot {
  if (!isRecord(value)) return false;
  return value.version === 1 && typeof value.generatedAt === "string" && hasLists(value);
}

/** Parse the text of a `status.json` file. Throw when the text is not a snapshot. */
export function parseSnapshot(text: string): StatusSnapshot {
  const value: unknown = JSON.parse(text);
  if (!isSnapshot(value)) throw new Error("The text is not a version 1 status snapshot.");
  return value;
}

/** Write a snapshot as the text of a `status.json` file. */
export function serializeSnapshot(snapshot: StatusSnapshot): string {
  return `${JSON.stringify(snapshot, null, 2)}\n`;
}
